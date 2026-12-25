import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { AppDelivery, formatPublishRejectionError, worker, type AppDocument, type DeliveryJob } from '../src/host/app-delivery.ts'
import { ContextStore, identityHash } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'

function deliveryFixture(base = 'https://platform.example.test', rows: AppDocument[] = [], home = tmpdir()) {
  const contexts = new ContextStore()
  contexts.replace({ issuer: base, subject: 'owner', tenant: 'test', spaces: ['test'], generation: 1 })
  const core = Object.assign(new EventEmitter(), {
    auth: { contexts, http: { base }, token: async () => 'platform-fixture-token' },
  }) as unknown as OpcCore
  const delivery = new AppDelivery(core, home, {
    read: async key => key === 'publish-config-request1' ? { rows: JSON.stringify(rows) } : {} as Record<string, string>,
    write: async () => {},
  })
  return { delivery, expected: contexts.applicationContextId! }
}

const candidateJob: DeliveryJob = {
  id: 'ade2b0fa-7def-4be5-b6db-bc6a44d791ae', name: '示例应用', slug: 'example-app',
  url: 'https://app.example.test', session: 'fixture', status: 'verifying', requestId: 'request1', events: [],
}

test('returning from a rejected submission keeps the local draft and clears the rejected attempt', async t => {
  const home = await mkdtemp(join(tmpdir(), 'opc-rejected-delivery-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const issuer = 'https://platform.example.test'
  const { delivery, expected } = deliveryFixture(issuer, [], home)
  const dir = join(home, 'opc', 'apps', identityHash({ issuer, subject: 'owner' }), candidateJob.id)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'job.json'), JSON.stringify({
    ...candidateJob, status: 'ready', archivedRevision: 'archive', revision: 'a'.repeat(32),
    hashes: { 'app.tar': 'tar' }, proposal: { contract: {} },
    confirmationToken: 'previous-confirmation', error: '应用数据库名称已被占用',
    deploymentProgress: { phase: 'submission_rejected' },
    configDraft: { artifactHash: 'old-draft', rows: [{ key: 'DB_NAME', value_source: 'manual' }], versionNote: 'fixture' },
  }))
  const reopened = await delivery.reopenDeployment(candidateJob.id, expected)
  assert.equal(reopened.status, 'ready')
  assert.equal(reopened.deploymentProgress, undefined)
  assert.equal(reopened.requestId, undefined)
  assert.equal(reopened.error, undefined)
  const draft = await delivery.configDraft(candidateJob.id, expected)
  assert.equal(draft?.artifactHash, reopened.artifactHash)
  assert.equal(draft?.versionNote, 'fixture')
  assert.equal(draft?.rows[0].key, 'DB_NAME')
  assert.equal((await delivery.reopenReview(candidateJob.id, expected)).status, 'review')
  assert.equal((await delivery.reopenReview(candidateJob.id, expected)).status, 'review')
  await writeFile(join(dir, 'job.json'), JSON.stringify({
    ...candidateJob, status: 'review', proposal: { contract: {} },
    error: '上次发布未提交', deploymentProgress: { phase: 'submission_rejected' },
  }))
  const reviewing = await delivery.reopenReview(candidateJob.id, expected)
  assert.equal(reviewing.status, 'review')
  assert.equal(reviewing.deploymentProgress, undefined)
  assert.equal(reviewing.error, undefined)
})

test('deployment logs use the current request for both first deployment and upgrade', async () => {
  const paths: string[] = []
  const server = createServer((req, res) => {
    const path = req.url ?? ''
    paths.push(path)
    res.setHeader('Content-Type', 'application/json')
    const requestId = path.includes('/request1?') ? 'request1' : 'request2'
    res.end(JSON.stringify(path.endsWith('/logs') ? { build_log: 'legacy logs' } : {
      request_id: requestId, status: 'building', version: requestId === 'request1' ? 1 : 2,
      build_log: `Docker output for ${requestId}`,
    }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const home = await mkdtemp(join(tmpdir(), 'opc-deployment-logs-'))
  try {
    const address = server.address() as { port: number }
    const issuer = `http://127.0.0.1:${address.port}`
    const { delivery, expected } = deliveryFixture(issuer, [], home)
    const dir = join(home, 'opc', 'apps', identityHash({ issuer, subject: 'owner' }), candidateJob.id)
    await mkdir(dir, { recursive: true })
    const writeJob = (job: DeliveryJob) => writeFile(join(dir, 'job.json'), JSON.stringify(job))
    const archived = { ...candidateJob, archivedRevision: 'ab123' }
    await writeJob({ ...archived, upgrade: false })
    assert.equal((await delivery.deploymentLogs(candidateJob.id, expected)).build_log, 'Docker output for request1')
    await writeJob({ ...archived, upgrade: true, requestId: 'request2' })
    assert.equal((await delivery.deploymentLogs(candidateJob.id, expected)).build_log, 'Docker output for request2')
    await writeJob(candidateJob)
    assert.equal((await delivery.deploymentLogs(candidateJob.id, expected)).build_log, 'legacy logs')
    assert.deepEqual(paths, [
      '/integration/v1/apps/example-app/requests/request1?live_logs=1',
      '/integration/v1/apps/example-app/requests/request2?live_logs=1',
      '/integration/v1/apps/example-app/logs',
    ])
  } finally {
    await rm(home, { recursive: true, force: true })
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})

test('online runtime configuration uses the authenticated Platform routes', async t => {
  const requests: AppDocument[] = []
  const changes = { kind: 'config', base_version: 1, base_config_revision: 'active', changes: { PUBLIC_ORIGIN: 'https://app.example.test' } }
  const status = { config_revision: 'active', config_number: 1, editable_keys: ['PUBLIC_ORIGIN'], operation: null, revisions: [] }
  const operation = { id: 'test-operation', kind: 'config', state: 'pending' }
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined
    requests.push({ path: req.url, method: req.method, auth: req.headers.authorization, body })
    res.setHeader('Content-Type', 'application/json')
    res.statusCode = req.method === 'POST' ? 202 : 200
    res.end(JSON.stringify(req.method === 'POST' ? operation : status))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())))
  const address = server.address() as { port: number }
  const { delivery, expected } = deliveryFixture(`http://127.0.0.1:${address.port}`)
  assert.deepEqual(await delivery.runtimeManagement('supplier-audit-sys', expected), status)
  assert.deepEqual(await delivery.runtimeManagement('supplier-audit-sys', expected, changes), operation)
  await assert.rejects(delivery.platform('/supplier-audit-sys/runtime-management/arbitrary', expected), /不支持的应用操作/)
  const path = '/integration/v1/apps/supplier-audit-sys/runtime-management'
  const auth = 'Bearer platform-fixture-token'
  assert.deepEqual(requests, [
    { path, method: 'GET', auth, body: undefined },
    { path, method: 'POST', auth, body: changes },
  ])
})

test('deployment cancellation reaches Platform and saves its receipt', async t => {
  const requests: AppDocument[] = []
  const home = await mkdtemp(join(tmpdir(), 'opc-deployment-cancel-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    requests.push({ path: req.url, method: req.method, body: Buffer.concat(chunks).toString() })
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({
      request_id: candidateJob.requestId, status: 'cancelled',
      published_version: 0, progress: { phase: 'cancelled', retry_safe: true },
    }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())))
  const address = server.address() as { port: number }
  const issuer = `http://127.0.0.1:${address.port}`
  const { delivery, expected } = deliveryFixture(issuer, [], home)
  const dir = join(home, 'opc', 'apps', identityHash({ issuer, subject: 'owner' }), candidateJob.id)
  const path = join(dir, 'job.json')
  await mkdir(dir, { recursive: true })
  await writeFile(path, JSON.stringify({ ...candidateJob, archivedRevision: 'ab123', status: 'building' }))
  const cancelled = await delivery.cancelDeployment(candidateJob.id, candidateJob.requestId!, expected)
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.deploymentProgress.phase, 'cancelled')
  assert.deepEqual(requests, [{ path: '/integration/v1/apps/example-app/requests/request1/cancel', method: 'POST', body: '{}' }])
})

test('candidate login and business requests use the authorized proxy and selected credential resource', async () => {
  const seen: AppDocument[] = []
  const server = createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(Buffer.from(chunk))
      const probe = JSON.parse(Buffer.concat(chunks).toString())
      assert.equal(req.url, '/integration/v1/apps/example-app/requests/request1/probe')
      assert.equal(req.headers.authorization, 'Bearer platform-fixture-token')
      seen.push(probe)
      res.setHeader('Content-Type', 'application/json')
      if (probe.path === '/signin') {
        assert.equal(probe.target, undefined)
        assert.deepEqual(JSON.parse(probe.body), { username: 'test-owner', password: 'fixture-password' })
        res.end(JSON.stringify({ status: 200, headers: { 'Set-Cookie': ['first=one; HttpOnly', 'second=two; Path=/'] }, body: '{"token":"legacy-only"}' }))
      } else {
        assert.equal(probe.path, '/records?size=4')
        assert.equal(probe.target, 'sample-records')
        assert.equal(probe.headers.Cookie, 'first=one; second=two')
        res.end(JSON.stringify({ status: 200, headers: { 'Content-Type': ['application/json'] }, body: '{"records":[1]}', proof: 'sample-proof' }))
      }
    } catch (error) {
      res.statusCode = 500
      res.end(String(error))
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const root = await mkdtemp(join(tmpdir(), 'opc-candidate-invoke-'))
  try {
    const address = server.address() as { port: number }
    const { delivery, expected } = deliveryFixture(`http://127.0.0.1:${address.port}`, [
      { key: 'LOGIN_USER', value: 'test-owner' },
      { key: 'LOGIN_PASSWORD', value: '', resource_id: 'app-login', resource_key: 'CUSTOM_PASSWORD' },
    ])
    delivery.platform = async (path, _expected, options) => {
      if (path.endsWith('/config-values')) {
        assert.deepEqual(options?.body, { bindings: [{ key: 'LOGIN_PASSWORD', resource_id: 'app-login', resource_key: 'CUSTOM_PASSWORD' }] })
        return { values: { LOGIN_PASSWORD: 'fixture-password' } }
      }
      assert.equal(path, '/example-app/requests/request1')
      return { request_id: 'request1', status: 'runtime_ready', version: 1 }
    }
    const job = { ...candidateJob, proposal: { delivery_format: 1, contract: {
      base_url: candidateJob.url,
      verification: { targets: [{ id: 'sample-records', kind: 'operation', operation: 'records' }] },
      auth_profiles: { session: { login_url: '/signin', username_env: 'LOGIN_USER', password_env: 'LOGIN_PASSWORD' } },
      apis: [{ id: 'records', effect: 'read', method: 'GET', path: '/records', parameters: [{ name: 'size', in: 'query', type: 'integer' }],
        auth: { type: 'header', header: 'Cookie', profile: 'session' } }],
    } } }
    const signal = new AbortController().signal
    await assert.rejects(delivery.observeDeployment(job, root, { kind: 'operation', target: 'other' }, expected, signal), /只读业务验收目标/)
    const observation = { kind: 'operation', target: 'sample-records', operation: 'ignored', params: { size: 4 } }
    const result = await delivery.observeDeployment(job, root, observation, expected, signal)
    assert.deepEqual(result, { operation: 'records', status: 200, content_type: 'application/json', content: '{"records":[1]}', proof: 'sample-proof' })
    assert.deepEqual(seen.map(probe => probe.method), ['POST', 'GET'])

    const profile: AppDocument = job.proposal.contract.auth_profiles.session
    profile.login_body_template = { username: 'env:MISSING_USER', password: '${password}' }
    await assert.rejects(delivery.observeDeployment(job, root, observation, expected, signal), /没有配置值的键：MISSING_USER/)
    assert.equal(seen.length, 2)
    delete profile.login_body_template
    job.proposal.contract.apis[0].auth.type = 'bearer'
    await assert.rejects(delivery.observeDeployment(job, root, observation, expected, signal), /须声明.*token_json_path/)
    profile.token_json_path = 'session.token'
    await assert.rejects(delivery.observeDeployment(job, root, observation, expected, signal), /缺少方案声明的 Token 路径：session.token/)
    assert.deepEqual(seen.map(probe => probe.method), ['POST', 'GET', 'POST', 'POST'])
  } finally {
    await rm(root, { recursive: true, force: true })
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})

test('candidate HTTP reads use the declared path and carry the original probe proof', async () => {
  const { delivery, expected } = deliveryFixture()
  const root = await mkdtemp(join(tmpdir(), 'opc-candidate-http-'))
  try {
    delivery.platform = async (path, _expected, options) => {
      if (path.endsWith('/probe')) {
        assert.deepEqual(options?.body, { method: 'GET', path: '/preview', target: 'preview' })
        return { status: 200, headers: { 'Content-Type': ['text/html'] }, body: '<title>Fixture</title>', proof: 'signed-proof' }
      }
      return { status: 'runtime_ready', version: 1 }
    }
    const job = { ...candidateJob, proposal: { delivery_format: 1, contract: {
      verification: { targets: [{ id: 'preview', kind: 'http', path: '/preview', method: 'GET' }] },
    } } }
    const observed = await delivery.observeDeployment(job, root, { kind: 'http', target: 'preview', path: '/ignored' }, expected, new AbortController().signal)
    assert.equal(observed.content, '<title>Fixture</title>')
    assert.equal(observed.proof, 'signed-proof')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('an inherited value must exist on the active version and an app default is used with an empty placeholder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-delivery-preview-'))
  try {
    const { delivery, expected } = deliveryFixture()
    delivery.platform = async () => ({ app_config: [{ key: 'EXISTING_OPT', value: '' }] })
    const job = { ...candidateJob, upgrade: true, proposal: { contract: { configs: [
      { key: 'EXISTING_OPT', value_plan: { kind: 'inherit' }, default: 'must-not-replace-empty' },
      { key: 'NEW_DEFAULT', value_plan: { kind: 'default' }, default: '', app_default: 'startup-default' },
    ] } } }
    const signal = new AbortController().signal
    const values = await delivery.previewDeliveryConfig(job, root, expected, signal)
    assert.deepEqual(values.map((row: AppDocument) => [row.key, row.value]), [['EXISTING_OPT', ''], ['NEW_DEFAULT', 'startup-default']])
    job.proposal.contract.configs[0].key = 'UNKNOWN_OPT'
    await assert.rejects(delivery.previewDeliveryConfig(job, root, expected, signal), /UNKNOWN_OPT.*无法沿用/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('editing a modern app cannot invoke the legacy configuration mutation', async () => {
  const { delivery, expected } = deliveryFixture()
  delivery.platform = async path => {
    assert.equal(path, '/example-app')
    return { build_log: `[Artifact] delivery.json:${'a'.repeat(64)}\n` }
  }
  await assert.rejects(delivery.updateConfig('example-app', { app_config: [] }, expected), /AI 分析配置变更/)
})

test('first deployment recovery uses the existing application identity without its reservation token', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-first-release-retry-'))
  try {
    const source = join(home, 'source')
    await mkdir(source)
    await writeFile(join(source, 'index.html'), '<h1>Retry</h1>')
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'admin', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), {
      auth: { contexts, http: { base: new URL('https://platform.test') } },
    }) as unknown as OpcCore
    const delivery = new AppDelivery(core, join(home, 'delivery'), { async read() { return {} }, async write() {} }, {})
    const appId = 'd361515b-451e-4f37-834c-e61b59e7d946'
    const calls: string[] = []
    delivery.platform = async path => {
      calls.push(path)
      if (path === '/failed-app') return { id: appId, slug: 'failed-app', name: 'Failed App',
        can_manage: true, current_version: 0, status: 'failed', app_url: 'http://failed-app.apps.opc.intra' }
      throw new Error('Unexpected platform call: ' + path)
    }
    const job = await delivery.create({ name: 'Failed App', slug: 'failed-app', source, upgrade: true }, 'session', expected)
    const { job: saved } = await delivery.open(delivery.scope(expected).directory, job.id)
    assert.equal(saved.retryAppId, appId)
    assert.equal(saved.reservationId, undefined)
    assert.equal(saved.deliveryMode, 'initial')
    assert.deepEqual(calls, ['/failed-app'])
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('idle drafts stop blocking the session after one hour and are removed after seven days', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-idle-delivery-'))
  try {
    const { delivery, expected } = deliveryFixture(undefined, [], home)
    const { directory } = delivery.scope(expected)
    const session = 'session-ad1d1fe6-86db-445d-84c2-a98f93a5c4eb'
    const source = join(home, 'source')
    await mkdir(source)
    await writeFile(join(source, 'index.html'), '<h1>Keep the source</h1>')
    delivery.platform = async () => ({ available: true, app_url: 'https://fixture.test' })
    const put = async (id: string, hours: number, extra: Partial<DeliveryJob> = {}) => {
      const root = join(directory, id)
      await mkdir(root, { recursive: true })
      const activityAt = Date.now() - hours * 3_600_000
      await writeFile(join(root, 'job.json'), JSON.stringify({
        id, name: 'Fixture', slug: 'old-app', session, analysisSessionId: session, status: 'draft', events: [],
        activityAt, sourcePath: source, ...extra,
      }))
    }
    const expired = '11111111-1111-4111-8111-111111111111'
    const idle = '22222222-2222-4222-8222-222222222222'
    const submitted = '33333333-3333-4333-8333-333333333333'
    await put(expired, 7 * 24 + 1, { archivedRevision: "reviewed-draft" })
    await put(idle, 24)
    await put(submitted, 7 * 24 + 1, { requestId: 'submitted', analysisSessionId: undefined })
    const input = { name: 'New', slug: 'new-app', source, keepCurrentSession: true }
    const recent = '44444444-4444-4444-8444-444444444444'
    await put(recent, 0.5)
    await assert.rejects(delivery.create(input, session, expected), new RegExp(`SESSION_CONFLICT:${recent}:idle`))
    const created = await delivery.create({ ...input, pauseSessionJobId: recent }, session, expected)
    assert.equal((await delivery.getJob(recent, expected)).sessionPaused, true)
    assert.equal(created.status, 'draft')
    const remaining = await delivery.list(expected)
    assert.deepEqual(remaining.map(job => job.id).sort(), [created.id, recent, idle, submitted].sort())
    assert.equal(await readFile(join(source, 'index.html'), 'utf8'), '<h1>Keep the source</h1>')
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('formatPublishRejectionError translates known platform rejection messages while preserving original details', () => {
  const translated = formatPublishRejectionError(400, 'a data resource target changed after confirmation; reconcile the resource before deployment')
  assert.match(translated, /数据资源/)
  assert.match(translated, /修改配置表单无法解决/)
  assert.ok(translated.includes('a data resource target changed after confirmation; reconcile the resource before deployment'))
  assert.equal(
    formatPublishRejectionError(409, 'deployment artifacts do not match the archived delivery revision'),
    '发布制品与平台归档不一致。请返回核对方案重新生成交付包，再确认发布。',
  )
  assert.equal(formatPublishRejectionError(400, 'custom error'), 'custom error')
})

test('worker read_failed rejects missing revision with clear Chinese error and keeps path traversal guard', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-worker-read-failed-'))
  try {
    await assert.rejects(
      () => worker({ action: 'read_failed', path: '@deployment/logs', root, revision: '' }),
      /当前没有可读取的失败部署版本记录或本地部署日志/,
    )
    await assert.rejects(
      () => worker({ action: 'read_failed', path: '@deployment/logs', root, revision: '../etc' }),
      /Invalid revision/,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
