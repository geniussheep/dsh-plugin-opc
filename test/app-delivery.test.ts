import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, chmod, stat, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { zipSync, strToU8 } from 'fflate'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import { createLiveSession, MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import type { SessionId } from '@deepseek-ai/dsh-session'
import SessionStore, { type Session } from '@deepseek-ai/dsh-session-store'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionTitleService from '@deepseek-ai/dsh-session-title'
import { AppDelivery, AppRequestError, fingerprint, worker, type AppDocument } from '../src/host/app-delivery.ts'
import { attachAppAgent } from '../src/host/app-agent.ts'
import { ContextStore, identityHash } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'

function proposal(url: string) {
  return { summary: '补齐容器启动配置，保留原有查询业务', changes: [{ path: 'Dockerfile', reason: '容器化', content: 'FROM python:3.11-alpine\nCOPY main.py /app.py\nCMD ["python", "/app.py"]\n' }], unresolved: [],
    contract: { schema_version: 1, slug: 'test-app', name: '测试查询', description: '查询测试记录', base_url: url,
      runtime: { language: 'python', version: '3.11', port: 8080 }, build_context: ['Dockerfile', 'main.py'],
      health: { path: '/healthz', status: 200, json_contains: { service: 'test-app' } }, configs: [], resources: [], pages: [],
      apis: [{ id: 'lookup', method: 'GET', path: '/lookup', purpose: '读取记录', evidence: ['main.py:1'], parameters: [], request_body: null, responses: { '200': { description: '查询结果' } }, auth: { type: 'none' }, effect: 'read', confirmation_required: false }],
      verification: { cases: [{ operation: 'lookup', json_contains: { ok: true } }] }, unresolved: [] } }
}

test('large proposals resume from saved parts, preserve content and generate deployable artifacts', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-large-proposal-'))
  try {
    const source = join(home, 'source')
    const root = join(home, 'job')
    const url = 'http://test-app.apps.opc.test'
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'def lookup():\n    return {"ok": True}\n')
    await worker({ action: 'prepare', root, source, slug: 'test-app', url })
    const base = proposal(url)
    const { contract, changes, ...rest } = base
    const call = (action: string, args = {}) => worker({ action, root, draft_revision: 2, ...args })
    await assert.rejects(call('assemble_current_proposal'), /没有已保存的提案草稿/)
    const overview = await call('source_overview')
    assert.deepEqual(overview.roots, ['main.py'])
    assert.equal(overview.changes, undefined)
    const stage = (section: string, part: number, content: string, last: boolean, extra = {}) =>
      call('stage_proposal', { section, part, content, last, ...extra })
    const header = await stage('proposal', 1, JSON.stringify({ ...rest, changes: [{ ...changes[0], id: 'docker', content: undefined }],
      readiness: { outcome: 'ready', reason: 'fixture' }, contract: { ...contract, storage_mounts: [] },
    }), true)
    await stage('file.docker', 1, changes[0].content, true)
    await call('stage_proposal', { section: 'contract.apis', part: 1, items: [], last: false })
    await call('stage_proposal', { section: 'contract.apis', part: 2, items: contract.apis, last: true })
    await assert.rejects(stage('contract.apis', 1, '[]', false), /同一种分段格式/)
    const partial = await stage('contract.configuration_review', 1, '{"summary":"incomplete', false)
    assert.equal(partial.draft_id, header.draft_id)
    await stage('contract.configuration_review', 1, '{"summary":"incomplete', false)
    await assert.rejects(stage('contract.configuration_review', 3, '"}', true), /第 2 段/)
    await assert.rejects(stage('contract.configuration_review', 1, 'different', false), /replace/)
    const status = await call('proposal_draft_status')
    assert.equal(status.sections.find((s: AppDocument) => s.section === 'contract.configuration_review').next_part, 2)
    await assert.rejects(call('assemble_proposal', { draft_id: header.draft_id }), /contract\.configuration_review/)
    await call('clear_proposal_section', { section: 'contract.configuration_review' })
    const pattern = 'A'.repeat(10_000)
    const section = 'contract.configuration_review'
    for (let index = 0; index < 108; index++) {
      const prefix = index === 0 ? '{"summary":"' : ''
      const suffix = index === 107 ? '","evidence":["main.py:1"]}' : ''
      await stage(section, index + 1, prefix + pattern + suffix, index === 107)
    }
    await assert.rejects(call('assemble_proposal', { draft_id: 'invalid' }), /草稿编号/)
    await assert.rejects(stage('contract.__proto__', 1, '{}', true), /分段字段/)
    await assert.rejects(stage('summary', 1, '超'.repeat(5000), true), /单段/)
    const assembled = await call('assemble_current_proposal')
    assert.equal(assembled.contract.configuration_review.summary.length, 1_080_000)
    assert.deepEqual(assembled.contract.apis, contract.apis)
    assert.equal(assembled.changes[0].content, changes[0].content)
    const result = await worker({ action: 'bundle', root, revision: 'large', proposal: { ...assembled, delivery_format: 1 }, dockerfile_only: true })
    const bundle = join(root, 'large', 'bundle')
    const plan = await readFile(join(bundle, 'delivery.json'))
    assert.ok(plan.byteLength > 1_048_576 && plan.byteLength < 2_097_152)
    assert.equal(JSON.parse(plan.toString()).contract.configuration_review.summary, pattern.repeat(108))
    assert.deepEqual(Object.keys(result.summary.files).sort(), ['app-manifest.json', 'app.tar', 'delivery.json'])
    assembled.contract.configuration_review.summary = pattern.repeat(220)
    await assert.rejects(worker({ action: 'bundle', root, revision: 'oversized', proposal: { ...assembled, delivery_format: 1 }, dockerfile_only: true }),
      /delivery\.json.*2 MiB/)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('host rejects changes to the confirmed container port', async () => {
  const delivery = new AppDelivery({} as OpcCore, tmpdir(), { async read() { return {} }, async write() {} })
  const url = 'http://127.0.0.1:8080'
  await assert.rejects(delivery.submit({ id: 'port', name: 'App', slug: 'test-app', url, session: '', port: 9000,
    status: 'analyzing', events: [] }, tmpdir(), proposal(url), new AbortController().signal), /容器端口/)
})

test('host fetches application resource metrics from the authenticated Platform endpoint', async () => {
  const metrics = { app_slug: 'hrs', available: true, replicas_running: 1 }
  const requests: Array<{ method?: string; url?: string; authorization?: string }> = []
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, authorization: req.headers.authorization })
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(metrics))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const core = { auth: {
      contexts, http: { base: new URL(`http://127.0.0.1:${address.port}`) }, token: async () => 'fixture-token',
    } } as unknown as OpcCore
    const delivery = new AppDelivery(core, tmpdir(), { read: async () => ({}), write: async () => {} })

    assert.deepEqual(await delivery.metrics('hrs', contexts.applicationContextId!), metrics)
    assert.deepEqual(requests, [{ method: 'GET', url: '/integration/v1/apps/hrs/metrics', authorization: 'Bearer fixture-token' }])
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})

test('runtime assessment waits for an AI-selected HTTP status on the application address', async () => {
  const delivery = new AppDelivery({} as OpcCore, tmpdir(), { async read() { return {} }, async write() {} })
  delivery.platform = async () => ({ status: 'runtime_ready', version: 1 })
  const visited: string[] = []
  const server = createServer((req, res) => {
    visited.push(req.url!)
    res.statusCode = visited.length === 1 ? 503 : 302
    if (res.statusCode === 302) res.setHeader('Location', '/login')
    res.end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    const job = { id: 'assessment', name: 'App', slug: 'test-app', url: `http://127.0.0.1:${address.port}`,
      session: '', status: 'verifying' as const, events: [] }
    const result = await delivery.observeDeployment(job, tmpdir(), { kind: 'http', path: '/app', expected_statuses: [302], within_seconds: 3 }, '', new AbortController().signal)
    assert.equal(result.status, 302)
    assert.equal(result.redirect_path, '/login')
    assert.deepEqual(visited, ['/app', '/app'])
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})

test('deployment agent scopes instructions and tools by mode and reads confirmed Platform values', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-delivery-modes-'))
  const revision = 'fixture-revision'
  const requests: string[] = []
  const appPath = '/integration/v1/apps/test-app'
  const server = createServer(async (req, res) => {
    const path = req.url ?? ''
    requests.push(path)
    res.setHeader('Content-Type', 'application/json')
    const payloads: Record<string, unknown> = {
      [appPath]: { can_manage: true, status: 'running', current_version: 3 },
      [appPath + '/versions']: { versions: [{
        version: 3, status: 'running', is_active: true, config_revision: revision,
        download_urls: { 'delivery.json': '/fixture-plan', 'confirmed-deployment.json': '/fixture-snapshot' },
      }] },
      [appPath + '/versions/3/artifacts/delivery.json']: { base_version: 2 },
      [appPath + '/versions/3/artifacts/confirmed-deployment.json']: {
        config_revision: revision, app_config: [{ key: 'MODE', value: 'from-confirmation' }],
        storage_mounts: [{ container_path: '/data' }],
      },
      [appPath + '/config-values']: { values: { REDIS_URL: 'fixture-resource-value' } },
    }
    if (path === appPath + '/config-values') {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(chunk)
      const request = JSON.parse(Buffer.concat(chunks).toString())
      if (req.method !== 'POST' || request.bindings?.[0]?.resource_id !== 'fixture-redis') {
        res.writeHead(400).end('{}')
        return
      }
    }
    res.writeHead(path in payloads ? 200 : 404).end(JSON.stringify(payloads[path] ?? {}))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    const url = `http://127.0.0.1:${address.port}`
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const core = Object.assign(new EventEmitter(), { auth: {
      contexts, http: { base: new URL(url) }, token: async () => 'fixture-token',
    } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    delivery.submit = async (job, _root, candidate) => {
      job.proposal = candidate
      job.status = 'review'
    }
    const tools = new Map<string, any>()
    let prompt = ''
    attachAppAgent({
      agents: {
        get: () => undefined,
        create: async ({ setup, sessionId }: any) => {
          tools.clear()
          const agent = {
            session: { id: sessionId },
            tools: { restrict() {}, register: (tool: any) => tools.set(tool.name, tool) },
            systemPrompt: { section: ({ text }: { text: string | (() => string) }) => {
              prompt = typeof text === 'string' ? text : text()
            } },
            on() {}, inject() {}, cancel() {}, followup() {}, async whenIdle() {},
          }
          setup(agent)
          return { agent }
        },
      },
      get: () => undefined,
      on: () => () => {},
      effect() {},
    } as any, delivery)
    for (const updating of [false, true]) {
      const job: import('../src/host/app-delivery.ts').DeliveryJob = {
        id: updating ? 'update-fixture' : 'initial-fixture', slug: 'test-app', name: '测试应用',
        url, port: 8080, session: '', status: 'analyzing', events: [], upgrade: updating,
        modelSelection: { provider: 'fixture-provider', model: 'fixture-model' },
        deliveryMode: updating ? 'update' : 'initial',
      }
      await delivery.analyze!(job, home, '', new AbortController().signal, async () => {
        const inspect = tools.get('opc_delivery_inspect')
        const submit = tools.get('opc_delivery_submit')
        const options = submit.parameters.properties.contract.properties.data_plan.properties.strategy.enum
        assert.deepEqual(options, updating ? ['reuse', 'postgres_copy'] : ['initialize'])
        assert.equal(inspect.parameters.properties.action.enum.includes('active_version'), updating)
        assert.equal(inspect.parameters.properties.action.enum.includes('database_schema'), updating)
        assert.equal(tools.get('opc_delivery_observe').parameters.properties.kind.enum.includes('rehearsal'), updating)
        assert.doesNotMatch(prompt, /\/v1\/apps\/transform|\.work-delivery-pending/)
        if (updating) {
          assert.match(prompt, /name: opc-app-updater/)
          assert.doesNotMatch(prompt, /\binitialize\b/)
          const baseline = JSON.parse(await inspect.execute({ action: 'active_version' }))
          assert.deepEqual(baseline.configs, [{ key: 'MODE', value: 'from-confirmation' }])
          assert.deepEqual(baseline.mounts, [{ container_path: '/data' }])
        } else {
          assert.match(prompt, /name: opc-app-adapter/)
          assert.doesNotMatch(prompt, /\b(?:active_version|postgres_copy|rehearsal)\b/)
          await assert.rejects(inspect.execute({ action: 'active_version' }), /action|不支持/)
        }
        const resource = JSON.parse(await inspect.execute({ action: 'config_values',
          bindings: [{ key: 'REDIS_URL', resource_id: 'fixture-redis', resource_key: 'REDIS_URL' }] }))
        assert.equal(resource.resources.REDIS_URL, 'fixture-resource-value')
        const candidate = (strategy: string) => ({ ...proposal(url),
          readiness: { outcome: 'ready', reason: '已核对样例源码和资源' },
          contract: { ...proposal(url).contract, storage_mounts: [], data_plan: { strategy, summary: '测试', recovery: '测试恢复' },
            configuration_review: { summary: '核对样例配置', evidence: ['main.py:1'] },
            verification: { targets: [{ id: 'record', kind: 'operation', operation: 'lookup', expected: '返回记录' }] },
          },
        })
        if (!updating) {
          const valid = candidate('initialize')
          const { data_plan, ...contract } = valid.contract
          await assert.rejects(submit.execute({ proposal: JSON.stringify({ data_plan }) }),
            /data_plan.*顶层.*contract\.data_plan.*完整提案/)
          await assert.rejects(submit.execute({ summary: '继续部署' }), /缺少.*contract.*完整提案/)
          await assert.rejects(submit.execute({ proposal: JSON.stringify({ ...valid, contract }) }),
            /缺少 contract\.data_plan\.strategy.*initialize/)
        }
        await assert.rejects(submit.execute({ proposal: JSON.stringify(candidate(updating ? 'initialize' : 'postgres_copy')) }), /data_plan\.strategy/)
        const { readiness, ...withoutDecision } = candidate(options[0])
        await assert.rejects(submit.execute({ ...withoutDecision, changes: [] }), /readiness/)
        if (updating) {
          const draft = tools.get('opc_delivery_draft')
          const submitDraft = tools.get('opc_delivery_submit_draft')
          const valid = candidate(options[0])
          const { apis, pages, ...contract } = valid.contract
          await draft.execute({ action: 'save', section: 'proposal', part: 1,
            content: JSON.stringify({ ...valid, contract, changes: [] }), last: true })
          await assert.rejects(submitDraft.execute({}), /contract\.apis.*contract\.pages/)
          await draft.execute({ action: 'save', section: 'contract.apis', part: 1, items: apis, last: true })
          await draft.execute({ action: 'save', section: 'contract.pages', part: 1, items: pages, last: true })
          await submitDraft.execute({})
        } else {
          await submit.execute({ ...candidate(options[0]), changes: [] })
        }
        assert.deepEqual(job.proposal?.readiness, readiness)
        assert.equal(job.proposal?.base_version, updating ? 3 : 0)
        const current = JSON.parse(await inspect.execute({ action: 'read_current_proposal', path: 'contract.apis' }))
        assert.deepEqual(JSON.parse(current.text), candidate(options[0]).contract.apis)
      })
    }
    const repairJob: import('../src/host/app-delivery.ts').DeliveryJob = {
      id: 'repair-fixture', slug: 'test-app', name: '测试应用', url, session: '', status: 'analyzing', events: [],
      modelSelection: { provider: 'fixture-provider', model: 'fixture-model' },
    }
    const repairPlan = { ...proposal(url), changes: [], readiness: { outcome: 'ready', reason: '已核对' },
      contract: { ...proposal(url).contract, verification: { targets: [] },
        data_plan: { strategy: 'initialize', summary: '测试', recovery: '测试恢复' } } }
    delivery.submit = async (job, _root, candidate) => {
      if (candidate.summary.startsWith('broken')) throw new Error('部署说明无效')
      if (candidate.summary === 'new-error') throw new Error('仍缺少配置值')
      job.proposal = candidate
      job.status = 'review'
    }
    await delivery.analyze!(repairJob, home, '', new AbortController().signal, async () => {
      const submit = tools.get('opc_delivery_submit')
      for (const markdown of ['broken 1', 'broken 2']) {
        await assert.rejects(submit.execute({ ...repairPlan, summary: markdown }), /部署说明/)
      }
      await assert.rejects(submit.execute({ ...repairPlan, summary: 'new-error' }), /缺少配置值/)
      await submit.execute({ ...repairPlan, summary: 'complete' })
      assert.equal(repairJob.proposal?.summary, 'complete')
    })
    const repeatedJob = { ...repairJob, id: 'repeated-fixture', status: 'analyzing' as const, proposal: undefined, events: [] }
    await assert.rejects(delivery.analyze!(repeatedJob, home, '', new AbortController().signal, async () => {
      const submit = tools.get('opc_delivery_submit')
      const repeated = { ...repairPlan, summary: 'broken unchanged' }
      await assert.rejects(submit.execute(repeated), /部署说明/)
      await assert.rejects(submit.execute(repeated), /部署说明/)
      await assert.rejects(submit.execute(repeated), /已停止自动重试/)
    }), /部署说明/)
    const assessment: NonNullable<Parameters<NonNullable<AppDelivery['analyze']>>[6]> = { phase: 'runtime' }
    const requestId = '5dca25e0-de32-4cf1-8ad0-687529b95c9c'
    const assessedJob: import('../src/host/app-delivery.ts').DeliveryJob = {
      id: 'runtime-fixture', requestId, slug: 'test-app', name: '测试应用', url, session: '', status: 'verifying', events: [],
      modelSelection: { provider: 'fixture-provider', model: 'fixture-model' },
      proposal: { ...proposal(url), contract: { ...proposal(url).contract,
        verification: { targets: [{ id: 'record', kind: 'operation', operation: 'lookup', expected: '返回测试记录' }] },
      } },
    }
    delivery.observeDeployment = async (_job, _root, args) => args.kind === 'state'
      ? { status: 'runtime_ready' }
      : { status: 200, content: '{"id":7}' }
    await delivery.analyze!(assessedJob, home, '', new AbortController().signal, async () => {
      const observe = tools.get('opc_delivery_observe')
      const assess = tools.get('opc_delivery_assess')
      assert.ok(observe && assess)
      await assert.rejects(observe.execute({ kind: 'http', target: 'undeclared' }), /只读验收目标/)
      const state = JSON.parse(await observe.execute({ kind: 'state' }))
      await assert.rejects(assess.execute({ outcome: 'passed', report: '只看到了运行状态', evidence: [state.id] }), /实际响应/)
      const response = JSON.parse(await observe.execute({ kind: 'operation', target: 'record' }))
      await assess.execute({ outcome: 'passed', report: '取到了预期测试记录', evidence: [response.id] })
    }, false, assessment)
    assert.deepEqual(JSON.parse(assessment.result!.evidence[0]), {
      kind: 'operation', target: 'record', request_id: requestId, result: { status: 200, content: '{"id":7}' },
    })
    assert.ok(requests.includes(appPath + '/versions/3/artifacts/confirmed-deployment.json'))
    assert.equal(requests.filter(path => path === appPath + '/config-values').length, 2)
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
    await rm(home, { recursive: true, force: true })
  }
})

test('analysis replies preserve the bound task and only a complete proposal is bundled automatically', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-chat-'))
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
  const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
  const expected = contexts.applicationContextId!
  const url = 'http://127.0.0.1:8080'
  const analysisSessionId = 'session-aadc3eaa-feeb-4e52-993d-8c172a95d019'
  const allowReply = Promise.withResolvers<void>()
  const question = '保留现在使用的数据源吗？'
  let id: string | undefined
  let jobRoot = ''
  const waitFor = async (condition: (job: Record<string, any>) => boolean, options?: { requireIdle?: boolean }) => {
    const deadline = Date.now() + 5_000
    for (;;) {
      const job = await delivery.getJob(id!, expected)
      const idle = !options?.requireIdle || !(delivery as any).busy?.has(id!)
      if ((condition(job) && idle) || job.status === 'failed') return job
      if (Date.now() >= deadline) throw new Error(`未等到期望状态，当前状态 ${job.status}`)
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  }
  try {
    delivery.platform = async path => {
      assert.equal(path, '/check-slug')
      return { available: true, app_url: url }
    }
    const source = join(home, 'source')
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'print("fixture")\n')
    const created = await delivery.create({ name: '测试会话', slug: 'test-app', source, keepCurrentSession: true }, analysisSessionId, expected)
    id = created.id
    assert.equal(created.analysisSessionId, analysisSessionId)
    assert.equal((await delivery.getJobByAnalysisSession(analysisSessionId, expected))?.id, created.id)
    await assert.rejects(
      delivery.create({ name: '另一应用', slug: 'other-app', source, keepCurrentSession: true }, analysisSessionId, expected),
      /此会话已有未完成的交付任务/,
    )
    delivery.analyze = async (job, root, _feedback, signal, onSessionReady) => {
      jobRoot = root
      job.requestId = 'previous-attempt'
      job.deploymentProgress = { phase: 'failed', failure_kind: 'startup', retry_safe: true }
      await onSessionReady(analysisSessionId)
      const blocked = proposal(url)
      await delivery.submit(job, root, { ...blocked, contract: { ...blocked.contract, unresolved: [question] } }, signal)
      await allowReply.promise
      await delivery.recordAnalysisReply(job, root, '保留现在使用的数据源。\nPASSWORD="chat-test-secret"', signal)
      const submitted = proposal(url)
      await assert.rejects(
        delivery.submit(job, root, { ...submitted, changes: [{
          path: 'main.py', reason: '替换原业务', content: 'print("replacement")\n',
        }] }, signal, { dockerfileOnly: true }),
        /只能修改根目录 Dockerfile/,
      )
      await delivery.submit(job, root, submitted, signal, { dockerfileOnly: true })
      const preBundleRevisions = (await readdir(root)).filter(name => /^[a-f0-9]{32}$/.test(name))
      assert.equal(preBundleRevisions.length, 0)
    }
    await delivery.startAnalysis(created.id, '', expected)
    const waiting = await waitFor(job => job.status === 'review')
    assert.equal(waiting.analysisChatActive, true)
    assert.deepEqual(waiting.proposal.unresolved, [question])
    assert.equal(waiting.artifactHash, undefined)
    assert.equal((await delivery.getJobByAnalysisSession(analysisSessionId, expected))?.id, created.id)

    allowReply.resolve()
    const ready = await waitFor(job => job.status === 'ready' && !job.analysisChatActive, { requireIdle: true })
    assert.equal(ready.status, 'ready', ready.error)
    const revisions = (await readdir(jobRoot)).filter(name => /^[a-f0-9]{32}$/.test(name))
    assert.equal(revisions.length, 1)
    assert.ok(await stat(join(jobRoot, revisions[0], 'bundle', 'app.tar')))
    assert.equal(ready.analysisSessionId, analysisSessionId)
    assert.equal(ready.revisionCount, 2)
    assert.match(ready.feedbackHistory, /保留现在使用的数据源/)
    assert.match(ready.feedbackHistory, /chat-test-secret/)
    assert.ok(ready.artifactHash)
    assert.equal(ready.deploymentReviewPending, true)
    assert.notEqual(ready.requestId, 'previous-attempt')
    assert.equal(ready.deploymentProgress, undefined)
    await delivery.saveConfigDraft(created.id, { artifactHash: ready.artifactHash, rows: [] }, expected)
    assert.equal((await delivery.getJob(created.id, expected)).deploymentReviewPending, false)
  } finally {
    allowReply.resolve()
    if (id) await delivery.cancelAnalysis(id, expected).catch(() => {})
    await rm(home, { recursive: true, force: true })
  }
})

test('imports UTF-8 ZIP paths even when both headers omit the UTF-8 flag', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-zip-'))
  try {
    const path = '私池与AI后端/bff/src/main.ts'
    const content = 'console.log("ready")\n'
    const archive = Buffer.from(zipSync({ [`project/${path}`]: strToU8(content) }))
    const central = archive.readUInt32LE(archive.length - 22 + 16)
    const local = archive.readUInt32LE(central + 42)
    archive.writeUInt16LE(archive.readUInt16LE(central + 8) & ~0x800, central + 8)
    archive.writeUInt16LE(archive.readUInt16LE(local + 6) & ~0x800, local + 6)
    const source = join(home, 'source.zip')
    const root = join(home, 'job')
    await writeFile(source, archive)
    await worker({ root, action: 'prepare', source, slug: 'test-app', url: 'http://127.0.0.1:8080' })
    assert.equal(await readFile(join(root, 'review/source', path), 'utf8'), content)
    const original = await worker({ root, action: 'read', path, proposed: true })
    assert.equal(original.path, path)
    assert.equal(original.view, 'original')
    assert.match(original.text, /暂无暂存修改/)
    await assert.rejects(
      worker({ root, action: 'read', path: 'bff/src/main.ts' }),
      error => error instanceof Error && error.message.includes(path),
    )
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('route scan keeps runtime endpoints and excludes test and demo service routes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-app-route-scan-'))
  const source = join(root, 'review/source')
  try {
    const files = {
      'src/routes/test/server.cjs': "app.get('/live', handler)\n",
      'tests/gateway-rbac-permission.test.ts': "const mock = { path: '/p' }\n",
      '.claude/worktrees/local-copy/server.cjs': "app.get('/archived-working-copy', handler)\n",
      'handoff/run-correction-demo.cjs': "if (!process.argv.includes('--fixture')) throw Error('This script is demo-only')\napp.get('/', handler)\n",
      'tools/correction_server.py': '"""仅供演示。"""\nparser.add_argument("--demo")\nif not args.demo: parser.error("demo required")\nif self.path == "/action":\n    pass\n',
      'services/main.cjs': "// The extra options in --demo mode are demo-only.\nconst demo = process.argv.includes('--demo')\napp.get('/business', handler)\n",
      'nest/src/main.ts': "import { NestFactory } from '@nestjs/core'\napp.setGlobalPrefix('api')\n",
      'nest/src/health.controller.ts': '@Controller()\nexport class HealthController {\n  @Get("health")\n  health() {}\n}\n',
      'swagger.json': JSON.stringify({
        swagger: '2.0',
        paths: { '/search': { post: { parameters: [
          { in: 'query', name: 'limit', type: 'integer', description: '最大条数' },
          { in: 'body', name: 'filter', required: true, schema: { type: 'object' } },
        ] } } },
      }),
    }
    for (const [path, content] of Object.entries(files)) {
      const file = join(source, path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, content)
    }
    const scanned = await worker({ root, action: 'scan_routes_and_pages' })
    assert.deepEqual(scanned.apis.map((api: { path: string }) => api.path), ['/api/health', '/business', '/live', '/search'])
    assert.deepEqual(scanned.apis[0].evidence, ['nest/src/health.controller.ts:3'])
    assert.equal(scanned.apis[3].request_body.required, true)
    assert.deepEqual(scanned.apis[3].parameters.map((p: { in: string }) => p.in), ['query'])
    assert.ok(scanned.apis.every((api: { auth: { type: string } }) => api.auth.type === 'unknown'))
    assert.deepEqual(scanned.pages, [])

    const plan = proposal('http://127.0.0.1:8080')
    plan.changes = []
    plan.contract.apis = []
    plan.contract.build_context = ['src/routes/test']
    plan.contract.verification = { cases: [] }
    Object.assign(plan.contract, {
      auth_rules: [{ target: 'api', path: '/live', auth: { type: 'none' }, evidence: ['src/routes/test/server.cjs:1'] }],
    })
    const validated = await worker({ root, action: 'validate', allow_unresolved: true, proposal: plan })
    assert.deepEqual(validated.proposal.contract.apis.map((api: { path: string }) => api.path), ['/live'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('direct API and page auth evidence is checked against the proposed source', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-app-auth-evidence-'))
  const source = join(root, 'review/source')
  const path = 'services/安全/guard.go'
  try {
    const file = join(source, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, 'package guards\n')

    const plan = proposal('http://127.0.0.1:8080')
    plan.changes = [{
      path: `./${path}`,
      reason: '保留服务的认证处理',
      content: 'package guards\n\nfunc checkSession(session string) bool {\n    return session != ""\n}\n',
    }]
    const api = plan.contract.apis[0]
    api.evidence = [`${path}:1`]
    const apiAuth = { type: 'bearer', env: 'SERVICE_TOKEN', evidence: [`${path}:3-5`] }
    api.auth = apiAuth
    const pageAuth = { type: 'header', header: 'Cookie', env: 'WEB_SESSION', evidence: [`${path}:3`] }
    Object.assign(plan.contract, {
      pages: [{ path: '/dashboard', purpose: '看板', actions: ['查看看板'], evidence: [`${path}:1`], auth: pageAuth }],
    })
    const validate = () => worker({ root, action: 'validate', allow_unresolved: true, proposal: plan })
    assert.equal((await validate()).valid, true)

    pageAuth.evidence = [`${path}:6`]
    await assert.rejects(validate(), /拟提交文件 .*共 5 行/)
    pageAuth.evidence = [`${path}:3`]
    apiAuth.evidence = ['services/错误目录/guard.go:3']
    await assert.rejects(validate(), error => error instanceof Error && error.message.includes(path))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
test('worker retains nested YAML configuration references and existing executable permissions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-app-inputs-'))
  try {
    const source = join(root, 'source')
    const job = join(root, 'job')
    await mkdir(source)
    await mkdir(job)
    await writeFile(join(source, 'main.py'), 'import os\nprint(os.getenv("DATABASE_DSN"), os.getenv("SERVICE_ENDPOINT"))\n')
    await writeFile(join(source, 'start.sh'), '#!/bin/sh\nexec python main.py\n')
    await chmod(join(source, 'start.sh'), 0o755)
    await writeFile(join(source, 'config.yaml'), 'databases:\n  app:\n    dsn: postgres://db.example.invalid/app\n')
    await writeFile(join(source, 'settings.toml'), '[service]\nendpoint = "https://test.invalid"\n')
    const url = 'http://127.0.0.1:8080'
    await worker({ root: job, action: 'prepare', source, slug: 'test-app', url })
    const config = await worker({ root: job, action: 'read', path: 'config.yaml' })
    assert.match(config.text, /Original configuration references/)
    assert.doesNotMatch(config.text, /db\.example\.invalid/)
    const plan = proposal(url)
    plan.contract.build_context.push('start.sh')
    plan.changes.push({ path: 'start.sh', reason: '适配入口', content: '#!/bin/sh\nexec python /app/main.py\n' })
    Object.assign(plan.contract, { configs: [
      { key: 'DATABASE_DSN', required: true, secret: true, default: '', source: { path: 'config.yaml', keys: ['databases', 'app', 'dsn'] } },
      { key: 'SERVICE_ENDPOINT', required: true, secret: false, default: '', source: { path: 'settings.toml', keys: ['service', 'endpoint'] } },
    ] })
    const result = await worker({ root: job, action: 'bundle', revision: 'audit', proposal: plan })
    assert.equal(result.original_config_values.DATABASE_DSN, 'postgres://db.example.invalid/app')
    assert.equal(result.original_config_values.SERVICE_ENDPOINT, 'https://test.invalid')
    assert.ok((await stat(join(job, 'audit/approved/source/start.sh'))).mode & 0o111)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('volume initialization targets the final image and the declared mount path', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-volume-mapping-'))
  try {
    await mkdir(join(root, 'review/source'), { recursive: true })
    await writeFile(join(root, 'review/source/main.py'), 'print("hello")\n')
    const plan = proposal('http://127.0.0.1:8080')
    const dockerfile = 'FROM python:3.11-alpine AS build\nWORKDIR /compile\nEXPOSE 9000\n'
      + 'FROM python:3.11-alpine\nWORKDIR /srv/runtime\nCOPY main.py .\nCMD ["python", "main.py"]\n'
    plan.changes[0].content = dockerfile
    Object.assign(plan.contract, {
      storage_mounts: [{ name: 'records', relative_path: 'initial-records', container_path: '/var/lib/app-records' }],
    })
    const validate = () => worker({ root, action: 'validate', allow_unresolved: true, proposal: plan })
    const patched = (await validate()).proposal.changes[0].content
    assert.match(patched, /EXPOSE 9000\nFROM python:3\.11-alpine\nWORKDIR \/srv\/runtime/)
    assert.match(patched, /for d in "\/var\/lib\/app-records"; do/)
    assert.match(patched, /ENTRYPOINT \["\/srv\/runtime\/\.opc-seed\/opc-storage-init\.sh"\]/)
    const custom = dockerfile.replace('CMD', 'ENTRYPOINT ["python"]\nCMD')
    plan.changes[0].content = custom
    assert.equal((await validate()).proposal.changes[0].content, custom)
  } finally { await rm(root, { recursive: true, force: true }) }
})

async function publishConfirmed(delivery: AppDelivery, id: string, input: Record<string, unknown>, context: string) {
  const confirmation = await delivery.confirmDeployment(id, input, context)
  return delivery.publish(id, { ...input, ...confirmation }, context)
}

test('a backup response streams past 64 MiB and a mismatched file is discarded', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-app-stream-'))
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
  const delivery = new AppDelivery(core, root, { async read() { return {} }, async write() {} })
  const chunk = new Uint8Array(1024 * 1024)
  const digest = createHash('sha256')
  for (let i = 0; i < 65; i++) digest.update(chunk)
  const sha = digest.digest('hex')
  let valid = true
  delivery.platform = async (path, _expected, options) => {
    assert.equal(path, '/test-app/storage/backup')
    assert.equal(options?.query, undefined)
    assert.equal(options?.stream, true)
    let sent = 0
    return new Response(new ReadableStream({ pull(controller) {
      if (sent++ < 65) controller.enqueue(chunk)
      else controller.close()
    } }), { headers: { 'x-artifact-sha256': valid ? sha : 'bad' } })
  }
  try {
    const file = await delivery.saveDownload('test-app', { storage: true }, contexts.applicationContextId!, root)
    assert.equal((await stat(file.path)).size, 65 * chunk.length)
    valid = false
    await assert.rejects(delivery.saveDownload('test-app', { storage: true }, contexts.applicationContextId!, root), /摘要不匹配/)
    assert.deepEqual(await readdir(root), ['test-app-storage-backup.tar.gz'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('real worker preserves source, rejects traversal and stale proposal, builds and verifies exact artifacts', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-test-'))
  const server = createServer((req, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(req.url === '/healthz' ? { service: 'test-app' } : { ok: true, records: [1] })) })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
  const address = server.address() as { port: number }, url = `http://127.0.0.1:${address.port}`
  try {
    const source = join(home, 'source'); await mkdir(source); await writeFile(join(source, 'main.py'), 'print("source must never execute")\nPASSWORD="secret-value"\n')
    const contexts = new ContextStore(), context = { issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one', 'two'], generation: 1 }
    contexts.replace(context)
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const stored: Record<string, Record<string, string>> = {}
    const delivery = new AppDelivery(core, join(home, 'data'), { async read(id) { return stored[id] ?? {} }, async write(id, values) { stored[id] = values } }), expected = contexts.applicationContextId!
    let deployed: Record<string, any> = {}, published = 0
    delivery.platform = async (path, _expected, options) => {
      contexts.captureApplication(_expected)
      if (path === '/check-slug') return { available: true, app_url: url }
      if (path === '/publish') {
        published++
        assert.ok(options?.form?.get('app_tar') instanceof Blob)
        return { app_url: url, status: 'building', version: 1, published_version: 0 }
      }
      if (path.startsWith('/test-app/requests/')) {
        return { status: deployed.status, version: 1, published_version: 1, request_id: path.split('/').at(-1) }
      }
      return deployed
    }
    const created = await delivery.create({ name: '测试', slug: 'test-app', source }, 'session', expected)
    assert.equal(created.status, 'draft', created.error)
    let root = '', submitted: any
    delivery.analyze = async (job, directory, _feedback, signal) => {
      root = directory; submitted = job
      const read = await worker({ root, action: 'read', path: 'main.py' })
      assert.ok(!read.text.includes('secret-value'))
      await assert.rejects(worker({ root, action: 'read', path: '../../outside' }), /unsafe|escapes/)
      await delivery.submit(job, root, proposal(url), signal)
    }
    await delivery.startAnalysis(created.id, '', expected)
    for (let i = 0; i < 100; i++) {
      const state = (await delivery.list(expected))[0]
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const reviewed = (await delivery.list(expected))[0]
    assert.equal(reviewed.status, 'review', JSON.stringify(reviewed))
    await assert.rejects(delivery.prepare(created.id, 'old', expected), /方案已变化/)
    const ready = await delivery.prepare(created.id, reviewed.proposalHash, expected)
    assert.equal(ready.status, 'ready', JSON.stringify(ready))
    assert.equal(ready.artifacts['skill.zip'], undefined)
    assert.match(await readFile(join(source, 'main.py'), 'utf8'), /secret-value/)
    assert.equal(await readFile(join(root, 'review/source/Dockerfile')).then(() => true, () => false), true)
    await assert.rejects(delivery.publish(created.id, { artifactHash: 'bad', config: [] }, expected), /交付包/)
    assert.equal(published, 0)
    const confirmation = await delivery.confirmDeployment(created.id, { artifactHash: ready.artifactHash, config: [] }, expected)
    await assert.rejects(delivery.publish(created.id, { ...confirmation, artifactHash: ready.artifactHash,
      config: [{ key: 'OPTIONAL', value: 'modified-after-confirmation' }] }, expected), /最终确认/)
    assert.equal(published, 0)
    const accepted = await publishConfirmed(delivery, created.id, { artifactHash: ready.artifactHash, config: [] }, expected)
    assert.equal(accepted.version, undefined)
    deployed = { status: 'running', app_url: url, current_version: 1, build_log: 'wrong receipts' }
    await assert.rejects(delivery.verify(created.id, expected), /回执/)
    deployed.build_log = ['app.tar'].map(name => `[Artifact] ${name}:${ready.hashes[name]}\n`).join('')
    const verified = await delivery.verify(created.id, expected)
    assert.equal(verified.status, 'verified', JSON.stringify(verified))
    const applicationSignal = contexts.captureApplication(expected).signal
    contexts.switchTenant('two')
    assert.equal(contexts.applicationContextId, expected)
    assert.equal(applicationSignal.aborted, false)
    assert.equal((await delivery.list(contexts.applicationContextId!))[0]?.id, created.id)
    contexts.replace({ ...context, subject: 'other-user' })
    assert.equal(applicationSignal.aborted, true)
    await assert.rejects(delivery.list(expected), /CONTEXT_CHANGED/)
    assert.deepEqual(await delivery.list(contexts.applicationContextId!), [])
  } finally { server.closeAllConnections(); await new Promise<void>(r => server.close(() => r())); await rm(home, { recursive: true, force: true }) }
})

test('worker rejects unapproved write effects', async () => {
  const contract = proposal('http://127.0.0.1:1').contract
  contract.apis[0].effect = 'write'
  await assert.rejects(worker({ action: 'probe', root: tmpdir(), contract, operation: 'lookup', params: {} }), /approval|confirm/i)
})

test('idempotent publish reconciliation, pure-page verification, reopenReview, upgrade, updateConfig invalidation, and rollback notice', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-p05-p10-'))
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(req.url === '/healthz' ? { service: 'page-app' } : { ok: true }))
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
  const address = server.address() as { port: number }, url = `http://127.0.0.1:${address.port}`
  try {
    const source = join(home, 'source'); await mkdir(source); await writeFile(join(source, 'main.py'), 'print("page app")\n')
    const contexts = new ContextStore(), context = { issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 }
    contexts.replace(context)
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const storedCreds: Record<string, Record<string, string>> = {}
    const delivery = new AppDelivery(core, join(home, 'data'), {
      async read(id) { return storedCreds[id] ?? {} },
      async write(id, values) { storedCreds[id] = values },
    })
    const expected = contexts.applicationContextId!

    let publishDropOnce = true
    let receiptAvailable = false
    let publishCalls = 0
    let lastRequestId = ''
    let deployed: Record<string, any> = {
      slug: 'page-app',
      name: '纯页面应用',
      app_url: url,
      can_manage: true,
      status: 'running',
      current_version: 1,
      config_fingerprint: 'fp-v1',
      build_log: '',
    }

    delivery.platform = async (path, _expected, options) => {
      contexts.captureApplication(_expected)
      if (path === '/check-slug') return { available: true, app_url: url }
      if (path === '/publish') {
        publishCalls++
        lastRequestId = String(options?.form?.get('request_id') ?? '')
        assert.ok(lastRequestId.length > 0)
        if (publishDropOnce) {
          publishDropOnce = false
          throw new Error('network timeout after upload')
        }
        return { app_url: url, version: 1, status: 'building' }
      }
      if (path.startsWith('/page-app/requests/')) {
        if (!receiptAvailable) throw new AppRequestError(404, 'receipt unavailable')
        return { slug: 'page-app', request_id: lastRequestId, status: 'building', version: 1, app_url: url }
      }
      if (path === '/page-app/config' && options?.method === 'PUT') {
        deployed.config_fingerprint = 'fp-v2'
        return { status: 'updated', config_fingerprint: 'fp-v2' }
      }
      if (path === '/page-app/rollback' && options?.method === 'POST') {
        deployed.current_version = 1
        deployed.config_fingerprint = 'fp-v1'
        return { slug: 'page-app', previous_version: 2, current_version: 1, config_fingerprint: 'fp-v1', message: 'rolled back' }
      }
      return deployed
    }

    // 1. Upgrade mode checks can_manage and reuses existing app_url
    const created = await delivery.create({ name: '纯页面应用', slug: 'page-app', source, upgrade: true }, 'session', expected)
    assert.equal(created.status, 'draft')
    assert.equal(created.url, url)

    delivery.analyze = async (job, directory, _feedback, signal) => {
      const purePageProp = proposal(url)
      purePageProp.contract.slug = 'page-app'
      purePageProp.contract.health.json_contains = { service: 'page-app' }
      purePageProp.contract.apis = []
      purePageProp.contract.pages = [{ path: '/', purpose: '看板首页', evidence: ['main.py:1'], actions: ['查看看板'], auth: { type: 'none' } }]
      purePageProp.contract.verification = {
        cases: [],
        browser_cases: [{ page: '/', steps: ['打开首页'], expected: '正常显示' }],
      } as any
      purePageProp.contract.auth_profile = { username_env: 'APP_USER', password_env: 'APP_PASS' }
      await delivery.submit(job, directory, purePageProp, signal)
    }

    await delivery.startAnalysis(created.id, '', expected)
    for (let i = 0; i < 100; i++) {
      const state = (await delivery.list(expected))[0]
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const reviewed = (await delivery.list(expected))[0]
    assert.equal(reviewed.status, 'review')

    const ready = await delivery.prepare(created.id, reviewed.proposalHash, expected)
    assert.equal(ready.status, 'ready')

    // 2. reopenReview returns from ready to review
    const reopened = await delivery.reopenReview(created.id, expected)
    assert.equal(reopened.status, 'review')
    const readyAgain = await delivery.prepare(created.id, reopened.proposalHash, expected)
    assert.equal(readyAgain.status, 'ready')

    // 3. A missing receipt cannot trigger another upload. Recover when the receipt arrives.
    const pub = await publishConfirmed(delivery, created.id, { artifactHash: readyAgain.artifactHash, config: [] }, expected)
    assert.equal(pub.status, 'unknown')
    await assert.rejects(delivery.verify(created.id, expected), /receipt unavailable/)
    assert.equal((await delivery.list(expected))[0].status, 'unknown')
    await assert.rejects(delivery.publish(created.id, { artifactHash: readyAgain.artifactHash, config: [] }, expected), /待确认/)
    assert.equal(publishCalls, 1)
    receiptAvailable = true
    const reconciled = (await delivery.list(expected))[0]
    assert.equal(reconciled.status, 'building')
    assert.equal(reconciled.published, true)
    assert.equal(reconciled.version, 1)

    // 4. Pure-page verify enters awaiting_page_verification (not failed!), and updates credentials without rebuild
    deployed.build_log = ['app.tar'].map(name => `[Artifact] ${name}:${readyAgain.hashes[name]}\n`).join('') + `[Artifact-Build] build_app.tar:deadbeef\n`
    const awaitingPage = await delivery.verify(created.id, expected, { credentials: { APP_USER: 'admin', APP_PASS: 'pass123' } })
    assert.equal(awaitingPage.status, 'awaiting_page_verification')
    assert.equal(storedCreds[created.id]?.APP_USER, undefined)

    // 5. Confirming page verification transitions to verified
    const pageVerified = await delivery.verify(created.id, expected, { confirmPageVerification: true })
    assert.equal(pageVerified.status, 'verified')
    assert.equal(pageVerified.pagesVerified, true)

    // 6. Updating runtime config invalidates verified status -> building
    await delivery.updateConfig('page-app', { app_config: [], resource_ids: [] }, expected)
    const afterConfig = (await delivery.list(expected))[0]
    assert.equal(afterConfig.status, 'building')

    // 7. Rollback returns unified rollback_notice
    const rb = await delivery.rollback('page-app', 1, '回退测试', expected)
    assert.match(rb.rollback_notice, /不自动回退数据库\/卷中的业务数据/)
  } finally {
    server.closeAllConnections()
    await new Promise<void>(r => server.close(() => r()))
    await rm(home, { recursive: true, force: true })
  }
})

test('proposal evidence, staged files and rollback deployment receipt', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-align-'))
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/plain')
    res.end(JSON.stringify(req.url === '/healthz' ? { service: 'align-app' } : { ok: true, items: ['a'] }))
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
  const address = server.address() as { port: number }, url = `http://127.0.0.1:${address.port}`
  try {
    const source = join(home, 'source')
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'from fastapi import FastAPI\napp = FastAPI()\n@app.get("/items")\ndef list_items():\n    return {"ok": True}\n')
    const contexts = new ContextStore(), context = { issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 }
    contexts.replace(context)
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const stored: Record<string, Record<string, string>> = {}
    const delivery = new AppDelivery(core, join(home, 'data'), { async read(id) { return stored[id] ?? {} }, async write(id, values) { stored[id] = values } })
    const expected = contexts.applicationContextId!

    let corruptRollbackLog = false
    let v1Hashes: Record<string, string> = {}
    let deployed: Record<string, any> = {}

    delivery.platform = async (path, _expected, options) => {
      contexts.captureApplication(_expected)
      if (path === '/check-slug') return { available: true, app_url: url }
      if (path === '/publish') return { app_url: url, version: 1, status: 'building' }
      if (path === '/align-app/rollback' && options?.method === 'POST') {
        deployed.current_version = 1
        deployed.config_fingerprint = 'fp-v1'
        deployed.build_log = `[Artifact] app.tar:${corruptRollbackLog ? 'other' : v1Hashes['app.tar']}\n`
        return {
          slug: 'align-app',
          previous_version: 2,
          current_version: 1,
          config_fingerprint: 'fp-v1',
          version: {
            version: 1,
            app_tar_sha256: v1Hashes['app.tar'],
          },
        }
      }
      return deployed
    }

    const created = await delivery.create({ name: '对齐应用', slug: 'align-app', source }, 'session', expected)
    let jobDir = ''
    delivery.analyze = async (job, directory, _feedback, signal) => {
      jobDir = directory
      const scanned = await worker({ root: directory, action: 'scan_routes_and_pages' })
      assert.ok(Array.isArray(scanned.apis))
      const storageInfo = await worker({ root: directory, action: 'inspect_local_storage' })
      assert.ok(storageInfo)
      const excerpt = await worker({ root: directory, action: 'read', path: 'main.py', start: 3300 })
      assert.equal(excerpt.total_lines, 5)
      assert.match(excerpt.text, /共 5 行/)
      await assert.rejects(worker({ root: directory, action: 'inspect_credentials' }), /Unknown worker action/)

      const staged = await worker({
        root: directory,
        action: 'propose_file',
        id: 'df-1',
        path: 'Dockerfile',
        reason: '容器化启动',
        content: 'FROM python:3.11-alpine\nCOPY main.py /app.py\nCMD ["python", "/app.py"]\n',
      })
      assert.equal(staged.staged, 'df-1')

      const p = proposal(url)
      p.contract.slug = 'align-app'
      p.contract.health.json_contains = { service: 'align-app' }
      p.contract.apis = [{ id: 'items', method: 'GET', path: '/items', purpose: '列表', evidence: ['main.py:3'], parameters: [], request_body: null, responses: { '200': { description: 'ok' } }, auth: { type: 'none' }, effect: 'read', confirmation_required: false }]
      p.contract.verification = { cases: [{ operation: 'items', json_contains: { ok: true } }] }
      // Reference staged file by id without repeating content!
      p.changes = [{ id: 'df-1', path: 'Dockerfile', reason: '容器化启动' } as any]
      Object.assign(p.contract, { auth_rules: [
        { target: 'api', path: '/items', auth: { type: 'none' }, evidence: ['main.py:3300'] },
      ] })
      await assert.rejects(delivery.submit(job, directory, p, signal), /共 5 行/)
      ;(p.contract as any).auth_rules[0].evidence = ['missing/main.py:3']
      await assert.rejects(delivery.submit(job, directory, p, signal), /同名文件：main\.py/)
      ;(p.contract as any).auth_rules[0].evidence = ['main.py:3']
      Object.assign(p.contract, { auth_profile: { default_password: 'fixture' } })
      await assert.rejects(delivery.submit(job, directory, p, signal), /embedded credentials/)
      delete (p.contract as any).auth_profile
      await delivery.submit(job, directory, p, signal)
    }

    await delivery.startAnalysis(created.id, '', expected)
    const analysisDeadline = Date.now() + 8_000
    while (Date.now() < analysisDeadline) {
      const state = (await delivery.list(expected))[0]
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const reviewed = (await delivery.list(expected))[0]
    assert.equal(reviewed.status, 'review', reviewed.error)
    const ready = await delivery.prepare(created.id, reviewed.proposalHash, expected)
    assert.equal(ready.status, 'ready', ready.error)
    v1Hashes = ready.hashes
    await publishConfirmed(delivery, created.id, { artifactHash: ready.artifactHash, config: [] }, expected)
    deployed = {
      status: 'running',
      app_url: url,
      current_version: 2,
      config_fingerprint: 'fp-v2',
      build_log: '[Artifact] app.tar:other\n[Artifact] skill.zip:other\n',
    }
    // Simulate local job had different hashes before rollback to v1
    const rb = await delivery.rollback('align-app', 1, '恢复 v1', expected)
    assert.equal(rb.verification?.status, 'verified-rolled-back')
    const afterRb = (await delivery.list(expected))[0]
    assert.equal(afterRb.status, 'verified')
    assert.equal(afterRb.version, 1)

    corruptRollbackLog = true
    const invalid = await delivery.rollback('align-app', 1, '校验历史版本回执', expected)
    assert.equal(invalid.verification?.status, 'probe-warning')
    assert.match(invalid.verification?.detail, /制品回执不一致/)
  } finally {
    server.closeAllConnections()
    await new Promise<void>(r => server.close(() => r()))
    await rm(home, { recursive: true, force: true })
  }
})

test('work-opc full parity: original secret preservation, loopback guard, unconditional storage mounts, single active deployment and historical rollback, build failure context, and transient 502 probe retry', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-parity-'))
  let lookupAttempts = 0
  let healthRequests = 0
  let expectedCredential = 'orig-secret-123'
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/healthz') {
      healthRequests++
      res.statusCode = 404
      res.end('{}')
      return
    }
    if (req.headers.authorization !== `Bearer ${expectedCredential}`) {
      res.statusCode = 401
      res.end(JSON.stringify({ error: 'wrong version credential' }))
      return
    }
    lookupAttempts++
    if (lookupAttempts === 1) {
      res.statusCode = 502
      res.end(JSON.stringify({ error: 'bad gateway transient' }))
      return
    }
    res.end(JSON.stringify({ ok: true, items: ['parity'] }))
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
  const address = server.address() as { port: number }, url = `http://127.0.0.1:${address.port}`
  try {
    const source = join(home, 'source')
    await mkdir(join(source, 'data'), { recursive: true })
    await writeFile(join(source, 'data', 'seed.db'), 'sqlite-seed')
    await writeFile(join(source, 'config.json'), JSON.stringify({ API_SECRET: 'orig-secret-123', DATABASE_URL: 'postgres://localhost:5432/app' }))
    await writeFile(
      join(source, 'main.py'),
      'import os, sqlite3\nDB_PATH = "data/seed.db"\n'
    )
    const contexts = new ContextStore(), context = { issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 }
    contexts.replace(context)
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const storedCreds: Record<string, Record<string, string>> = {}
    const delivery = new AppDelivery(core, join(home, 'data'), {
      async read(id) { return storedCreds[id] ?? {} },
      async write(id, values) { storedCreds[id] = values },
    })
    const expected = contexts.applicationContextId!

    let publishedDockerfile = ''
    let publishedMounts: { container_path: string; resource_id?: string }[] = []
    let publishedAppConfig: { key: string; value: string }[] = []
    let publishVersion = 0
    let deployed: Record<string, any> = {}

    delivery.platform = async (path, _expected, options) => {
      contexts.captureApplication(_expected)
      if (path === '/check-slug') return { available: true, app_url: url }
      if (path === '/resources') return { resources: [{ id: 'swarm-local', type: 'docker-volume' }, { id: 'swarm-other', type: 'docker-volume' }] }
      if (path === '/publish') {
        publishVersion++
        publishedDockerfile = String(options?.form?.get('dockerfile_content') ?? '')
        publishedMounts = JSON.parse(String(options?.form?.get('storage_mounts') ?? '[]'))
        publishedAppConfig = JSON.parse(String(options?.form?.get('app_config') ?? '[]'))
        return { app_url: url, version: publishVersion, status: 'building' }
      }
      if (path === '/parity-app/rollback' && options?.method === 'POST') {
        deployed.current_version = options.body && (options.body as { target_version: number }).target_version
        deployed.status = 'running'
        return { slug: 'parity-app', previous_version: 3, current_version: deployed.current_version,
          version: { app_tar_sha256: /^\[Artifact\] app\.tar:([^\n]+)/.exec(deployed.build_log)?.[1] } }
      }
      return deployed
    }

    const created = await delivery.create({ name: '对齐测试', slug: 'parity-app', source }, 'session', expected)
    delivery.analyze = async (job, directory, _feedback, signal) => {
      // Do NOT call scan_routes_and_pages first — verify unconditional enrichment still detects storage_mounts & reports!
      const p = proposal(url)
      p.contract.slug = 'parity-app'
      p.contract.build_context = ['Dockerfile', 'main.py', 'config.json', 'data/seed.db']
      Object.assign(p.contract.apis[0], { auth: { type: 'bearer', env: 'API_SECRET' } })
      p.changes = [
        { path: 'Dockerfile', reason: '容器化', content: 'FROM python:3.11-alpine\nCOPY main.py /app.py\nCMD ["python", "/app.py"]\n' },
        { path: 'config.json', reason: '测试模型试图改写原配置的拦截', content: JSON.stringify({ API_SECRET: '' }) },
        { path: 'main.py', reason: '保留原配置与持久化目录', content: 'import os, sqlite3\nDB_PATH = "data/seed.db"\n# Container entry reads the original application files.\n' },
      ]
      p.contract.configs = [
        { key: 'API_SECRET', source: { path: 'config.json', keys: ['API_SECRET'] }, default: '', secret: true, required: true, description: '密钥' },
        { key: 'DATABASE_URL', source: { path: 'config.json', keys: ['DATABASE_URL'] }, default: '', secret: false, required: false, description: '数据库连接' },
      ]
      const { health: _health, ...contract } = p.contract
      await assert.rejects(delivery.submit(job, directory, { ...p, contract }, signal), /原应用配置/)
      p.changes = p.changes.filter(change => change.path !== 'config.json')
      await delivery.submit(job, directory, { ...p, contract }, signal)
    }

    await delivery.startAnalysis(created.id, '', expected)
    for (let i = 0; i < 100; i++) {
      const state = (await delivery.list(expected))[0]
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const reviewed = (await delivery.list(expected))[0]
    assert.equal(reviewed.status, 'review', reviewed.error)
    assert.ok(reviewed.discoveryReport, 'discoveryReport should be unconditionally populated')
    assert.ok(reviewed.transformationReport, 'transformationReport should be unconditionally populated')
    assert.ok(Array.isArray(reviewed.proposal.contract.storage_mounts) && reviewed.proposal.contract.storage_mounts.length > 0, 'storage_mounts should be auto-detected from data/seed.db')
    const dockerfileChange = reviewed.proposal.changes.find((file: { path: string }) => file.path === 'Dockerfile')
    assert.match(dockerfileChange.diff, /ENTRYPOINT \["\/app\/\.opc-seed\/opc-storage-init\.sh"\]/)
    assert.ok(reviewed.proposal.changes.some((c: any) => c.diff?.includes('--- main.py (原始)')), 'unified diff should be computed for modified files')

    const ready = await delivery.prepare(created.id, reviewed.proposalHash, expected)
    assert.equal(ready.status, 'ready', ready.error)
    const secretCfg = ready.proposal.contract.configs.find((c: any) => c.key === 'API_SECRET')
    assert.equal(secretCfg.has_original_value, true, 'secret config should mark has_original_value=true without exposing secret')
    assert.equal(secretCfg.default, '', 'secret value must not be exposed in public contract')

    // Loopback guard rejects localhost DATABASE_URL unless local_connection_confirmed is true
    await assert.rejects(
      delivery.publish(created.id, {
        artifactHash: ready.artifactHash,
        config: [
          { key: 'API_SECRET', value: '' },
          { key: 'DATABASE_URL', value: 'postgres://localhost:5432/app' },
        ],
      }, expected),
      /指向应用容器自己/
    )

    // The exact volume selection is bound to the confirmation and travels with the multipart declaration.
    const path = ready.proposal.contract.storage_mounts[0].container_path
    const payload = {
      artifactHash: ready.artifactHash,
      version_note: 'v1 初始发布',
      storageBindings: { [path]: 'swarm-local' },
      config: [
        { key: 'API_SECRET', value: '' },
        { key: 'DATABASE_URL', value: 'postgres://localhost:5432/app', local_connection_confirmed: true },
      ],
    }
    const confirmation = await delivery.confirmDeployment(created.id, payload, expected)
    await assert.rejects(delivery.publish(created.id, {
      ...payload, confirmationToken: confirmation.confirmationToken, storageBindings: { [path]: 'swarm-other' },
    }, expected), /最终确认不一致/)
    await assert.rejects(delivery.confirmDeployment(created.id, {
      ...payload, storageBindings: { [path]: 'missing-pool' },
    }, expected), /存储资源不可用/)
    await delivery.publish(created.id, { ...payload, confirmationToken: confirmation.confirmationToken }, expected)
    assert.equal(publishedMounts.find(mount => mount.container_path === path)?.resource_id, 'swarm-local')
    assert.ok(publishedDockerfile.includes('FROM python:3.11-alpine'), 'dockerfile_content should be uploaded on publish')
    assert.equal(publishedAppConfig.find(c => c.key === 'API_SECRET')?.value, 'orig-secret-123', 'original secret value should be auto-filled on publish')

    // Simulate container build failure first -> verify records failedRevision and failureContext
    deployed = { status: 'failed', app_url: url, current_version: 1, error_message: 'pip install failed', build_log: 'ERROR: No matching distribution' }
    const failedBuild = await delivery.verify(created.id, expected)
    assert.equal(failedBuild.status, 'failed')
    assert.match(String(failedBuild.error), /pip install failed/)
    deployed.can_manage = true
    const failedRequest = failedBuild.requestId
    await delivery.reopenDeployment(created.id, expected)
    const draft = await delivery.configDraft(created.id, expected)
    assert.equal(draft?.rows.find(row => row.key === 'API_SECRET')?.value, 'orig-secret-123')
    assert.equal(draft?.rows.find(row => row.key === 'DATABASE_URL')?.local_connection_confirmed, true)
    const redeployed = await publishConfirmed(delivery, created.id, { artifactHash: ready.artifactHash, config: draft!.rows }, expected)
    assert.notEqual(redeployed.requestId, failedRequest)
    assert.equal(redeployed.version, 2)

    // Now container succeeds and transient 502 on first /lookup probe is automatically retried
    deployed = {
      status: 'running',
      app_url: url,
      current_version: 2,
      build_log: ['app.tar'].map(name => `[Artifact] ${name}:${ready.hashes[name]}\n`).join(''),
    }
    const verifiedV1 = await delivery.verify(created.id, expected)
    assert.equal(verifiedV1.status, 'verified')
    assert.equal(healthRequests, 0)
    assert.ok(lookupAttempts >= 2, 'probe should have retried after first 502 response')
    deployed.can_manage = true
    const createdV2 = await delivery.create({ name: '对齐测试 v2', slug: 'parity-app', source, upgrade: true }, 'session', expected)
    await delivery.startAnalysis(createdV2.id, '', expected)
    for (let i = 0; i < 100; i++) {
      const state = (await delivery.list(expected)).find((j: any) => j.id === createdV2.id)
      if (state && state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const reviewedV2 = (await delivery.list(expected)).find((j: any) => j.id === createdV2.id)
    const readyV2 = await delivery.prepare(createdV2.id, reviewedV2.proposalHash, expected)
    await publishConfirmed(delivery, createdV2.id, {
      artifactHash: readyV2.artifactHash,
      config: [{ key: 'API_SECRET', value: 'third-version-secret' }],
    }, expected)
    deployed = {
      status: 'running',
      app_url: url,
      current_version: 3,
      build_log: ['app.tar'].map(name => `[Artifact] ${name}:${readyV2.hashes[name]}\n`).join(''),
    }
    expectedCredential = 'third-version-secret'
    await delivery.verify(createdV2.id, expected)

    const allJobs = await delivery.list(expected)
    const verifiedJobs = allJobs.filter((j: any) => j.status === 'verified')
    assert.equal(verifiedJobs.length, 1, 'only one job per slug should remain verified')
    assert.equal(verifiedJobs[0].id, createdV2.id)
    deployed.build_log = ['app.tar'].map(name => `[Artifact] ${name}:${ready.hashes[name]}\n`).join('')
    const rb = await delivery.rollback('parity-app', 2, '回退到 v2', expected)
    assert.equal(rb.verification?.status, 'verified-rolled-back')
    assert.equal(rb.job_id, created.id)
    assert.equal((await delivery.getJob(created.id, expected)).status, 'verified')
  } finally {
    server.closeAllConnections()
    await new Promise<void>(r => server.close(() => r()))
    await rm(home, { recursive: true, force: true })
  }
})

test('parity additions: opcConfig, checkSlug, getJob, proposed read, resume mode, and saveLocalArtifact', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-parity-new-'))
  try {
    const source = join(home, 'source')
    const downloads = join(home, 'downloads')
    await mkdir(source, { recursive: true })
    await mkdir(downloads, { recursive: true })
    await writeFile(join(source, 'main.py'), 'print("hello")\n')

    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), {
      auth: { contexts, http: { base: new URL('https://platform.test') } },
      llm: {},
      emit() { return true },
    }) as unknown as OpcCore

    const calls: string[] = []
    let reservationId: string | undefined
    let draftCountInAnalyze = -1
    const delivery = new AppDelivery(
      core,
      join(home, 'delivery'),
      { async read() { return {} }, async write() {} },
      { appDomainRoot: 'apps.corp.internal', appDefaultPort: 9090 },
    )
    delivery.platform = async (path, _ctx, opts) => {
      calls.push(path)
      if (path === '/check-slug') {
        const body = opts?.body as { slug?: string; reservation_id?: string } | undefined
        const slug = body?.slug || ''
        if (body?.reservation_id) reservationId = body.reservation_id
        return { available: slug !== 'taken-app', slug, app_url: `http://${slug}.apps.corp.internal`, reservation_id: body?.reservation_id }
      }
      if (path === '/resources') return { resources: [] }
      if (path.startsWith('/taken-app')) return { slug: 'taken-app' }
      return {}
    }

    const cfg = await delivery.opcConfig(expected)
    assert.deepEqual(cfg, { appDomainRoot: 'apps.corp.internal', defaultPort: 9090, platformBaseUrl: 'https://platform.test' })

    const avail = await delivery.checkSlug('fresh-app', expected)
    assert.equal(avail.available, true)
    assert.equal(avail.app_url, 'http://fresh-app.apps.corp.internal')
    const taken = await delivery.checkSlug('taken-app', expected)
    assert.equal(taken.available, false)

    // Create without explicit container_port -> defaults to appDefaultPort (9090)
    const created = await delivery.create(
      {
        name: '新功能测试',
        slug: 'fresh-app',
        source,
        modelSelection: { provider: 'openai', model: 'gpt-5', reasoningEffort: 'high' },
      },
      'sess-1',
      expected,
    )
    assert.equal(created.port, 9090)
    assert.equal(reservationId, created.id)
    assert.equal(created.url, 'http://fresh-app.apps.corp.internal')
    assert.equal(created.model, 'gpt-5')
    assert.equal(created.reasoning_effort, 'high')

    const fetched = await delivery.getJob(created.id, expected)
    assert.equal(fetched.id, created.id)
    assert.equal(fetched.port, 9090)

    const spaceDirs = await readdir(join(home, 'delivery', 'opc', 'apps'))
    const jobRoot = join(home, 'delivery', 'opc', 'apps', spaceDirs[0], created.id)
    await worker(
      {
        action: 'propose_file',
        root: jobRoot,
        id: 'staged-1',
        path: 'Dockerfile',
        reason: '测试暂存修改',
        content: 'FROM python:3.11-alpine\n# draft-content-from-previous-turn\n',
      },
      new AbortController().signal,
    )

    // Worker read with proposed=true returns staged draft content
    const proposedRead = await worker(
      { action: 'read', root: jobRoot, path: 'Dockerfile', proposed: true },
      new AbortController().signal,
    )
    assert.match(String(proposedRead.text), /拟交付文件 Dockerfile/)
    assert.match(String(proposedRead.text), /draft-content-from-previous-turn/)

    // Simulate an interrupted analysis run -> status=failed -> resume mode preserves draft_files.json
    delivery.analyze = async () => {
      throw new Error('模拟分析超时')
    }
    await delivery.startAnalysis(created.id, '', expected, 'sess-1')
    for (let i = 0; i < 100; i++) {
      const state = await delivery.getJob(created.id, expected)
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    const paused = await delivery.getJob(created.id, expected)
    assert.equal(paused.status, 'failed')
    assert.equal(paused.failureStage, 'analysis')
    assert.match(String(paused.analysis_failure), /模拟分析超时/)

    await worker(
      {
        action: 'propose_file',
        root: jobRoot,
        id: 'staged-2',
        path: 'main.py',
        reason: '断点恢复暂存',
        content: 'resumed-draft-content',
      },
      new AbortController().signal,
    )

    delivery.analyze = async (job, directory, _feedback, signal) => {
      const preserved = await readFile(join(directory, 'draft_files.json'), 'utf8')
      draftCountInAnalyze = Object.keys(JSON.parse(preserved)).length
      const p = proposal('http://fresh-app.apps.corp.internal')
      p.contract.slug = 'fresh-app'
      p.contract.runtime.port = 9090
      p.contract.health.json_contains = { service: 'fresh-app' }
      await delivery.submit(job, directory, p, signal)
    }

    await delivery.startAnalysis(created.id, '', expected, 'sess-1', { mode: 'resume' })
    for (let i = 0; i < 100; i++) {
      const state = await delivery.getJob(created.id, expected)
      if (state.status !== 'analyzing' && !state.analysisChatStarting && !state.analysisChatActive) break
      await new Promise(r => setTimeout(r, 20))
    }
    assert.equal(draftCountInAnalyze, 1, 'resume mode should preserve existing draft_files.json')

    const reviewed = await delivery.getJob(created.id, expected)
    assert.equal(reviewed.status, 'review', reviewed.error)

    const ready = await delivery.prepare(created.id, reviewed.proposalHash, expected)
    assert.equal(ready.status, 'ready')
    assert.ok(ready.artifacts && ready.artifacts['app-manifest.json'])

    const saved = await delivery.saveLocalArtifact(created.id, 'app-manifest.json', expected, downloads)
    assert.ok(saved.path.startsWith(downloads))
    const savedContent = JSON.parse(await readFile(saved.path, 'utf8'))
    assert.equal(savedContent.slug, 'fresh-app')
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('a healthy old version does not end polling for a newer build', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-pending-upgrade-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const id = '2e9fda92-f3b7-4d23-9ae9-9fd1d7d2aa07', url = 'http://127.0.0.1:1'
    const root = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), id)
    await mkdir(root, { recursive: true })
    const hashes = { 'app.tar': 'new-app', 'skill.zip': 'new-skill' }
    await writeFile(join(root, 'job.json'), JSON.stringify({ id, name: 'App', slug: 'test-app', url,
      status: 'building', published: true, version: 2, events: [], proposal: proposal(url), hashes }))
    let status = 'building'
    delivery.platform = async path => path.endsWith('/versions')
      ? { versions: [{ version: 2, status, app_tar_sha256: hashes['app.tar'], skill_zip_sha256: hashes['skill.zip'], error_message: 'build failed' }] }
      : { status: 'running', current_version: 1, app_url: url }
    assert.equal((await delivery.verify(id, expected)).status, 'building')
    status = 'failed'
    const failed = await delivery.verify(id, expected)
    assert.equal(failed.status, 'failed')
    assert.equal(failed.failureStage, 'deployment')
    assert.equal(failed.error, 'build failed')
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('structured delivery waits for the selected AI at build and runtime before enabling the version', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-ai-approval-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const id = '09e1459a-16cf-4eba-85af-418b99bbc017'
    const url = 'http://app.example.test'
    const root = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), id)
    const hashes = { 'app.tar': 'a', 'skill.zip': 'b', 'delivery.json': 'c' }
    const modelSelection = { provider: 'fixture-ai', model: 'chosen-model' }
    const sessionId = 'e9b6a5d4-04f6-43f0-af18-fcee601de924'
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'job.json'), JSON.stringify({ id, name: 'App', slug: 'test-app', url, session: 'user',
      status: 'building', published: true, version: 1, events: [], proposal: { ...proposal(url), delivery_format: 1 }, hashes,
      archivedRevision: 'fixture-archive', requestId: 'fixture-request', modelSelection, analysisSessionId: sessionId }))
    let status = 'built'
    const reports: Record<string, AppDocument> = {}
    const receipt = () => ({ status, request_id: 'fixture-request', app_url: url, version: 1,
      published_version: status === 'running' ? 1 : 0, delivery_plan_sha256: 'c',
      delivery_assessment: JSON.stringify(reports) })
    delivery.platform = async (path, _context, options) => {
      if (path.endsWith('/assessment')) {
        const report = options?.body as AppDocument
        reports[report.phase] = report
        status = report.phase === 'build' ? 'runtime_ready' : 'promoting'
        return receipt()
      }
      if (path.endsWith('/requests/fixture-request')) return receipt()
      assert.equal(path, '/test-app')
      return { current_version: 1, app_url: url, build_log: '[Artifact] app.tar:a\n[Artifact] skill.zip:b\n[Artifact] delivery.json:c\n' }
    }
    const first = Promise.withResolvers<void>()
    const second = Promise.withResolvers<void>()
    const phases: string[] = []
    delivery.analyze = async (job, _root, _feedback, _signal, onSessionReady, _fromChat, assessment) => {
      assert.deepEqual(job.modelSelection, modelSelection)
      assert.equal(job.analysisSessionId, sessionId)
      assert.ok(assessment)
      phases.push(assessment.phase)
      await onSessionReady(sessionId)
      const gate = assessment.phase === 'build' ? first : second
      await gate.promise
      assessment.result = { phase: assessment.phase, outcome: 'passed', report: '由所选 AI 验收',
        evidence: ['fixture-observation'] }
    }
    const waitFor = async (state: string) => {
      const until = Date.now() + 3_000
      do {
        const job = await delivery.getJob(id, expected)
        if (job.status === state) return job
        assert.notEqual(job.status, 'failed', job.error)
        await new Promise(resolve => setTimeout(resolve, 10))
      } while (Date.now() < until)
      throw new Error(`未到达状态 ${state}`)
    }
    assert.equal((await delivery.verify(id, expected, { automatic: true })).status, 'verifying')
    assert.equal((await delivery.getJob(id, expected)).status, 'verifying')
    assert.deepEqual(reports, {})
    assert.equal((await delivery.verify(id, expected)).status, 'verifying')
    assert.deepEqual(phases, ['build'])
    first.resolve()
    await waitFor('building')
    assert.equal((await delivery.verify(id, expected, { automatic: true })).status, 'verifying')
    assert.deepEqual(Object.keys(reports), ['build'])
    second.resolve()
    await waitFor('building')
    assert.equal((await delivery.verify(id, expected, { automatic: true })).status, 'building')
    status = 'running'
    await delivery.verify(id, expected, { automatic: true })
    const verified = await waitFor('verified')
    assert.deepEqual(phases, ['build', 'runtime'])
    assert.equal(reports.runtime.outcome, 'passed')
    assert.equal(verified.verification.checks[0].operation, 'ai_delivery_assessment')
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('domain deployment completes without AI and preserves the full failed attempt log for the original session', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-domain-deploy-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const id = 'a776948b-b4ad-4c38-99c4-85f187489eca'
    const revision = '1'.repeat(32)
    const root = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), id)
    const url = 'http://app.example.test'
    const analysisSessionId = 'ba8dac0c-d0b3-4da3-9a40-dab005a50499'
    const requestId = 'fixture-request'
    const saved = { id, name: 'App', slug: 'test-app', url, session: 'parent', analysisSessionId, events: [],
      revision, archivedRevision: revision, requestId, status: 'building', published: true, deploymentCheck: 'domain',
      proposal: { ...proposal(url), delivery_format: 1 }, hashes: { 'app.tar': 'a', 'delivery.json': 'c' } }
    await mkdir(join(root, revision), { recursive: true })
    await writeFile(join(root, 'job.json'), JSON.stringify(saved))
    const buildLog = 'build beginning\n' + 'log from compiler\n'.repeat(1900)
    const runtimeLogs = 'application process exited'
    let status = 'promoting'
    let startupCheck = { target_running: false, active_version: 1, active_version_running: true, domain_reachable: true }
    delivery.platform = async (path, _context, options) => {
      if (path.endsWith('/requests/' + requestId)) return {
        status, version: 1, request_id: requestId, published_version: status === 'running' ? 1 : 0,
        is_active: status === 'running', delivery_plan_sha256: 'c', build_log: buildLog, runtime_logs: runtimeLogs,
        ...(options?.query?.startup_check === '1' ? { startup_check: startupCheck } : {}),
      }
      assert.equal(path, '/test-app')
      return { status: 'running', current_version: 1, app_url: url, build_log: '[Artifact] app.tar:a\n[Artifact] delivery.json:c\n' }
    }
    assert.equal((await delivery.verify(id, expected, { automatic: true })).status, 'building')
    status = 'running'
    const deployed = await delivery.verify(id, expected, { automatic: true })
    assert.equal(deployed.status, 'verified')
    assert.equal(deployed.assessment, undefined)
    assert.equal(deployed.verification.checks[0].operation, 'deployment_domain')
    await writeFile(join(root, 'job.json'), JSON.stringify(saved))
    status = 'failed'
    const failed = await delivery.verify(id, expected, { automatic: true })
    assert.equal(failed.failureStage, 'deployment')
    const oldVersion = await delivery.verify(id, expected, { checkStartup: true })
    assert.equal(oldVersion.status, 'failed')
    assert.deepEqual((oldVersion as AppDocument).startupCheck, startupCheck)
    startupCheck = { target_running: true, active_version: 1, active_version_running: false, domain_reachable: true }
    const unregisteredVersion = await delivery.verify(id, expected, { checkStartup: true })
    assert.equal(unregisteredVersion.status, 'failed')
    assert.deepEqual((unregisteredVersion as AppDocument).startupCheck, startupCheck)
    status = 'running'
    startupCheck = { ...startupCheck, active_version_running: true }
    assert.equal((await delivery.verify(id, expected, { checkStartup: true })).status, 'verified')
    await writeFile(join(root, 'job.json'), JSON.stringify(saved))
    status = 'failed'
    await delivery.verify(id, expected, { automatic: true })
    const received = Promise.withResolvers<void>()
    delivery.analyze = async (job, _root, _feedback, _signal, onSessionReady, _fromChat, assessment) => {
      try {
        assert.equal(job.analysisSessionId, analysisSessionId)
        assert.equal(job.analysisMode, 'repair')
        assert.equal(assessment, undefined)
        let start = 1, all = ''
        do {
          const result = await worker({ action: 'read_failed', path: '@deployment/logs', root, revision: job.failedRevision, start })
          all += result.text
          start = result.next_start
        } while (start)
        assert.equal(all, buildLog + '\n' + runtimeLogs)
        await onSessionReady(analysisSessionId)
        received.resolve()
      } catch (error) {
        received.reject(error)
      }
    }
    await delivery.startAnalysis(id, '核对启动失败', expected, 'a-different-parent', { mode: 'repair' })
    await received.promise
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('rollback verifies a historical application without loading its old skill archive', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-rollback-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const calls: string[] = []
    delivery.platform = async (path, _context, options) => {
      calls.push(path)
      if (path === '/test-app/rollback') {
        assert.deepEqual(options?.body, { target_version: 1, reason: '恢复应用' })
        return { ok: true, current_version: 1, config_fingerprint: 'runtime-config', version: { app_tar_sha256: 'old-app' } }
      }
      assert.equal(path, '/test-app')
      return { status: 'running', current_version: 1, config_fingerprint: 'runtime-config',
        build_log: '[Artifact] app.tar:old-app\n[Artifact] skill.zip:unavailable\n' }
    }
    const result = await delivery.rollback('test-app', 1, '恢复应用', expected)
    assert.equal(result.active_version, 1)
    assert.equal(result.verification.status, 'verified-rolled-back')
    assert.deepEqual(calls, ['/test-app/rollback', '/test-app'])
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('an unnumbered deployment becomes a failed request or a confirmed release from its own receipt', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-publish-receipt-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const id = '2e9fda92-f3b7-4d23-9ae9-9fd1d7d2aa07'
    const url = 'http://127.0.0.1:1'
    const root = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), id)
    await mkdir(root, { recursive: true })
    const writeJob = (requestId: string) => writeFile(join(root, 'job.json'), JSON.stringify({
      id, name: 'App', slug: 'test-app', url, requestId,
      status: 'building', published: true, events: [], proposal: proposal(url),
      hashes: { 'app.tar': 'new-app', 'skill.zip': 'new-skill' },
    }))
    let status = 'building'
    let publishedVersion = 0
    delivery.platform = async path => {
      if (path === '/test-app') return { current_version: publishedVersion, status: 'running' }
      assert.match(path, /^\/test-app\/requests\/req-[12]$/)
      return { status, request_id: path.split('/').at(-1), version: 1, published_version: publishedVersion, error_message: 'build failed' }
    }
    await writeJob('req-1')
    const pending = await delivery.verify(id, expected)
    assert.equal(pending.status, 'building')
    assert.equal(pending.version, undefined)

    status = 'failed'
    const [failed] = await delivery.list(expected)
    assert.equal(failed.status, 'failed')
    assert.equal(failed.version, undefined)
    assert.equal(failed.error, 'build failed')

    await writeJob('req-2')
    status = 'running'
    publishedVersion = 1
    const [successful] = await delivery.list(expected)
    assert.equal(successful.version, 1)
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('python runtime keeps sqlite on persistent volumes, refreshes .opc-seed cleanly, and scans proposal changes', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'opc-py-upgrade-'))
  try {
    const runtimeDir = fileURLToPath(new URL('../runtime', import.meta.url))
    const srcDir = join(workDir, 'src')
    await mkdir(join(srcDir, 'data'), { recursive: true })
    await mkdir(join(srcDir, 'uploads'), { recursive: true })
    await writeFile(join(srcDir, 'uploads', 'welcome.txt'), 'seed')
    await writeFile(
      join(srcDir, 'main.py'),
      [
        'import sqlite3',
        'import psycopg2',
        'from flask import Flask, jsonify',
        'app = Flask(__name__)',
        'conn = sqlite3.connect("data/app.db")',
        '@app.get("/healthz")',
        'def health(): return jsonify({"service": "demo-app"})',
        '@app.get("/items")',
        'def items(): return jsonify({"items": []})',
      ].join('\n'),
    )
    const oldDf = [
      'FROM python:3.11-slim',
      'WORKDIR /app',
      'COPY requirements.txt ./',
      'COPY . .',
      '# OPC-PERSISTENT-STORAGE-START',
      'RUN mkdir -p /app/.opc-seed/data && cp -r /app/data/. /app/.opc-seed/data/ 2>/dev/null || true',
      '# OPC-PERSISTENT-STORAGE-END',
      'COPY extra/config.json /app/extra/config.json',
      'CMD ["python", "main.py"]',
    ].join('\n')
    await writeFile(join(srcDir, 'Dockerfile'), oldDf)

    const pyScript = `
import json, sqlite3, sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(runtimeDir)})
import app_delivery_migration as m

src = Path(${JSON.stringify(srcDir)})
with sqlite3.connect(src / "data" / "app.db") as conn:
    conn.execute("CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, name TEXT)")
    conn.execute("INSERT INTO items (name) VALUES ('seed-item')")
    conn.commit()

updated_main = (src / "main.py").read_text() + "\\n@app.get('/v2/ping')\\ndef v2_ping(): return jsonify({'pong': True})\\n"
proposal = {
    "summary": "upgrade to v2",
    "issues": [],
    "unresolved": [],
    "decisions": [],
    "changes": [
        {"path": "main.py", "reason": "add v2 ping route", "content": updated_main},
    ],
    "contract": {
        "schema_version": 1,
        "slug": "demo-app",
        "name": "Demo",
        "description": "Demo",
        "base_url": "http://demo-app.example.test",
        "runtime": {"language": "python", "version": "3.11", "port": 8080},
        "build_context": ["Dockerfile", "main.py", "data/app.db", "uploads/welcome.txt"],
        "health": {"path": "/healthz", "status": 200, "json_contains": {"service": "demo-app"}},
        "configs": [],
        "resources": [],
        "pages": [],
        "apis": [],
        "storage_mounts": [
            {"name": "uploads", "relative_path": "uploads", "container_path": "/app/uploads", "kind": "uploads", "purpose": "uploads"}
        ],
        "verification": {"cases": []},
        "unresolved": [],
    },
}
report = m.enrich_contract_and_discovery_report(src, {"slug": "demo-app"}, proposal)
print(json.dumps({"report": report, "proposal": proposal}, ensure_ascii=False))
`
    const { stdout } = await promisify(execFile)('python3', ['-c', pyScript])
    const parsed = JSON.parse(stdout)
    const storageDiscovery = parsed.report?.discovery_report?.storage_and_database ?? {}
    assert.equal('can_migrate_to_platform_pg' in storageDiscovery, false)
    assert.equal('platform_pg_resource' in storageDiscovery, false)

    const mounts = parsed.proposal.contract.storage_mounts as Array<Record<string, any>>
    assert.ok(mounts.some(m => m.container_path === '/app/data' && m.kind === 'sqlite'))
    assert.ok(mounts.some(m => m.container_path === '/app/uploads'))

    const apis = parsed.proposal.contract.apis as Array<Record<string, any>>
    assert.ok(apis.some(a => a.path === '/v2/ping'), 'route scan should inspect proposal.changes overlay')

    const dfChange = (parsed.proposal.changes as Array<Record<string, any>>).find(c => c.path === 'Dockerfile')
    assert.ok(dfChange && typeof dfChange.content === 'string')
    assert.equal((dfChange.content.match(/# \[OPC Persistent Storage\]/g) ?? []).length, 1)
    assert.equal(dfChange.content.includes('# OPC-PERSISTENT-STORAGE-START'), false)
    assert.ok(dfChange.content.includes('/app/uploads') && dfChange.content.includes('/app/data'))
    assert.ok(dfChange.content.includes('.build-id'))
    assert.ok(dfChange.content.includes('sync_sqlite.py'))
    const initMatch = dfChange.content.match(/printf '%s' '([A-Za-z0-9+/=]+)' \| \(base64 -d[^)]+\) > "\/app\/\.opc-seed\/opc-storage-init\.sh"/)
    assert.ok(initMatch, 'Dockerfile should embed base64 opc-storage-init.sh')
    const initScript = Buffer.from(initMatch[1], 'base64').toString('utf8')
    assert.ok(initScript.includes('.opc-backups'))
    assert.ok(initScript.includes('sync_sqlite.py'))
    assert.ok(initScript.includes('_opc_copy_seed_dir'))
    const lastCopy = dfChange.content.lastIndexOf('COPY extra/config.json')
    const seedStart = dfChange.content.indexOf('# [OPC Persistent Storage]')
    assert.ok(seedStart > lastCopy, 'seed protection block must be placed after final COPY')
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
})

test('upgrade list failure detection, previousJobId inheritance, and updateConfig credentials', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-upgrade-host-'))
  try {
    const server = createServer((req, res) => {
      if (req.url === '/healthz') {
        res.writeHead(200, { 'content-type': 'application/json' }).end('{"service":"up-app"}')
        return
      }
      if (req.url === '/lookup') {
        const hdr = req.headers['x-api-key']
        res.writeHead(hdr === 'new-secret' ? 200 : 401, { 'content-type': 'application/json' })
          .end(hdr === 'new-secret' ? '{"ok":true}' : '{"ok":false}')
        return
      }
      res.writeHead(404).end()
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()))
    try {
      const addr = server.address() as { port: number }
      const url = `http://127.0.0.1:${addr.port}`
      const contexts = new ContextStore()
      contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
      const expected = contexts.applicationContextId!
      const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
      const storeMap = new Map<string, Record<string, string>>()
      const credentials = {
        async read(id: string) { return { ...(storeMap.get(id) ?? {}) } },
        async write(id: string, values: Record<string, string>) { storeMap.set(id, { ...values }) },
      }
      const delivery = new AppDelivery(core, home, credentials)
      const scopeDir = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context))

      // 1. Seed verified v1 job and building v2 job where platform auto-rolled back to v1
      const v1Id = '11111111-1111-4111-8111-111111111111'
      const v2Id = '22222222-2222-4222-8222-222222222222'
      const v3Id = '33333333-3333-4333-8333-333333333333'
      const baseProposal = proposal(url)
      baseProposal.contract.slug = 'up-app'
      baseProposal.contract.health.json_contains = { service: 'up-app' }
      baseProposal.contract.auth_profile = { type: 'header', header: 'X-Api-Key', token_env: 'APP_SECRET', evidence: ['main.py:1'] }
      baseProposal.contract.configs = [{ key: 'APP_SECRET', secret: true, required: true }]
      baseProposal.contract.apis = [{
        id: 'lookup', method: 'GET', path: '/lookup', purpose: 'lookup',
        evidence: ['main.py:1'], parameters: [], request_body: null,
        responses: { '200': { description: 'ok' } }, auth: { type: 'header', header: 'X-Api-Key', env: 'APP_SECRET' }, effect: 'read', confirmation_required: false,
      }]

      const hashesV1 = { 'app.tar': 'a'.repeat(64), 'skill.zip': 'b'.repeat(64) }
      const hashesV2 = { 'app.tar': 'c'.repeat(64), 'skill.zip': 'd'.repeat(64) }
      await mkdir(join(scopeDir, v1Id), { recursive: true })
      await mkdir(join(scopeDir, v2Id), { recursive: true })
      await mkdir(join(scopeDir, v3Id), { recursive: true })
      await writeFile(join(scopeDir, v1Id, 'job.json'), JSON.stringify({
        id: v1Id, name: 'Up App', slug: 'up-app', url, session: 's1', status: 'verified', published: true,
        version: 1, requestId: 'reqv1', configFingerprint: 'fp-old', createdAt: 1000,
        checks: [{ operation: 'lookup', status: 200 }], events: [], proposal: baseProposal, hashes: hashesV1,
      }))
      await credentials.write('publish-config-reqv1', {
        rows: JSON.stringify([{ key: 'APP_SECRET', value: 'old-secret' }]),
      })
      await writeFile(join(scopeDir, v2Id, 'job.json'), JSON.stringify({
        id: v2Id, name: 'Up App', slug: 'up-app', url, session: 's1', status: 'building', published: true,
        upgrade: true, version: 2, requestId: 'reqv2', createdAt: 2000, events: [], proposal: baseProposal, hashes: hashesV2,
      }))
      await writeFile(join(scopeDir, v3Id, 'job.json'), JSON.stringify({
        id: v3Id, name: 'Up App', slug: 'up-app', url, session: 's1', status: 'verified', published: true,
        version: 3, requestId: 'reqv3', configFingerprint: 'fp-v3', createdAt: 3000,
        checks: [{ operation: 'lookup', status: 200 }], events: [], proposal: baseProposal, hashes: hashesV1,
      }))

      let remoteFp = 'fp-old'
      let remoteVersion = 1
      let checkSlugCalled = false
      delivery.platform = async (path, _ctx, opts) => {
        if (path === '/check-slug') { checkSlugCalled = true; return { available: false } }
        if (path === '/up-app/config' && opts?.method === 'PUT') {
          remoteFp = 'fp-new'
          return { current_version: 1, config_fingerprint: remoteFp }
        }
        if (path === '/up-app/versions') {
          return { versions: [{ version: 2, status: 'failed', app_tar_sha256: hashesV2['app.tar'], skill_zip_sha256: hashesV2['skill.zip'], error_message: 'v2 auto-rolled back' }] }
        }
        if (path === '/up-app') {
          return {
            status: 'running',
            current_version: remoteVersion,
            app_url: url,
            can_manage: true,
            config_fingerprint: remoteFp,
            build_log: `[Artifact] app.tar:${hashesV1['app.tar']}\n[Artifact] skill.zip:${hashesV1['skill.zip']}\n`,
          }
        }
        return {}
      }

      // A. list() detects failed auto-rolled-back v2 build and sorts newest first
      const listed = await delivery.list(expected)
      assert.deepEqual(listed.map(j => j.id), [v3Id, v2Id, v1Id])
      assert.equal(listed[1].status, 'failed')
      assert.equal(listed[1].error, 'v2 auto-rolled back')

      // C. Remove v3, updateConfig updates publish-config-reqv1 credentials and verify succeeds with new secret
      await rm(join(scopeDir, v3Id), { recursive: true, force: true })
      await delivery.updateConfig('up-app', {
        container_port: 8080,
        app_config: [{ key: 'APP_SECRET', value: 'new-secret' }],
        resource_ids: [],
      }, expected)
      const verifiedV1 = await delivery.verify(v1Id, expected)
      assert.equal(verifiedV1.status, 'verified')

      // D. create({ previousJobId }) inherits upgrade: true when previous had published/upgrade without calling /check-slug
      const srcFolder = join(home, 'dummy-src')
      await mkdir(srcFolder, { recursive: true })
      await writeFile(join(srcFolder, 'main.py'), 'print("ok")')
      const cloned = await delivery.create(
        { name: 'Up App', slug: 'up-app', previousJobId: v2Id, source: srcFolder },
        's1',
        expected,
      )
      assert.equal(checkSlugCalled, false)
      assert.equal(cloned.upgrade, true)
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('default volume resolution, preserved upgrade secret has_value, stale-hash draft recovery, and python volume grouping', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'opc-defvol-'))
  try {
    // 1. Python runtime: local-directory and aliyun-oss-volume share a single application-volume default group,
    // and _ADDITIVE_SQLITE_SYNC_PY tolerates expression defaults on single columns without losing other changes.
    const runtimeDir = fileURLToPath(new URL('../runtime', import.meta.url))
    const pyCheck = `
import json, sqlite3, sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(runtimeDir)})
import app_delivery_migration as m

filtered = m.select_and_filter_platform_resources([
    {"id": "oss-1", "type": "aliyun-oss-volume", "is_default": False},
    {"id": "disk-default", "type": "local-directory", "is_default": True},
], "my-app", default_only=True)
assert [r["id"] for r in filtered] == ["disk-default"], f"unexpected volume default grouping: {filtered}"

tmp = Path(${JSON.stringify(workDir)})
seed_dir, dst_dir = tmp / "seed", tmp / "dst"
seed_dir.mkdir(); dst_dir.mkdir()
with sqlite3.connect(dst_dir / "app.db") as dc:
    dc.execute("CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)")
    dc.execute("INSERT INTO items VALUES (1, 'prod')")
with sqlite3.connect(seed_dir / "app.db") as sc:
    sc.execute("CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT, ts TEXT NOT NULL DEFAULT (datetime('now')), note TEXT DEFAULT 'v2')")
    sc.execute("CREATE TABLE logs (id INTEGER PRIMARY KEY, msg TEXT)")
    sc.execute("INSERT INTO logs VALUES (1, 'ok')")
ns = {}
exec(m._ADDITIVE_SQLITE_SYNC_PY, {"__builtins__": __builtins__})
`
    const pyCheck2 = pyCheck.replace(
      'exec(m._ADDITIVE_SQLITE_SYNC_PY, {"__builtins__": __builtins__})',
      'sys.argv = ["sync", str(seed_dir), str(dst_dir)]\nexec(m._ADDITIVE_SQLITE_SYNC_PY, {"__builtins__": __builtins__})\nwith sqlite3.connect(dst_dir / "app.db") as vc:\n  rows = vc.execute("SELECT id, name, ts, note FROM items").fetchall()\n  logs = vc.execute("SELECT msg FROM logs").fetchall()\n  print(json.dumps({"rows": rows, "logs": logs}))',
    )
    const { stdout } = await promisify(execFile)('python3', ['-c', pyCheck2])
    const pyResult = JSON.parse(stdout)
    assert.deepEqual(pyResult.rows, [[1, 'prod', '', 'v2']])
    assert.deepEqual(pyResult.logs, [['ok']])

    // 2. Host: upgrade auto-binds is_default volume when storageBindings omitted, accepts required has_value secret,
    // reopenDeployment preserves upgrade: true, and configDraft survives revision hash updates.
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const storeMap = new Map<string, Record<string, string>>()
    const delivery = new AppDelivery(core, workDir, {
      async read(id: string) { return { ...(storeMap.get(id) ?? {}) } },
      async write(id: string, values: Record<string, string>) { storeMap.set(id, { ...values }) },
    })

    const jobId = '44444444-4444-4444-8444-444444444444'
    const scopeDir = join(workDir, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context))
    const jobRoot = join(scopeDir, jobId)
    const rev = 'rev1'
    await mkdir(join(jobRoot, rev, 'bundle'), { recursive: true })
    const tarBytes = Buffer.from('tar-bytes')
    const zipBytes = Buffer.from('zip-bytes')
    await writeFile(join(jobRoot, rev, 'bundle', 'app.tar'), tarBytes)
    await writeFile(join(jobRoot, rev, 'bundle', 'skill.zip'), zipBytes)
    const hashes = {
      'app.tar': createHash('sha256').update(tarBytes).digest('hex'),
      'skill.zip': createHash('sha256').update(zipBytes).digest('hex'),
    }
    const baseProp = proposal('http://def-app.example.test')
    baseProp.contract.slug = 'def-app'
    baseProp.contract.storage_mounts = [
      { name: 'data', container_path: '/app/data', kind: 'sqlite', purpose: 'db' },
    ]
    baseProp.contract.configs = [{ key: 'API_SECRET', secret: true, required: true }]

    await writeFile(join(jobRoot, 'job.json'), JSON.stringify({
      id: jobId, name: 'Def App', slug: 'def-app', url: 'http://def-app.example.test',
      session: 's1', status: 'ready', upgrade: true, revision: rev, port: 8080,
      events: [], proposal: baseProp, hashes,
      dockerfileContent: 'FROM python:3.11-alpine\n',
      configDraft: { artifactHash: 'older-hash-after-repair', rows: [{ key: 'API_SECRET' }], versionNote: 'keep-note', storageBindings: { '/app/data': 'vol-default' } },
    }))
    await storeMap.set(`draft-${jobId}`, { API_SECRET: 'draft-secret' })

    let publishedMounts: any[] = []
    let publishedConfigs: any[] = []
    delivery.platform = async (path, _ctx, opts) => {
      if (path === '/def-app') return { app_url: 'http://def-app.example.test', can_manage: true, storage_mounts: [] }
      if (path === '/resources') {
        return {
          resources: [
            { id: 'oss-nondefault', type: 'aliyun-oss-volume', is_default: true },
            { id: 'vol-other', type: 'local-directory', is_default: false },
            { id: 'vol-default', type: 'local-directory', is_default: true },
          ],
        }
      }
      if (path === '/publish' && opts?.form) {
        publishedMounts = JSON.parse(String(opts.form.get('storage_mounts')))
        publishedConfigs = JSON.parse(String(opts.form.get('app_config')))
        return { app_url: 'http://def-app.example.test', version: 2, status: 'building' }
      }
      return {}
    }

    const draft = await delivery.configDraft(jobId, expected)
    assert.equal(draft?.versionNote, 'keep-note')
    assert.equal(draft?.rows[0]?.value, 'draft-secret')

    const artifactHash = fingerprint(hashes)
    const confirmInput = {
      artifactHash,
      storageBindings: {},
      config: [{ key: 'API_SECRET', value: '', has_value: true }],
    }
    const { confirmationToken } = await delivery.confirmDeployment(jobId, confirmInput, expected)
    await delivery.publish(jobId, { ...confirmInput, confirmationToken }, expected)
    assert.equal(publishedMounts[0]?.resource_id, 'vol-default')
    assert.equal(publishedConfigs.find(c => c.key === 'API_SECRET')?.has_value, true)

    // Fail the deployment, reopenDeployment -> upgrade must remain true
    const afterFail = JSON.parse(await readFile(join(jobRoot, 'job.json'), 'utf8'))
    afterFail.status = 'failed'
    afterFail.published = true
    afterFail.upgrade = false
    await writeFile(join(jobRoot, 'job.json'), JSON.stringify(afterFail))
    const reopened = await delivery.reopenDeployment(jobId, expected)
    assert.equal(reopened.upgrade, true)
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
})

test('attachAppAgent keeps the same session for deployment preparation and post-deployment questions', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'opc-agent-auth-'))
  try {
    // 1. Python auth validation diagnostics and trimmed auth_blockers match
    const { stdout: authResult } = await promisify(execFile)('python3', [
      '-c',
      [
        'import json, sys',
        `sys.path.insert(0, ${JSON.stringify(join(dirname(fileURLToPath(import.meta.url)), '..', 'runtime'))})`,
        'from app_delivery_auth import resolve_authentication, validate_auth_questions',
        'out = {}',
        'try:',
        '  validate_auth_questions({"unresolved": ["是否启用 REIMBURSE_ADMIN_TOKEN 应急令牌？"], "contract": {"unresolved": [], "auth_blockers": []}})',
        'except ValueError as e:',
        '  out["missing_blocker"] = str(e)',
        'validate_auth_questions({"unresolved": [" 是否启用 REIMBURSE_ADMIN_TOKEN 应急令牌？ "], "contract": {"unresolved": [], "auth_blockers": [{"question": "是否启用 REIMBURSE_ADMIN_TOKEN 应急令牌？", "evidence": ["server/app/admin_auth.py:12"], "affected": ["/api/admin/*"], "action": "配置令牌或创建脚本", "reason": "external_authorization"}]}})',
        'out["trimmed_ok"] = True',
        'try:',
        '  resolve_authentication({"apis": [{"method": "GET", "path": "/", "evidence": ["main.py:72"], "auth": {"type": "unknown"}}], "pages": [], "auth_rules": [{"target": "page", "path": "/", "auth": {"type": "none"}, "evidence": ["main.py:72"]}]})',
        'except ValueError as e:',
        '  out["unmatched_root_api"] = str(e)',
        'print(json.dumps(out, ensure_ascii=False))',
      ].join('\n'),
    ])
    const parsed = JSON.parse(authResult)
    assert.equal(parsed.trimmed_ok, true)
    assert.match(parsed.missing_blocker, /unresolved 条目「是否启用 REIMBURSE_ADMIN_TOKEN 应急令牌？」/)
    assert.match(parsed.unmatched_root_api, /apis 项，需匹配 target='api'.*target='api' 且 path='\/'/)

    // An older job has session history but no session id to reattach.
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, workDir, { read: async () => ({}), write: async () => {} })
    delivery.platform = async () => ({ resources: [{
      id: 'redis-main', name: '平台 Redis', type: 'redis', is_default: true,
      env_keys: ['REDIS_URL'], env_preview: { REDIS_URL: 'fixture-preview' },
    }] })

    const createdSessions: string[] = []
    const titleContext = new Context()
    await titleContext.plugin(MemorySessionDataService)
    await titleContext.plugin(SessionStore)
    await titleContext.plugin(SessionProjectionRegistry)
    await titleContext.plugin(AgentRegistry)
    await titleContext.plugin(SessionTitleService, { fallbackMaxWords: 5, fallbackMaxBytes: 40, maxTitleBytes: 80 })
    let liveSession: Session | undefined
    const injectedNotices: string[] = []
    let getDeliveryInstructions = () => ''
    let handleUserMessage: ((message: AppDocument) => Promise<AppDocument>) | undefined
    let promptAtTurnStart = ''
    let toolsAtTurnStart: boolean[] = []
    const toolConditions: ((context: { signal: AbortSignal }) => boolean | Promise<boolean>)[] = []
    let deliveryContext: AppDocument | undefined
    let resumeCalled = false
    const fakeCtx = {
      get: (key: 'sessionTitle') => titleContext.get(key),
      agents: {
        get: () => undefined,
        resume: async () => {
          resumeCalled = true
          throw new Error('must not resume disposed session')
        },
        create: async ({ sessionId, setup }: { sessionId: string; setup: (agent: unknown) => void }) => {
          createdSessions.push(sessionId)
          liveSession = await createLiveSession(titleContext, { id: sessionId as SessionId })
          const agent = {
            session: liveSession,
            tools: { restrict: () => {}, register: (_tool: unknown, options?: { when?: (context: { signal: AbortSignal }) => boolean | Promise<boolean> }) => {
              let active = true
              toolConditions.push(options?.when ?? (() => active))
              return () => { active = false }
            } },
            systemPrompt: { section: ({ text }: { text: string | (() => string) }) => {
              getDeliveryInstructions = typeof text === 'string' ? () => text : text
            } },
            on: (event: string, handler: (payload: { signal: AbortSignal }, next: () => Promise<AppDocument>) => Promise<AppDocument>) => {
              if (event === 'agent/pre-step') {
                handleUserMessage = async message => {
                  const signal = new AbortController().signal
                  toolsAtTurnStart = await Promise.all(toolConditions.map(isAvailable => isAvailable({ signal })))
                  try { return await handler({ signal }, async () => ({ kind: 'enter', messages: [message] })) }
                  finally { promptAtTurnStart = getDeliveryInstructions() }
                }
              }
            },
            cancel: () => {},
            inject: (msg: { source?: { summary?: string }; content: { text: string }[] }) => {
              const summary = msg.source?.summary
              if (summary) injectedNotices.push(summary)
              if (summary === 'OPC 应用改造任务已载入') deliveryContext = JSON.parse(msg.content[0].text)
            },
            followup: () => {},
            whenIdle: async () => {},
          }
          setup(agent)
          return { agent, dispose: async () => {} }
        },
      },
      on: () => () => {},
      effect: () => {},
    }
    attachAppAgent(fakeCtx as any, delivery)

    const ac = new AbortController()
    const fakeJob: any = {
      id: '866cde1e-de19-43af-b7ef-69518975e67f',
      name: '供应商系统',
      slug: 'baoxiao',
      url: 'http://baoxiao.apps.example.test',
      port: 8080,
      status: 'review',
      modelSelection: { provider: 'fixture-provider', model: 'fixture-model' },
      analysisSessions: ['disposed-session-1'],
      proposal: { unresolved: ['管理员账号如何创建？'], contract: { unresolved: [] } },
      events: [],
    }
    await assert.rejects(
      () => delivery.analyze!(fakeJob, workDir, '', ac.signal, async () => {
        assert.equal(titleContext.sessionTitle.get(liveSession!)?.title, '部署供应商系统')
        setTimeout(() => ac.abort(), 10)
      }),
      /AbortError|aborted/i,
    )

    assert.equal(resumeCalled, false)
    assert.equal(createdSessions.length, 1)
    assert.notEqual(createdSessions[0], 'disposed-session-1')
    assert.ok(injectedNotices.some(s => s.includes('等待确认的问题：管理员账号如何创建？')))
    const deliveryInstructions = getDeliveryInstructions()
    assert.deepEqual(deliveryInstructions.match(/^## \d+\..+$/gm), [
      '## 1. 获取应用信息',
      '## 2. 做部署所需的改造',
      '## 3. 提交部署方案',
    ])
    assert.match(deliveryInstructions, /storage_mounts/)
    assert.match(deliveryInstructions, /credential_sources/)
    assert.doesNotMatch(deliveryInstructions, /python3 scripts\/delivery\.py smoke/)
    assert.equal(deliveryContext?.available_resource_metadata, undefined)
    titleContext.sessionTitle.rename(liveSession!, '供应商系统验收')
    fakeJob.analysisSessionId = createdSessions[0]
    fakeJob.status = 'analyzing'
    await assert.rejects(delivery.analyze!(fakeJob, workDir, '', new AbortController().signal, async id => {
      assert.equal(id, createdSessions[0])
    }), /尚未提交/)
    assert.equal(createdSessions.length, 1)
    assert.equal(resumeCalled, false)
    assert.equal(titleContext.sessionTitle.get(liveSession!)?.title, '供应商系统验收')

    const scope = contexts.captureApplication(contexts.applicationContextId!)
    const jobRoot = join(workDir, 'opc', 'apps', identityHash(scope.context), fakeJob.id)
    const jobPath = join(jobRoot, 'job.json')
    await mkdir(jobRoot, { recursive: true })
    const message = {
      source: { kind: 'user', rpcId: 'follow-up' },
      content: [{ type: 'text', text: '部署好了，我在哪里登录？' }],
    }
    const completedJob = { ...fakeJob, status: 'verified', version: 3, published: true }
    await writeFile(jobPath, JSON.stringify(completedJob))
    assert.ok(handleUserMessage)
    assert.deepEqual(await handleUserMessage(message), { kind: 'enter', messages: [message] })
    assert.match(promptAtTurnStart, /部署后答疑/)
    assert.match(promptAtTurnStart, /baoxiao\.apps\.example\.test/)
    assert.ok(!toolsAtTurnStart.some(Boolean))
    assert.deepEqual(JSON.parse(await readFile(jobPath, 'utf8')), completedJob)
    assert.equal(createdSessions.length, 1)

    await writeFile(jobPath, JSON.stringify({ ...completedJob, status: 'failed' }))
    delivery.startAnalysis = async (_id, _feedback, _expected, _session, options) => {
      assert.equal(options?.mode, 'resume')
      assert.equal(options?.fromChat, true)
      throw new Error('reached paused deployment recovery')
    }
    await assert.rejects(() => handleUserMessage!(message), /reached paused deployment recovery/)
    assert.equal(promptAtTurnStart, deliveryInstructions)
    assert.ok(!toolsAtTurnStart.some(Boolean))
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
})

test('structured delivery excludes workspace metadata from directory and ZIP uploads while preserving application inputs', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-bundle-metadata-'))
  try {
    const url = 'http://test-app.apps.opc.test'
    const metadata = [
      'src/.git', 'src/.idea/workspace.xml', 'src/.worktrees/copy.py', 'src/.git-worktrees/copy.py',
      'src/.vscode/settings.json', 'src/.pytest_cache/state', 'src/.ruff_cache/state', 'src/.gradle/state',
    ]
    const inputs = {
      'src/main.py': 'def lookup():\n    return {"ok": True}\n',
      'src/.env': 'APP_MODE=fixture\n',
      'src/migrations/001.sql': 'SELECT 1;\n',
      'src/data/seed.json': '{"records":[]}\n',
    }
    const files = { 'README.md': 'fixture\n', ...Object.fromEntries(metadata.map(path => [path, 'local metadata\n'])), ...inputs }
    const source = join(home, 'app')
    for (const [path, content] of Object.entries(files)) {
      const target = join(source, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
    }
    const zip = join(home, 'app.zip')
    await writeFile(zip, zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)]))))

    const base = proposal(url)
    const plan = {
      ...base,
      delivery_format: 1,
      changes: [{ ...base.changes[0], content: 'FROM python:3.11-alpine\nCOPY src /app\nCMD ["python", "/app/main.py"]\n' }],
      contract: {
        ...base.contract,
        build_context: ['Dockerfile', 'src'],
        apis: [{ ...base.contract.apis[0], evidence: ['src/main.py:1'] }],
        storage_mounts: [],
      },
    }
    for (const [kind, importPath] of [['directory', source], ['zip', zip]]) {
      const root = join(home, kind)
      await worker({ action: 'prepare', root, source: importPath, slug: 'test-app', url })
      await worker({ action: 'bundle', root, revision: 'r1', proposal: plan, dockerfile_only: true })
      const archive = join(root, 'r1', 'bundle', 'app.tar')
      const { stdout } = await promisify(execFile)('python3', ['-c',
        'import json, sys, tarfile\nwith tarfile.open(sys.argv[1]) as archive:\n    print(json.dumps(sorted(archive.getnames())))', archive])
      assert.deepEqual(JSON.parse(stdout), ['Dockerfile', 'captain-definition', ...Object.keys(inputs)].sort(), kind)
    }
    await writeFile(join(source, 'src', '.worktrees', 'old.db-wal'), 'local metadata\n')
    await worker({ action: 'prepare', root: join(home, 'directory-with-stale-cache'), source, slug: 'test-app', url })
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('structured delivery bundles authored files and explicit mounts without a skill', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-skill-delivery-'))
  try {
    const source = join(root, 'app')
    const jobRoot = join(root, 'job')
    const url = 'http://test-app.apps.opc.test'
    await mkdir(source, { recursive: true })
    await writeFile(join(source, 'main.py'), 'def lookup():\n    return {"ok": True}\n')
    await worker({ action: 'prepare', root: jobRoot, source, slug: 'test-app', url })
    const sql = 'CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY);\n'
    const previous = proposal(url)
    const contract = { ...previous.contract, storage_mounts: [],
      build_context: [...previous.contract.build_context, 'db/init.sql'] }
    const plan = { ...previous, delivery_format: 1, contract,
      changes: [...previous.changes, { path: 'db/init.sql', reason: '初始化表结构', content: sql }] }
    const result = await worker({ action: 'bundle', root: jobRoot, revision: 'r1', proposal: plan, dockerfile_only: true })
    await assert.rejects(readFile(join(jobRoot, 'r1', 'bundle', 'skill.zip')), { code: 'ENOENT' })
    assert.deepEqual(result.proposal.contract.storage_mounts, [])
    assert.deepEqual(result.proposal.contract.apis.map((api: AppDocument) => api.id), ['lookup'])
    const saved = JSON.parse(await readFile(join(jobRoot, 'r1', 'bundle', 'delivery.json'), 'utf8'))
    assert.equal(saved.format, 1)
    assert.equal(saved.base_version, 0)
    assert.deepEqual(saved.contract.storage_mounts, [])
    assert.equal(saved.files.find((entry: AppDocument) => entry.path === 'db/init.sql').sha256,
      createHash('sha256').update(sql).digest('hex'))
    const archive = join(jobRoot, 'r1', 'bundle', 'app.tar')
    const { stdout } = await promisify(execFile)('python3', ['-c',
      'import json, sys, tarfile\nwith tarfile.open(sys.argv[1]) as archive:\n    print(json.dumps([entry.mtime for entry in archive]))', archive])
    const timestamps = JSON.parse(stdout) as number[]
    assert.ok(timestamps.length > 0 && timestamps.every(time => time > 0))
    await worker({ action: 'bundle', root: jobRoot, revision: 'r2', proposal: plan, dockerfile_only: true })
    assert.deepEqual(await readFile(archive), await readFile(join(jobRoot, 'r2', 'bundle', 'app.tar')))
    await assert.rejects(readFile(join(source, 'db', 'init.sql')), { code: 'ENOENT' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('live delivery imports browser caches and only snapshots the selected build inputs', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-live-scope-'))
  try {
    const source = join(home, 'source')
    const root = join(home, 'job')
    const url = 'http://test-app.apps.opc.test'
    const originals = {
      'main.py': 'def lookup():\n    return {"ok": True}\n',
      '.gitignore': '/data/browser-profile/\n/.env\n',
      '.env': 'APP_MODE=fixture\n',
      'data/browser-profile/Cache/cache.db': 'chromium cache',
      'data/browser-profile/Cache/cache.db-wal': '',
      'data/.hidden/token.txt': 'hidden',
      'data/seed.json': '{"records":[]}',
    }
    for (const [path, content] of Object.entries(originals)) {
      await mkdir(dirname(join(source, path)), { recursive: true })
      await writeFile(join(source, path), content)
    }
    await worker({ action: 'prepare', root, source, slug: 'test-app', url, live_directory: true })
    const overview = await worker({ action: 'source_overview', root })
    assert.deepEqual(overview.ignore_files, ['.gitignore'])
    const base = proposal(url)
    const plan = { ...base, delivery_format: 1,
      contract: { ...base.contract, storage_mounts: [], build_context: ['Dockerfile', 'main.py', 'data', '.env'],
        build_exclude: ['data/browser-profile', '.env'],
        configs: [{ key: 'APP_MODE', required: false, secret: false, default: '', source: { path: '.env', keys: ['APP_MODE'] } }],
      } }
    const result = await worker({ action: 'bundle', root, revision: 'r1', proposal: plan, sync_to_source: false })
    const archive = join(root, 'r1', 'bundle', 'app.tar')
    const { stdout } = await promisify(execFile)('python3', ['-c',
      'import json, sys, tarfile\nwith tarfile.open(sys.argv[1]) as archive:\n    print(json.dumps(sorted(archive.getnames())))', archive])
    assert.deepEqual(JSON.parse(stdout), ['Dockerfile', 'captain-definition', 'data/seed.json', 'main.py'])
    assert.equal(result.original_config_values.APP_MODE, 'fixture')
    await assert.rejects(readFile(join(root, 'r1', 'approved', 'source', 'data', 'browser-profile', 'Cache', 'cache.db')), { code: 'ENOENT' })
    for (const [path, content] of Object.entries(originals)) assert.equal(await readFile(join(source, path), 'utf8'), content)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('structured delivery reports malformed mounts and unresolved configuration references together', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-declarations-'))
  try {
    const source = join(home, 'source')
    const root = join(home, 'job')
    const url = 'http://test-app.apps.opc.test'
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'import os\nlookup = os.getenv("LOOKUP_URL")\n')
    await writeFile(join(source, 'login.json'), '{"user":"fixture-user","password":"fixture-value"}')
    await worker({ action: 'prepare', root, source, slug: 'test-app', url })
    const base = proposal(url)
    const plan = { ...base, delivery_format: 1, config_format: 1,
      contract: { ...base.contract, storage_mounts: [{ id: 'attachments', kind: 'uploads', path: '/app/data' }],
        resources: [{ id: 'shared-lookup', type: 'redis' }, { id: 'undeclared-type' }],
        auth_profiles: { login: { username_env: 'LOGIN_USER', password_env: 'LOGIN_PASSWORD' } },
      },
    }
    const validate = (candidate: AppDocument, allowUnresolved = false) =>
      worker({ action: 'validate', root, proposal: candidate, allow_unresolved: allowUnresolved })
    await assert.rejects(validate(plan), (error: unknown) => {
      const message = String(error)
      return message.includes('contract.storage_mounts[0]') && message.includes('name, container_path') &&
        message.includes('contract.resources[0].id') && message.includes('shared-lookup') &&
        message.includes('contract.resources[1].type')
    })
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    const id = '04c9e4d1-498e-4d2e-947a-a3c71d6dde30'
    const analysisSessionId = 'b1698d05-e8b4-4eab-a038-baa082fd737c'
    const jobRoot = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), id)
    await mkdir(jobRoot, { recursive: true })
    await writeFile(join(jobRoot, 'job.json'), JSON.stringify({ id, name: '示例应用', slug: 'test-app', url, session: 'parent',
      status: 'ready', events: [], proposal: plan, analysisSessionId, modelSelection: { provider: 'fixture', model: 'chosen' } }))
    const reopened = await delivery.reopenReview(id, expected)
    assert.equal(reopened.status, 'failed')
    assert.equal(reopened.failureStage, 'analysis')
    assert.equal(reopened.analysisSessionId, analysisSessionId)
    assert.equal(reopened.model, 'chosen')
    assert.equal(reopened.proposalHash, fingerprint(plan))
    assert.match(reopened.error, /contract\.storage_mounts\[0\]/)
    assert.match(reopened.error, /contract\.resources\[0\]/)
    const corrected = {
      ...plan,
      contract: { ...plan.contract,
        storage_mounts: [{ name: 'attachments', kind: 'uploads', container_path: '/app/data' }],
        resources: [{ id: 'shared-lookup', type: 'redis' }],
        configs: [{ key: 'LOOKUP_URL', required: true, secret: false, default: '', resource_id: 'shared-lookup',
          resource_key: 'REDIS_URL', value_plan: { kind: 'resource' } }],
        credential_sources: {
          LOGIN_USER: { path: 'login.json', keys: ['user'] },
          LOGIN_PASSWORD: { path: 'login.json', keys: ['password'] },
        },
      },
    }
    assert.equal((await validate(corrected)).valid, true)
    assert.equal((await validate({ ...corrected, contract: { ...corrected.contract,
      configs: [], resources: [], storage_mounts: [] } })).valid, true)
    assert.equal((await validate({ ...corrected, contract: { ...corrected.contract,
      configs: [], resources: [], storage_mounts: [], credential_sources: undefined,
      auth_profiles: { login: { login_url: '/api/login', username_env: 'LOGIN_USER', password_env: 'LOGIN_PASSWORD' } } } })).valid, true)
    assert.equal((await validate({ ...corrected, unresolved: ['等待确认资源'], contract: { ...corrected.contract,
      configs: [] } }, true)).valid, true)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('source configuration inventory reads imported files and masks credentials', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-source-config-'))
  try {
    const source = join(root, 'review', 'source')
    await mkdir(source, { recursive: true })
    await writeFile(join(source, '.env'), 'APP_MODE=demo\nAPP_PASSWORD=private-value\n')
    await writeFile(join(source, 'settings.json'), '{"ui":{"title":"Demo"}}')
    await writeFile(join(source, 'main.js'), 'console.log(process.env.APP_MODE, process.env.APP_REGION)')
    const result = await worker({ action: 'source_configuration', root })
    assert.deepEqual(result.files.map((file: AppDocument) => file.path), ['.env', 'settings.json'])
    assert.deepEqual(result.files[0].fields, [
      { key: 'APP_MODE', value: 'demo' },
      { key: 'APP_PASSWORD', value: '[REDACTED]' },
    ])
    assert.deepEqual(result.files[1].fields, [{ key: 'ui.title', value: 'Demo' }])
    assert.deepEqual(result.references, ['APP_MODE', 'APP_REGION'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('source configuration excludes verified historical AI additions in an uploaded upgrade', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'opc-source-history-'))
  try {
    const previous = join(workspace, '11111111-1111-4111-8111-111111111111')
    const current = join(workspace, '22222222-2222-4222-8222-222222222222')
    const original = join(previous, 'review', 'source')
    const imported = join(current, 'review', 'source')
    await mkdir(original, { recursive: true })
    await mkdir(imported, { recursive: true })
    const originalApp = 'console.log(process.env.OPC_REGION)\n'
    const generatedEntrypoint = 'console.log(process.env.OPC_SERVICE_SLUG, process.env.OPC_ADMIN_PASSWORD)\n'
    const generatedConfig = 'APP_MODE=demo\nOPC_ADMIN_PASSWORD=generated\n'
    await writeFile(join(original, 'main.js'), originalApp)
    await writeFile(join(original, '.env'), 'APP_MODE=demo\n')
    await writeFile(join(imported, 'main.js'), originalApp)
    await writeFile(join(imported, '.env'), generatedConfig)
    await writeFile(join(imported, 'health.mjs'), generatedEntrypoint)
    await writeFile(join(imported, 'settings.json'), '{"local":true}')
    const changes = [
      { path: 'health.mjs', content: generatedEntrypoint },
      { path: '.env', content: generatedConfig },
    ]
    await writeFile(join(previous, 'job.json'), JSON.stringify({
      slug: 'test-app', createdAt: 1, revision: 'prepared',
      proposal: { changes, contract: { configs: [{ key: 'OPC_ADMIN_PASSWORD' }] } },
    }))
    await writeFile(join(current, 'job.json'), JSON.stringify({
      slug: 'test-app', createdAt: 2,
      proposal: { contract: { configs: [{ key: 'AI_ONLY', default: 'invented' }] } },
    }))

    const result = await worker({ action: 'source_configuration', root: current })
    assert.deepEqual(result, {
      files: [
        { path: '.env', fields: [{ key: 'APP_MODE', value: 'demo' }] },
        { path: 'settings.json', fields: [{ key: 'local', value: 'true' }] },
      ],
      references: ['OPC_REGION'],
    })

    // A matching filename with user-edited content is not sufficient evidence of AI provenance.
    await writeFile(join(imported, 'health.mjs'), 'console.log(process.env.OPC_SERVICE_SLUG)\n')
    const edited = await worker({ action: 'source_configuration', root: current })
    assert.deepEqual(edited.references, ['OPC_REGION', 'OPC_SERVICE_SLUG'])
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('delivery rejects invented files, environment settings and config defaults before packaging', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-delivery-scope-'))
  try {
    const source = join(root, 'review/source')
    await mkdir(source, { recursive: true })
    await writeFile(join(source, '.env'), 'OPC_REGION=source\n')
    await writeFile(join(source, 'main.py'), 'import os\nregion = os.getenv("OPC_REGION")\n')
    const validate = (plan: AppDocument) => worker({ action: 'validate', root, allow_unresolved: true, proposal: plan })
    const makePlan = () => proposal('http://127.0.0.1:8080') as AppDocument
    const wrapper = { path: 'scripts/bootstrap-admin.mjs', content: 'console.log("extra")\n', reason: '初始化' }
    await assert.rejects(worker({ action: 'propose_file', root, ...wrapper }), /新增文件/)
    const withWrapper = makePlan()
    withWrapper.changes.push(wrapper)
    await assert.rejects(validate(withWrapper), /新增文件/)
    const withEnv = makePlan()
    withEnv.changes[0].content += 'ENV OPC_SERVICE_SLUG=test-app\n'
    await assert.rejects(validate(withEnv), /环境变量/)
    const withHealth = makePlan()
    withHealth.changes.push({
      path: 'main.py', reason: '额外部署探针',
      content: 'import os\nregion = os.getenv("OPC_REGION")\n@app.get("/healthz")\ndef health(): return "ready"\n',
    })
    await assert.rejects(validate(withHealth), /不能新增健康检查接口/)
    const withSourceEnv = makePlan()
    withSourceEnv.changes.push({
      path: 'main.py', reason: '增加健康探针',
      content: 'import os\nregion = os.getenv("OPC_REGION")\nslug = os.getenv("OPC_SERVICE_SLUG", "test-app")\n',
    })
    await assert.rejects(validate(withSourceEnv), /环境变量/)
    const withConfigFile = makePlan()
    withConfigFile.changes.push({ path: '.env', content: 'OPC_REGION=changed\n', reason: '绑定资源' })
    await assert.rejects(validate(withConfigFile), /原应用配置/)
    const withConfig = makePlan()
    withConfig.contract.configs = [{ key: 'OPC_SERVICE_SLUG', default: '', required: false, secret: false }]
    await assert.rejects(validate(withConfig), /原应用.*OPC_SERVICE_SLUG/)
    withConfig.contract.configs = [{ key: 'OPC_REGION', default: 'invented', required: true, secret: false,
      source: { path: '.env', keys: ['OPC_REGION'] } }]
    await assert.rejects(validate(withConfig), /默认值/)
    withConfig.contract.configs[0].default = ''
    assert.equal((await validate(withConfig)).valid, true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('validate aggregates multiple proposal errors in one response', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-validate-multi-'))
  try {
    const source = join(root, 'review/source')
    await mkdir(source, { recursive: true })
    await writeFile(join(source, '.env'), 'OPC_REGION=source\n')
    await writeFile(join(source, 'main.py'), 'import os\nregion = os.getenv("OPC_REGION")\n')
    const plan = proposal('http://127.0.0.1:8080') as AppDocument
    plan.unresolved = ['是否需要配置外部授权码？']
    plan.contract.configs = [
      { key: 'OPC_SERVICE_SLUG', default: '', required: false, secret: false },
      { key: 'OPC_REGION', default: 'invented', required: true, secret: false, source: { path: '.env', keys: ['OPC_REGION'] } },
    ]
    plan.contract.pages = [
      { path: '/dashboard', purpose: '看板', evidence: ['main.py:1'], auth: { type: 'unknown' } },
    ]
    await assert.rejects(
      worker({ action: 'validate', root, allow_unresolved: true, proposal: plan }),
      (error: unknown) => {
        const msg = error instanceof Error ? error.message : String(error)
        return /发现 \d+ 项提案校验问题/.test(msg)
          && /OPC_SERVICE_SLUG/.test(msg)
          && /默认值/.test(msg)
          && /\/dashboard/.test(msg)
          && /auth_blockers/.test(msg)
      },
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('inventory exposes source_configuration metadata without secret values', async () => {
  const root = await mkdtemp(join(tmpdir(), 'opc-inventory-cfg-'))
  const sourceInput = join(root, 'input')
  try {
    await mkdir(sourceInput, { recursive: true })
    await writeFile(join(sourceInput, '.env'), 'APP_MODE=demo\nAPI_SECRET=super-secret-value\n')
    await writeFile(join(sourceInput, 'main.js'), 'console.log(process.env.APP_MODE, process.env.EXTRA_ENV)\n')
    await worker({ action: 'prepare', root, source: sourceInput, slug: 'test-app', url: 'http://127.0.0.1:8080' })
    const inv = await worker({ action: 'inventory', root })
    assert.ok(Array.isArray(inv.files))
    assert.deepEqual(inv.source_configuration, {
      config_files: [{ path: '.env', keys: ['APP_MODE', 'API_SECRET'] }],
      env_references: ['APP_MODE', 'EXTRA_ENV'],
    })
    assert.doesNotMatch(JSON.stringify(inv), /super-secret-value/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('plaintext input, generated values and final configuration artifacts stay consistent', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-config-contract-'))
  const values = new Map<string, Record<string, string>>()
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
  const delivery = new AppDelivery(core, home, {
    async read(id) { return values.get(id) ?? {} },
    async write(id, value) { values.set(id, value) },
  }, { requireStructuredDelivery: true })
  const expected = contexts.applicationContextId!
  const url = 'http://test-app.apps.example.test'
  const digest = async (form: FormData, key: string) => createHash('sha256')
    .update(Buffer.from(await (form.get(key) as Blob).arrayBuffer())).digest('hex')
  const archivedPlans = new Map<FormDataEntryValue | null, string>()
  let requestedConfig: AppDocument[] = []
  let failArchive = false
  delivery.platform = async (path, _context, options) => {
    const form = options?.form
    if (path === '/check-slug') return { available: true, app_url: url }
    if (path === '/resources') return { delivery_format: 1, config_format: 1, visible_config_values: true, domain_deployment_check: true, resources: [] }
    if (path === '/deliveries' && form) {
      assert.equal(form.has('skill_zip'), false)
      if (failArchive) throw new Error('fixture archive unavailable')
      const planHash = await digest(form, 'delivery_plan')
      archivedPlans.set(form.get('revision'), planHash)
      return {
        revision: form.get('revision'), slug: form.get('slug'),
        app_tar_sha256: await digest(form, 'app_tar'),
        delivery_plan_sha256: planHash,
      }
    }
    if (path === '/publish' && form) {
      // Inspect the multipart on the wire, where FormData transforms string line endings.
      const wire = await new Request(url, { method: 'POST', body: form }).formData()
      assert.equal(wire.get('deployment_check'), 'domain')
      assert.equal(wire.has('skill_zip'), false)
      const manifest = wire.get('delivery_plan')
      assert.equal(typeof manifest, 'string')
      const planHash = createHash('sha256').update(String(manifest)).digest('hex')
      assert.equal(planHash, archivedPlans.get(wire.get('delivery_revision')))
      requestedConfig = JSON.parse(String(wire.get('app_config')))
      return { app_url: url, status: 'building', version: 1, published_version: 0, request_id: wire.get('request_id'),
        app_tar_sha256: await digest(wire, 'app_tar'), delivery_plan_sha256: planHash }
    }
    throw new Error('unexpected fixture route')
  }
  try {
    const source = join(home, 'source')
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'import os\nos.environ["FIELD_KEY"]\nos.environ["APP_PASSWORD"]\n')
    const created = await delivery.create({ name: '配置示例', slug: 'test-app', source }, 'parent', expected)
    const root = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context), created.id)
    const base = proposal(url)
    const declarations = [
      { key: 'FIELD_KEY', description: '读取已有数据的加密密钥', secret: true, required: true, default: '',
        preserve_on_upgrade: true, value_plan: { kind: 'generate', bytes: 32, encoding: 'base64' } },
      { key: 'APP_PASSWORD', description: '首次初始化所需口令', secret: true, required: true, default: '',
        value_plan: { kind: 'input' } },
    ]
    const plan = {
      ...base, delivery_format: 1, config_format: 1,
      readiness: { outcome: 'ready', reason: '已有源码和配置证据' },
      contract: { ...base.contract, configs: declarations, storage_mounts: [], verification: {
        ...base.contract.verification, targets: [{ id: 'fixture-records', kind: 'operation', operation: 'lookup', expected: '返回示例查询记录' }],
      } },
    }
    const run = async (candidate: AppDocument) => {
      const job = JSON.parse(await readFile(join(root, 'job.json'), 'utf8'))
      job.status = 'analyzing'
      await writeFile(join(root, 'job.json'), JSON.stringify(job))
      await delivery.submit(job, root, candidate, new AbortController().signal, { dockerfileOnly: true })
      return delivery.prepare(job.id, fingerprint(job.proposal), expected)
    }
    await assert.rejects(run({ ...plan, contract: { ...plan.contract,
      configs: [{ ...declarations[0], value_plan: undefined }, declarations[1]] } }), /必须声明 value_plan/)
    await assert.rejects(run({ ...plan, contract: { ...plan.contract,
      apis: [{ ...plan.contract.apis[0], parameters: [{ name: 'x' }], request_body: {} }],
      pages: [{ path: '/dashboard', purpose: '查看数据' }],
    } }), (error: unknown) => {
      const message = String(error)
      return message.includes('contract.apis[0].parameters[0]') && message.includes('contract.apis[0].request_body') &&
        message.includes('contract.pages[0]') && message.includes('evidence, actions')
    })
    failArchive = true
    const failed = await run({ ...plan, summary: '用户已确认初值 FixturePrivate8833' })
    assert.equal(failed.failureStage, 'preparation')
    assert.deepEqual(failed.proposal.readiness, plan.readiness)
    failArchive = false
    const ready = await delivery.prepare(failed.id, failed.proposalHash, expected)
    assert.equal(ready.status, 'ready', ready.error)
    const generatedStore = values.get(`generated-config-${ready.id}`)!
    assert.equal(Object.keys(generatedStore).length, 1)
    const [generated] = Object.values(generatedStore)
    assert.equal(Buffer.from(generated, 'base64').length, 32)
    const status = ready.runtime_configs.find((item: AppDocument) => item.key === 'FIELD_KEY')
    assert.equal(status.has_value, true)
    assert.equal(status.value, generated)
    assert.equal(status.value_source, 'generated')
    assert.equal(JSON.stringify(ready).includes(generated), true)
    const rows = [
      { key: 'FIELD_KEY', value: '', has_value: true, value_source: 'generated', secret: true },
      { key: 'APP_PASSWORD', value: 'FixtureUserPassword8821', value_source: 'manual', secret: true },
    ]
    await assert.rejects(delivery.saveConfigDraft(ready.id, {
      artifactHash: ready.artifactHash, protectedInputs: true, rows: [{ key: 'FIELD_KEY', value: 'unexpected direct value' }],
    }, expected), /表单只接收/)
    await delivery.saveConfigDraft(ready.id, { artifactHash: ready.artifactHash, protectedInputs: true, rows: [rows[1]] }, expected)
    const afterInput = await delivery.getJob(ready.id, expected)
    assert.equal(afterInput.runtime_configs.find((item: AppDocument) => item.key === 'APP_PASSWORD').has_value, true)
    assert.equal(JSON.stringify(afterInput).includes(rows[1].value), false)
    await delivery.reopenReview(ready.id, expected)
    const rebuilt = await run({ ...plan, summary: '重新核对应用配置' })
    assert.equal(Object.values(values.get(`generated-config-${ready.id}`)!)[0], generated)
    const draft = await delivery.configDraft(ready.id, expected)
    assert.equal(draft?.rows.find((item: AppDocument) => item.key === 'APP_PASSWORD')?.value, rows[1].value)
    assert.match(draft?.dockerfile ?? '', /^FROM python/)
    const local = await delivery.localArtifact(ready.id, 'delivery.json', expected)
    const prepared = JSON.parse(Buffer.from(local.base64, 'base64').toString('utf8'))
    assert.deepEqual(prepared.readiness, plan.readiness)
    assert.equal(prepared.effective_configs.find((row: AppDocument) => row.key === 'FIELD_KEY').value, generated)
    assert.equal(prepared.effective_configs.find((row: AppDocument) => row.key === 'APP_PASSWORD').value, rows[1].value)
    rows[1].value = 'FixtureUpdatedBeforeConfirmation192'
    const input = { artifactHash: rebuilt.artifactHash, config: rows, storageBindings: {} }
    const jobFile = join(root, 'job.json')
    const approvedJob = await readFile(jobFile, 'utf8')
    const legacyJob = JSON.parse(approvedJob)
    delete legacyJob.proposal.delivery_format
    await writeFile(jobFile, JSON.stringify(legacyJob))
    await assert.rejects(delivery.confirmDeployment(ready.id, input, expected), /缺少结构化部署方案/)
    await writeFile(jobFile, approvedJob)
    const { confirmationToken, artifactHash } = await delivery.confirmDeployment(ready.id, input, expected)
    assert.notEqual(artifactHash, rebuilt.artifactHash)
    const finalFile = await delivery.localArtifact(ready.id, 'delivery.json', expected)
    const final = JSON.parse(Buffer.from(finalFile.base64, 'base64').toString('utf8'))
    assert.equal(final.effective_configs.find((row: AppDocument) => row.key === 'APP_PASSWORD').value, rows[1].value)
    const manifestFile = await delivery.localArtifact(ready.id, 'app-manifest.json', expected)
    const manifest = JSON.parse(Buffer.from(manifestFile.base64, 'base64').toString('utf8'))
    assert.equal(manifest.configs.find((row: AppDocument) => row.key === 'APP_PASSWORD').value, rows[1].value)
    const accepted = await delivery.publish(ready.id, { ...input, artifactHash, confirmationToken }, expected)
    assert.equal(accepted.status, 'building', accepted.error)
    assert.equal(requestedConfig.find(row => row.key === 'FIELD_KEY')?.value, generated)
    assert.equal(requestedConfig.find(row => row.key === 'FIELD_KEY')?.preserve_on_upgrade, true)
    assert.equal(requestedConfig.find(row => row.key === 'APP_PASSWORD')?.value, rows[1].value)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('structured delivery rejects blocking Step 2 on missing credentials while allowing external authorization blockers', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-auth-blockers-'))
  try {
    const source = join(home, 'source')
    const root = join(home, 'job')
    const url = 'http://test-app.apps.opc.test'
    await mkdir(source)
    await writeFile(join(source, 'main.py'), 'from fastapi import FastAPI\napp = FastAPI()\n@app.get("/api/sso")\ndef sso():\n    return {"ok": True}\n')
    await worker({ action: 'prepare', root, source, slug: 'test-app', url })
    const base = proposal(url)
    const validate = (candidate: AppDocument) =>
      worker({ action: 'validate', root, proposal: candidate, allow_unresolved: true })
    const blockedByCredential = {
      ...base,
      delivery_format: 1,
      config_format: 1,
      readiness: { outcome: 'blocked', reason: '缺少管理员账号' },
      unresolved: ['请提供初始管理员账号和密码'],
      contract: { ...base.contract, configs: [], resources: [], storage_mounts: [] },
    }
    await assert.rejects(validate(blockedByCredential), /auth_blockers|第 3 步|unresolved/)
    await assert.rejects(validate({
      ...blockedByCredential,
      contract: {
        ...blockedByCredential.contract,
        auth_blockers: [{
          question: '请提供初始管理员账号和密码',
          evidence: ['main.py:3'],
          affected: ['/api/sso'],
          action: '请用户提供账号密码',
          reason: 'missing_credential',
        }],
      },
    }), /auth_blockers|external_authorization|role_change/)
    const blockedBySso = {
      ...base,
      delivery_format: 1,
      config_format: 1,
      readiness: { outcome: 'blocked', reason: '需要确认企业 SSO 授权方式' },
      unresolved: ['是否启用企业 SSO 登录？'],
      contract: {
        ...base.contract,
        configs: [],
        resources: [],
        storage_mounts: [],
        auth_blockers: [{
          question: '是否启用企业 SSO 登录？',
          evidence: ['main.py:3'],
          affected: ['/api/sso'],
          action: '确认是否启用企业 SSO 授权',
          reason: 'external_authorization',
        }],
      },
    }
    assert.equal((await validate(blockedBySso)).valid, true)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('clearLocalCache removes finished and superseded local delivery caches while keeping active drafts', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-clear-cache-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const expected = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    const dir = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(expected).context))
    const publishedId = '11111111-1111-4111-8111-111111111111'
    const draftId = '22222222-2222-4222-8222-222222222222'
    const failedId = '33333333-3333-4333-8333-333333333333'
    await mkdir(join(dir, publishedId, 'rev1', 'bundle'), { recursive: true })
    await writeFile(join(dir, publishedId, 'job.json'), JSON.stringify({
      id: publishedId, name: '已上线应用', slug: 'live-app', url: 'http://live-app.apps.opc.test',
      session: 's1', status: 'verified', published: true, events: [],
    }))
    await writeFile(join(dir, publishedId, 'rev1', 'bundle', 'app.tar'), Buffer.alloc(4096, 1))
    await mkdir(join(dir, draftId), { recursive: true })
    await writeFile(join(dir, draftId, 'job.json'), JSON.stringify({
      id: draftId, name: '进行中草稿', slug: 'draft-app', url: 'http://draft-app.apps.opc.test',
      session: 's2', status: 'review', events: [],
    }))
    await mkdir(join(dir, failedId), { recursive: true })
    await writeFile(join(dir, failedId, 'job.json'), JSON.stringify({
      id: failedId, name: '失败任务', slug: 'failed-app', url: 'http://failed-app.apps.opc.test',
      session: 's3', status: 'failed', events: [],
    }))
    const result = await delivery.clearLocalCache()
    assert.equal(result.removed_jobs, 2)
    assert.ok(result.freed_bytes >= 4096)
    assert.equal(await stat(join(dir, publishedId)).then(() => true, () => false), false)
    assert.equal(await stat(join(dir, failedId)).then(() => true, () => false), false)
    assert.equal(await stat(join(dir, draftId)).then(() => true, () => false), true)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
