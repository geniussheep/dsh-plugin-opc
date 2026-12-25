import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { zipSync, strToU8 } from 'fflate'
import { AuthManager, type StoredGrant } from '../src/host/auth.ts'
import { PlatformHttp } from '../src/host/http.ts'
import { OpcCore } from '../src/host/core.ts'
import { EnterpriseSkillProvider } from '../src/host/skill-provider.ts'
import { contextId } from '../src/host/context.ts'

async function setup() {
  const home = await mkdtemp(join(tmpdir(), 'opc-authz-'))
  const grant: StoredGrant = { refreshToken: 'r', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'alice', tenant: 'A', spaces: ['A','B'], generation: 1 } }
  const state = { source: 'A', documentSource: 'A', revoked: false, documentKb: 'kb', reads: 0, checks: 0 }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const endpoint = new URL(String(url))
    const path = endpoint.pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'a', refresh_token: 'r2', expires_in: 900, subject: 'alice', spaces: ['A','B'], tenant: 'A' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['A','B'] })
    if (path.endsWith('/skills/cat')) {
      state.checks++
      return state.revoked ? Response.json({ error: { code: 'RESOURCE_NOT_ACCESSIBLE' } }, { status: 404 }) : Response.json({ item: { tenant_id: 'A', catalog_id: 'cat', name: 'demo', availability: 'available' } })
    }
    if (path.endsWith('/knowledge-bases')) {
      if (state.source !== 'A') assert.equal(endpoint.searchParams.get('include_shared'), 'true')
      return Response.json({ includes_shared: true, items: [{ tenant_id: 'A', knowledge_base_id: 'kb', name: 'KB', source_tenant_id: state.source, availability: 'available' }], total: 1, complete: true })
    }
    if (path.endsWith('/search')) {
      if (state.source !== 'A') assert.equal(JSON.parse(String(init?.body)).include_shared, true)
      return Response.json({ results: [{ knowledge_id: 'doc', tenant_id: 'A', source_tenant: state.source, knowledge_base_id: 'kb' }] })
    }
    if (path.endsWith('/knowledge/doc')) { state.reads++; return Response.json({ tenant_id: 'A', source_tenant: state.documentSource, data: { content: 'private', knowledge_base_id: state.documentKb } }) }
    throw new Error(`Unexpected path ${path}`)
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  const core = new OpcCore(auth, home)
  return { auth, core, state, async close() { await auth.dispose(); await rm(home, { recursive: true, force: true }) } }
}
test('native provider lists installed skill, denies after revocation TTL, and removes local install', async () => {
  const fixture = await setup(), now = Date.now
  const controller = new AbortController()
  let invalidations = 0
  try {
    const { core, auth, state } = fixture
    const bytes = Buffer.from(zipSync({ 'SKILL.md': strToU8('---\nname: demo\ndescription: Demo\n---\nDo a demo.') })), sha = createHash('sha256').update(bytes).digest('hex')
    await core.installer.install(auth.contexts.capture().context, { bytes, catalogId: 'cat', name: 'demo', version: '1', expectedSha256: sha, headerSha256: sha }, () => {})
    const provider = new EnterpriseSkillProvider(core, { signal: controller.signal, invalidate: () => { invalidations++ } })
    const [candidate] = await provider.list({})
    assert.equal(candidate.name, 'demo'); assert.equal(candidate.invocation.userInvocable, true)
    assert.equal((await provider.get(candidate, {}))?.content, 'Do a demo.')
    state.revoked = true
    assert.ok(await provider.get(candidate, {})); assert.equal(state.checks, 1)
    Date.now = () => now() + 31_000
    await assert.rejects(provider.get(candidate, {}), { code: 'RESOURCE_NOT_ACCESSIBLE' })
    assert.deepEqual(await core.installer.list(auth.contexts.capture().context), [])
    assert.ok(invalidations > 0)
  } finally { Date.now = now; controller.abort(); await fixture.close() }
})
test('pinned knowledge blocks unhit reads before network and rejects moved documents', async () => {
  const fixture = await setup()
  try {
    const { core, auth, state } = fixture
    core.scopes.pin('s', { tenantId: 'A', knowledgeBaseId: 'kb', contextId: contextId(auth.contexts.capture().context) }); core.scopes.begin('s','t')
    await assert.rejects(core.read('s','t','doc'), { code: 'SCOPE_MISMATCH' }); assert.equal(state.reads, 0)
    await core.search('s','t','query')
    assert.equal((await core.read('s','t','doc')).source_tenant, 'A')
    state.documentKb = 'other'
    await assert.rejects(core.read('s','t','doc'))
  } finally { await fixture.close() }
})

test('pinned conversation reads a shared KB in the recipient space and rejects a mismatched owner', async () => {
  const fixture = await setup()
  try {
    const { core, auth, state } = fixture
    state.source = state.documentSource = 'C'
    core.scopes.pin('s', { tenantId: 'A', knowledgeBaseId: 'kb', contextId: contextId(auth.contexts.capture().context) })
    core.scopes.begin('s', 't')
    await core.search('s', 't', 'question')
    assert.equal((await core.read('s', 't', 'doc')).source_tenant, 'C')
    state.documentSource = 'D'
    await assert.rejects(core.read('s', 't', 'doc'), { code: 'SCOPE_MISMATCH' })
  } finally { await fixture.close() }
})

test('ResourceAuthorization session refreshes on 401 before clearing grant and invalidates if retry still fails', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-authz-401-'))
  let grant: StoredGrant | undefined = { refreshToken: 'r0', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'alice', tenant: 'A', spaces: ['A'], generation: 1 } }
  let sessionMode: 'once-401' | 'always-401' = 'once-401'
  let sessionCalls = 0
  let refreshCalls = 0
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) {
      refreshCalls++
      return Response.json({ access_token: `a${refreshCalls}`, refresh_token: `r${refreshCalls}`, expires_in: 900, subject: 'alice', spaces: ['A'], tenant: 'A' })
    }
    if (path.endsWith('/session')) {
      sessionCalls++
      if (sessionMode === 'always-401' || sessionCalls === 1) {
        return Response.json({ error: { code: 'TOKEN_EXPIRED' } }, { status: 401 })
      }
      return Response.json({ subject: 'alice', spaces: ['A'] })
    }
    throw new Error(`Unexpected path ${path}`)
  }), {
    read: async () => grant,
    write: async value => { grant = structuredClone(value) },
    delete: async () => { grant = undefined },
  }, async () => {})
  try {
    await auth.restore()
    const core = new OpcCore(auth, home)
    await core.authz.session()
    assert.equal(sessionCalls, 2)
    assert.equal(refreshCalls, 2)
    assert.equal(auth.state.signedIn, true)
    assert.equal(grant?.refreshToken, 'r2')

    sessionMode = 'always-401'
    const now = Date.now
    try {
      Date.now = () => now() + 61_000
      await assert.rejects(core.authz.session(), { code: 'TOKEN_EXPIRED' })
    } finally { Date.now = now }
    assert.equal(auth.state.signedIn, false)
    assert.equal(grant, undefined)
  } finally {
    await auth.dispose()
    await rm(home, { recursive: true, force: true })
  }
})
