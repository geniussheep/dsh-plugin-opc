import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AuthManager, resolveStableDeviceId, type StoredGrant, type GrantStore } from '../src/host/auth.ts'
import { PlatformHttp } from '../src/host/http.ts'

class MemoryGrants implements GrantStore {
  value: StoredGrant | undefined
  async read() { return this.value }
  async write(value: StoredGrant) { this.value = structuredClone(value) }
  async delete() { this.value = undefined }
}
const tokens = { access_token: 'secret-access', refresh_token: 'secret-refresh', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' }
function setup(handler: (path: string, body: Record<string, unknown>) => Promise<Response>) {
  const grants = new MemoryGrants()
  const auth = new AuthManager(new PlatformHttp('http://127.0.0.1:3002', 1000, async (url, init) => handler(new URL(String(url)).pathname, JSON.parse(String(init?.body ?? '{}')))), grants, async () => {})
  return { auth, grants }
}
test('PKCE loopback validates state, token verifier and secret-free persistence', async () => {
  let authorization: Record<string, unknown> = {}
  const { auth, grants } = setup(async (path, body) => {
    if (path.endsWith('/authorize')) { authorization = body; return Response.json({ authorize_url: 'http://127.0.0.1:3002/login' }) }
    assert.equal(createHash('sha256').update(String(body.code_verifier)).digest('base64url'), authorization.code_challenge)
    return Response.json(tokens)
  })
  try {
    await auth.startLogin()
    const callback = `${authorization.redirect_uri}?code=one&state=`
    assert.equal((await fetch(callback + 'wrong')).status, 400)
    const okResponse = await fetch(callback + authorization.state)
    assert.equal(okResponse.status, 200)
    assert.match(okResponse.headers.get('content-type') ?? '', /text\/html/)
    const okHtml = await okResponse.text()
    assert.match(okHtml, /登录成功/)
    assert.match(okHtml, /dsh:\/\/open/)
    assert.equal(auth.state.signedIn, true)
    assert.equal(await auth.token(), 'secret-access')
    assert.equal(JSON.stringify(grants.value).includes('secret-access'), false)
    assert.equal(JSON.stringify(auth.state).includes('secret'), false)
  } finally { await auth.dispose() }
})
test('late refresh after logout cannot restore credentials or identity', async () => {
  let release: (() => void) | undefined
  const pending = new Promise<void>(resolve => { release = resolve })
  let started: (() => void) | undefined
  const start = new Promise<void>(resolve => { started = resolve })
  const { auth, grants } = setup(async path => {
    if (path.endsWith('/refresh')) { started!(); await pending; return Response.json(tokens) }
    return Response.json({})
  })
  grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  const restore = auth.restore()
  await start
  await auth.logout()
  release!()
  await assert.rejects(restore, { code: 'CONTEXT_CHANGED' })
  assert.equal(auth.state.signedIn, false)
  assert.equal(grants.value, undefined)
})
test('refresh replay detection deletes persisted grant', async () => {
  const { auth, grants } = setup(async () => Response.json({ error: { code: 'REFRESH_REUSE_DETECTED' } }, { status: 401 }))
  grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  await assert.rejects(auth.restore(), { code: 'REFRESH_REUSE_DETECTED' })
  assert.equal(grants.value, undefined)
  assert.equal(auth.state.signedIn, false)
})

test('cancel during credential persistence cannot resurrect login on restart', async () => {
  let authorization: Record<string, unknown> = {}
  let entered!: () => void, release!: () => void
  const started = new Promise<void>(resolve => { entered = resolve })
  const pending = new Promise<void>(resolve => { release = resolve })
  const { auth, grants } = setup(async (path, body) => {
    if (path.endsWith('/authorize')) { authorization = body; return Response.json({ authorize_url: 'http://127.0.0.1:3002/login' }) }
    return Response.json(tokens)
  })
  grants.write = async value => { entered(); await pending; grants.value = structuredClone(value) }
  try {
    await auth.startLogin()
    const callback = fetch(`${authorization.redirect_uri}?code=one&state=${authorization.state}`)
    await started; auth.cancelLogin(); release()
    assert.equal((await callback).status, 400)
    assert.equal(grants.value, undefined); assert.equal(auth.state.signedIn, false)
  } finally { release(); await auth.dispose() }
})
test('credential write retries transient failure and refresh write failure preserves existing grant', async () => {
  let writeAttempts = 0
  let deleteCalls = 0
  const retry = setup(async () => Response.json(tokens))
  retry.grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  retry.grants.write = async value => {
    writeAttempts++
    if (writeAttempts === 1) throw new Error('transient lock')
    retry.grants.value = structuredClone(value)
  }
  await retry.auth.restore()
  assert.equal(writeAttempts, 2)
  assert.equal(retry.auth.state.signedIn, true)
  assert.equal(retry.grants.value?.refreshToken, 'secret-refresh')
  await retry.auth.dispose()

  const persistent = setup(async () => Response.json(tokens))
  persistent.grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  persistent.grants.write = async () => { throw new Error('credential store failed') }
  persistent.grants.delete = async () => { deleteCalls++; persistent.grants.value = undefined }
  await persistent.auth.restore()
  assert.equal(deleteCalls, 0)
  assert.equal(persistent.grants.value?.refreshToken, 'old')
  assert.equal(persistent.auth.state.signedIn, true)
  assert.equal(persistent.auth.state.authStatus, 'signed_in')
  await persistent.auth.dispose()
})
test('callback error query surfaces specific code and Chinese guidance', async () => {
  const cases = [
    { query: 'error=SUBJECT_NOT_PROVISIONED', code: 'SUBJECT_NOT_PROVISIONED', snippet: '统一账户中心启用账号并执行全量同步' },
    { query: 'error=SUBJECT_CONFLICT', code: 'SUBJECT_CONFLICT', snippet: '身份绑定冲突' },
    { query: 'error=CUSTOM_UPSTREAM_ERR', code: 'CUSTOM_UPSTREAM_ERR', snippet: 'CUSTOM_UPSTREAM_ERR' },
    { query: 'error=%3Cscript%3Ealert(1)%3C%2Fscript%3E', code: 'AUTHORIZATION_DENIED', snippet: '未返回授权码' },
    { query: '', code: 'AUTHORIZATION_DENIED', snippet: '未返回授权码' },
  ]
  for (const item of cases) {
    let authorization: Record<string, unknown> = {}
    const { auth } = setup(async (path, body) => {
      if (path.endsWith('/authorize')) { authorization = body; return Response.json({ authorize_url: 'http://127.0.0.1:3002/login' }) }
      throw new Error(`Unexpected token exchange for error callback ${item.query}`)
    })
    try {
      await auth.startLogin()
      const sep = item.query ? `${item.query}&` : ''
      const res = await fetch(`${authorization.redirect_uri}?${sep}state=${authorization.state}`)
      const body = await res.text()
      assert.equal(res.status, 400)
      assert.match(res.headers.get('content-type') ?? '', /text\/html;\s*charset=utf-8/i)
      assert.equal(res.headers.get('cache-control'), 'no-store')
      assert.equal(auth.state.signedIn, false)
      assert.equal(auth.state.loginInProgress, false)
      assert.equal(auth.state.loginError?.code, item.code)
      assert.match(auth.state.loginError?.message ?? '', new RegExp(item.snippet))
      assert.match(body, new RegExp(item.snippet))
      assert.match(body, new RegExp(item.code))
    } finally { await auth.dispose() }
  }
})
test('token exchange error surfaces specific code and Chinese guidance', async () => {
  let authorization: Record<string, unknown> = {}
  const { auth } = setup(async (path, body) => {
    if (path.endsWith('/authorize')) { authorization = body; return Response.json({ authorize_url: 'http://127.0.0.1:3002/login' }) }
    return Response.json({ error: { code: 'SUBJECT_NOT_PROVISIONED' } }, { status: 403 })
  })
  try {
    await auth.startLogin()
    const res = await fetch(`${authorization.redirect_uri}?code=one&state=${authorization.state}`)
    const body = await res.text()
    assert.equal(res.status, 400)
    assert.equal(auth.state.signedIn, false)
    assert.equal(auth.state.loginError?.code, 'SUBJECT_NOT_PROVISIONED')
    assert.match(auth.state.loginError?.message ?? '', /全量同步/)
    assert.match(body, /SUBJECT_NOT_PROVISIONED/)
  } finally { await auth.dispose() }
})

test('syncSession refreshes space names and preserves the selected space until removed', async () => {
  let spaces = ['a', 'b', 'c']
  const { auth, grants } = setup(async path => {
    if (path.endsWith('/refresh')) return Response.json(tokens)
    assert.equal(path, '/integration/v1/session')
    return Response.json({ subject: 'alice', spaces, spaces_detail: [{ id: 'c', name: '协作空间' }] })
  })
  grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  try {
    await auth.restore()
    auth.switchTenant('b')
    const generation = auth.state.context?.generation
    await auth.syncSession()
    assert.equal(auth.state.context?.tenant, 'b')
    assert.equal(auth.state.context?.generation, generation)
    assert.deepEqual(auth.state.context?.spacesDetail?.at(-1), { id: 'c', name: '协作空间' })
    spaces = ['c']
    await auth.syncSession()
    assert.equal(auth.state.context?.tenant, 'c')
    assert.equal(auth.state.context?.generation, Number(generation) + 1)
  } finally { await auth.dispose() }
})

test('syncSession refreshes token on 401 before clearing grant and retries session check', async () => {
  let sessionCalls = 0
  let refreshCalls = 0
  const { auth, grants } = setup(async (path, body) => {
    if (path.endsWith('/refresh')) {
      refreshCalls++
      const nextRefresh = refreshCalls === 1 ? 'refresh-1' : 'refresh-2'
      const nextAccess = refreshCalls === 1 ? 'access-1' : 'access-2'
      return Response.json({ ...tokens, access_token: nextAccess, refresh_token: nextRefresh })
    }
    sessionCalls++
    if (sessionCalls === 1) {
      return Response.json({ error: { code: 'TOKEN_EXPIRED' } }, { status: 401 })
    }
    return Response.json({ subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
  })
  grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  try {
    await auth.restore()
    await auth.syncSession()
    assert.equal(sessionCalls, 2)
    assert.equal(refreshCalls, 2)
    assert.equal(auth.state.signedIn, true)
    assert.equal(auth.state.authStatus, 'signed_in')
    assert.equal(grants.value?.refreshToken, 'refresh-2')
  } finally { await auth.dispose() }
})

test('syncSession preserves grant on transient refresh failure and clears with reason on hard revocation', async () => {
  let failMode: 'network' | 'revoked' = 'network'
  let sessionCalls = 0
  let refreshCalls = 0
  const { auth, grants } = setup(async path => {
    if (path.endsWith('/refresh')) {
      refreshCalls++
      if (refreshCalls === 1) return Response.json(tokens)
      if (failMode === 'network') throw new TypeError('network down')
      return Response.json({ error: { code: 'SESSION_REVOKED' } }, { status: 401 })
    }
    sessionCalls++
    return Response.json({ error: { code: 'TOKEN_EXPIRED' } }, { status: 401 })
  })
  grants.value = { refreshToken: 'old', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  try {
    await auth.restore()
    await assert.rejects(auth.syncSession(), /network down/)
    assert.equal(auth.state.signedIn, true)
    assert.equal(grants.value?.refreshToken, 'secret-refresh')

    failMode = 'revoked'
    await assert.rejects(auth.syncSession(), { code: 'SESSION_REVOKED' })
    assert.equal(auth.state.signedIn, false)
    assert.equal(auth.state.authStatus, 'signed_out')
    assert.equal(grants.value, undefined)
    assert.equal(auth.state.lastSignOutReason?.code, 'SESSION_REVOKED')
    assert.ok(sessionCalls >= 2)
  } finally { await auth.dispose() }
})

test('exclusive refresh uses newer disk refreshToken and syncExternalGrant follows external changes', async () => {
  const seenTokens: string[] = []
  const grants: GrantStore & { value: StoredGrant | undefined } = {
    value: { refreshToken: 'initial', platformBaseUrl: 'http://127.0.0.1:3002/', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } },
    async read() { return this.value },
    async write(value) { this.value = structuredClone(value) },
    async delete() { this.value = undefined },
    async runExclusiveRefresh(task) {
      const outcome = await task(this.value)
      if (outcome.next !== undefined) this.value = structuredClone(outcome.next)
      return outcome.result
    },
  }
  const auth = new AuthManager(new PlatformHttp('http://127.0.0.1:3002', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) {
      seenTokens.push(String(body.refresh_token))
      return Response.json({ ...tokens, refresh_token: `rotated-${seenTokens.length}` })
    }
    return Response.json({ subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
  }), grants, async () => {})
  try {
    await auth.restore()
    assert.deepEqual(seenTokens, ['initial'])
    grants.value = { ...grants.value!, refreshToken: 'disk-newer' }
    await auth.forceRefresh('secret-access')
    assert.deepEqual(seenTokens, ['initial', 'disk-newer'])
    assert.equal(grants.value?.refreshToken, 'rotated-2')

    grants.value = { ...grants.value!, refreshToken: 'external-next' }
    await auth.syncExternalGrant()
    assert.equal(auth.state.signedIn, true)
    await auth.forceRefresh('secret-access')
    assert.equal(seenTokens.at(-1), 'external-next')

    grants.value = undefined
    await auth.syncExternalGrant()
    assert.equal(auth.state.signedIn, false)
    assert.equal(auth.state.authStatus, 'signed_out')
  } finally { await auth.dispose() }
})

test('restore state machine tracks signed_out, restore_failed with retryRestore, and clears backoff timer', async () => {
  const empty = setup(async () => Response.json(tokens))
  await empty.auth.restore()
  assert.equal(empty.auth.state.authStatus, 'signed_out')
  assert.equal(empty.auth.state.signedIn, false)
  await empty.auth.dispose()

  let online = false
  let refreshAttempts = 0
  const grants = new MemoryGrants()
  grants.value = { refreshToken: 'persisted-r', platformBaseUrl: 'http://127.0.0.1:3002', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
  const auth = new AuthManager(
    new PlatformHttp('http://127.0.0.1:3002', 1000, async () => {
      refreshAttempts++
      if (!online) return Response.json({ error: { code: 'INTERNAL_ERROR' } }, { status: 503 })
      return Response.json(tokens)
    }),
    grants,
    async () => {},
    'work-desktop',
    'WorkOPC',
    { retryDelaysMs: [60_000] },
  )
  try {
    await assert.rejects(auth.restore())
    assert.equal(auth.state.authStatus, 'restore_failed')
    assert.ok(auth.state.restoreError?.code)
    assert.equal(grants.value?.refreshToken, 'persisted-r')
    assert.ok(refreshAttempts >= 2)

    online = true
    await auth.retryRestore()
    assert.equal(auth.state.authStatus, 'signed_in')
    assert.equal(auth.state.signedIn, true)
    assert.equal(auth.state.restoreError, undefined)
  } finally { await auth.dispose() }
})

test('resolveStableDeviceId persists first seed and StoredGrant deviceId takes precedence', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-device-id-'))
  try {
    const first = resolveStableDeviceId(home, 'host-alpha')
    const second = resolveStableDeviceId(home, 'host-beta')
    assert.equal(first.length, 32)
    assert.equal(second, first)
    const persisted = (await readFile(join(home, 'opc', 'device-id'), 'utf8')).trim()
    assert.equal(persisted, first)

    const seenDevices: string[] = []
    const grants = new MemoryGrants()
    grants.value = { refreshToken: 'r', platformBaseUrl: 'http://127.0.0.1:3002/', deviceId: 'grant-fixed-device-id-0000000000', lastContext: { issuer: 'http://127.0.0.1:3002', subject: 'alice', tenant: 'a', spaces: ['a'], generation: 1 } }
    const auth = new AuthManager(
      new PlatformHttp('http://127.0.0.1:3002', 1000, async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}'))
        seenDevices.push(String(body.device))
        return Response.json(tokens)
      }),
      grants,
      async () => {},
      'work-desktop',
      'WorkOPC',
      { homeDir: home },
    )
    try {
      await auth.restore()
      assert.deepEqual(seenDevices, ['grant-fixed-device-id-0000000000'])
      assert.equal(grants.value?.deviceId, 'grant-fixed-device-id-0000000000')
    } finally { await auth.dispose() }
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('startLogin with openExternal false returns authorizeUrl without invoking openBrowser', async () => {
  const opened: string[] = []
  const grants = new MemoryGrants()
  const auth = new AuthManager(
    new PlatformHttp('http://127.0.0.1:3002', 1000, async path => {
      if (String(path).endsWith('/authorize')) {
        return Response.json({ authorize_url: 'http://127.0.0.1:3002/wecom/login?state=s' })
      }
      return Response.json(tokens)
    }),
    grants,
    async url => { opened.push(url) },
  )
  try {
    const result = await auth.startLogin({ openExternal: false })
    assert.equal(result.authorizeUrl, 'http://127.0.0.1:3002/wecom/login?state=s')
    assert.deepEqual(opened, [])
  } finally {
    await auth.dispose()
  }
})
