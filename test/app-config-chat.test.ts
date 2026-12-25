import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { attachAppAgent } from '../src/host/app-agent.ts'
import { AppDelivery } from '../src/host/app-delivery.ts'
import { ContextStore, identityHash } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'

test('step 3 ready deployment answers config questions in pure Q&A mode without restarting analysis', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-config-qa-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const context = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    const id = 'd8f86cd1-1f7d-4771-a96b-37e1b62c8827'
    const session = '58f5cbf4-db2a-4e02-970d-21bf73b3baec'
    const root = join(home, 'opc', 'apps', identityHash(contexts.current!), id)
    const job = {
      id,
      name: '测试应用',
      slug: 'test-app',
      status: 'ready',
      deliveryMode: 'update',
      port: 8080,
      analysisSessionId: session,
      events: [],
      modelSelection: { provider: 'fixture', model: 'chosen-model' },
      proposal: {
        contract: {
          configs: [
            { key: 'TOKEN_TTL', description: '登录有效期（小时）', required: true, secret: false, default_value: '12' },
            { key: 'API_SECRET', description: '接口密钥', required: true, secret: true, default_value: 'super-secret' },
          ],
          storage_mounts: [
            { container_path: '/app/data', description: '业务数据目录' },
          ],
        },
      },
    }
    await mkdir(root, { recursive: true })
    const jobPath = join(root, 'job.json')
    await writeFile(jobPath, JSON.stringify(job))

    const review = await delivery.getConfigReviewContext(id, context)
    assert.deepEqual(review, {
      name: '测试应用',
      slug: 'test-app',
      mode: 'update',
      port: 8080,
      configs: [
        { key: 'TOKEN_TTL', description: '登录有效期（小时）', required: true, secret: false, resource_key: undefined, default_value: '12' },
        { key: 'API_SECRET', description: '接口密钥', required: true, secret: true, resource_key: undefined, default_value: undefined },
      ],
      storage_mounts: [
        { container_path: '/app/data', description: '业务数据目录' },
      ],
    })

    let promptProvider: (() => string) | undefined
    let onStep: ((event: any, next: any) => Promise<unknown>) | undefined
    let startAnalysisCalled = false
    const fakeAgent = {
      session: { id: session, requestHeader: () => ({ config: { provider: 'fixture', model: 'chosen-model' } }) },
      model: { current: () => ({ provider: 'fixture', model: 'chosen-model' }), select() {} },
      inject() {},
      followup() {},
      send() {},
      cancel() {},
      whenIdle: async () => {},
      ctx: {
        tools: { restrict() {}, register() { return () => {} } },
        systemPrompt: { section(spec: { text: () => string }) { promptProvider = spec.text; return () => {} } },
        on(event: string, listener: (event: any, next: any) => Promise<unknown>) {
          if (event === 'agent/pre-step') onStep = listener
          return () => {}
        },
      },
    }
    const fakeContext = {
      agents: {
        get: (target: string) => (target === session ? fakeAgent : undefined),
        resume: async () => ({ agent: fakeAgent, dispose: async () => {} }),
        create: async () => ({ agent: fakeAgent, dispose: async () => {} }),
      },
      on: () => () => {},
      get: () => undefined,
      effect() {},
    }
    attachAppAgent(fakeContext as any, delivery)
    delivery.startAnalysis = async () => {
      startAnalysisCalled = true
      throw new Error('should not restart analysis in step 3 config Q&A')
    }

    // Trigger setupSession via an analysis round that exits immediately
    await assert.rejects(() => delivery.analyze!(job as any, root, '', new AbortController().signal, async () => {}), /尚未提交/)
    assert.ok(onStep)
    assert.ok(promptProvider)

    const message = { source: { kind: 'user', rpcId: 'step3-qa' }, content: [{ type: 'text', text: 'TOKEN_TTL 是干嘛的，怎么改？' }] }
    const decision = { kind: 'enter', messages: [message] }
    const result = await onStep!({ signal: new AbortController().signal }, async () => decision)
    assert.equal(result, decision)
    assert.equal(startAnalysisCalled, false)
    const prompt = promptProvider!()
    assert.match(prompt, /第 3 步部署配置/)
    assert.match(prompt, /TOKEN_TTL/)
    assert.match(prompt, /返回核对方案/)
    assert.doesNotMatch(prompt, /super-secret/)
    assert.equal(JSON.parse(await readFile(jobPath, 'utf8')).status, 'ready')

    // Superseded published job should not be treated as Step 3 config review
    await writeFile(jobPath, JSON.stringify({ ...job, superseded: true, published: true }))
    assert.equal(await delivery.getConfigReviewContext(id, context), undefined)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('historical superseded job session allows normal user chat without calling startAnalysis', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-historical-chat-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'user-1', tenant: 'tenant-1', spaces: ['space-1'], generation: 1 })
    const context = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })
    const scopeDir = join(home, 'opc', 'apps', identityHash(contexts.captureApplication(context).context))

    const oldId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const oldSession = '11111111-1111-4111-8111-111111111111'
    const oldRoot = join(scopeDir, oldId)
    await mkdir(oldRoot, { recursive: true })
    const oldJob = {
      id: oldId,
      name: '旧测试应用',
      slug: 'hist-app',
      url: 'http://hist-app.apps.opc.test',
      session: oldSession,
      analysisSessionId: oldSession,
      analysisSessions: [oldSession],
      modelSelection: { provider: 'fixture', model: 'chosen-model' },
      status: 'review',
      proposal: { unresolved: ['q1'] },
      createdAt: 1_000,
      events: [],
    }
    await writeFile(join(oldRoot, 'job.json'), JSON.stringify(oldJob))

    const newId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const newRoot = join(scopeDir, newId)
    await mkdir(newRoot, { recursive: true })
    await writeFile(join(newRoot, 'job.json'), JSON.stringify({
      id: newId,
      name: '旧测试应用',
      slug: 'hist-app',
      url: 'http://hist-app.apps.opc.test',
      session: '22222222-2222-4222-8222-222222222222',
      status: 'verified',
      published: true,
      createdAt: 2_000,
      events: [],
    }))

    let onStep: ((event: any, next: any) => Promise<unknown>) | undefined
    let startAnalysisCalled = false
    const fakeAgent = {
      session: { id: oldSession, requestHeader: () => ({ config: { provider: 'fixture', model: 'chosen-model' } }) },
      model: { current: () => ({ provider: 'fixture', model: 'chosen-model' }), select() {} },
      inject() {},
      followup() {},
      send() {},
      cancel() {},
      whenIdle: async () => {},
      ctx: {
        tools: { restrict() {}, register() { return () => {} } },
        systemPrompt: { section() { return () => {} } },
        on(event: string, listener: (event: any, next: any) => Promise<unknown>) {
          if (event === 'agent/pre-step') onStep = listener
          return () => {}
        },
      },
    }
    const fakeContext = {
      agents: {
        get: (target: string) => (target === oldSession ? fakeAgent : undefined),
        resume: async () => ({ agent: fakeAgent, dispose: async () => {} }),
        create: async () => ({ agent: fakeAgent, dispose: async () => {} }),
      },
      on: () => () => {},
      get: () => undefined,
      effect() {},
    }
    attachAppAgent(fakeContext as any, delivery)
    const originalStart = delivery.startAnalysis.bind(delivery)
    delivery.startAnalysis = async (...args) => {
      startAnalysisCalled = true
      return originalStart(...args)
    }

    const ac = new AbortController()
    const analyzePromise = delivery.analyze!(oldJob as any, oldRoot, '', ac.signal, async () => {})
    for (let i = 0; i < 40 && !onStep; i++) await new Promise(r => setTimeout(r, 10))
    assert.ok(onStep)
    ac.abort()
    await analyzePromise.catch(() => {})

    const message = { source: { kind: 'user', rpcId: 'normal-q' }, content: [{ type: 'text', text: '请问 Python 的 dict 怎么排序？' }] }
    const decision = { kind: 'enter', messages: [message] }
    const result = await onStep!({ signal: new AbortController().signal }, async () => decision)
    assert.equal(result, decision)
    assert.equal(startAnalysisCalled, false)
    assert.equal(await delivery.canResumeFromChat(oldId, context), false)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('step 4 submission_rejected exposes deployment_error and instructs AI not to speculate on runtime startup', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-rejected-qa-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const context = contexts.applicationContextId!
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    const id = 'd8f86cd1-1f7d-4771-a96b-37e1b62c8828'
    const session = '58f5cbf4-db2a-4e02-970d-21bf73b3baed'
    const root = join(home, 'opc', 'apps', identityHash(contexts.current!), id)
    const rejectionError = '平台检测到已绑定的数据资源（如数据库）连接目标与线上已确认版本不一致，已拦截本次发布。修改配置表单无法解决此问题，请联系运维或平台管理员核对资源配置与线上版本记录后再发布。（原始错误：a data resource target changed after confirmation; reconcile the resource before deployment）'
    const job = {
      id,
      name: 'giftfolio-dash',
      slug: 'giftfolio-dash',
      status: 'ready',
      deliveryMode: 'update',
      port: 8080,
      analysisSessionId: session,
      deploymentProgress: { phase: 'submission_rejected' },
      error: rejectionError,
      events: [],
      modelSelection: { provider: 'fixture', model: 'chosen-model' },
      proposal: {
        contract: {
          configs: [{ key: 'APP_PORT', description: '监听端口', required: true, secret: false, default_value: '8080' }],
          storage_mounts: [],
        },
      },
    }
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'job.json'), JSON.stringify(job))

    const review = await delivery.getConfigReviewContext(id, context)
    assert.deepEqual(review, {
      name: 'giftfolio-dash',
      slug: 'giftfolio-dash',
      mode: 'update',
      port: 8080,
      configs: [{ key: 'APP_PORT', description: '监听端口', required: true, secret: false, resource_key: undefined, default_value: '8080' }],
      storage_mounts: [],
      deployment_progress: { phase: 'submission_rejected' },
      deployment_error: rejectionError,
    })

    let promptProvider: (() => string) | undefined
    let onStep: ((event: any, next: any) => Promise<unknown>) | undefined
    let startAnalysisCalled = false
    const fakeAgent = {
      session: { id: session, requestHeader: () => ({ config: { provider: 'fixture', model: 'chosen-model' } }) },
      model: { current: () => ({ provider: 'fixture', model: 'chosen-model' }), select() {} },
      inject() {},
      followup() {},
      send() {},
      cancel() {},
      whenIdle: async () => {},
      ctx: {
        tools: { restrict() {}, register() { return () => {} } },
        systemPrompt: { section(spec: { text: () => string }) { promptProvider = spec.text; return () => {} } },
        on(event: string, listener: (event: any, next: any) => Promise<unknown>) {
          if (event === 'agent/pre-step') onStep = listener
          return () => {}
        },
      },
    }
    const fakeContext = {
      agents: {
        get: (target: string) => (target === session ? fakeAgent : undefined),
        resume: async () => ({ agent: fakeAgent, dispose: async () => {} }),
        create: async () => ({ agent: fakeAgent, dispose: async () => {} }),
      },
      on: () => () => {},
      get: () => undefined,
      effect() {},
    }
    attachAppAgent(fakeContext as any, delivery)
    delivery.startAnalysis = async () => {
      startAnalysisCalled = true
      throw new Error('should not restart analysis for submission_rejected Q&A')
    }

    await assert.rejects(() => delivery.analyze!(job as any, root, '', new AbortController().signal, async () => {}), /尚未提交/)
    assert.ok(onStep)
    assert.ok(promptProvider)

    const message = { source: { kind: 'user', rpcId: 'step4-qa' }, content: [{ type: 'text', text: '为何第四步一直报错？' }] }
    const decision = { kind: 'enter', messages: [message] }
    const result = await onStep!({ signal: new AbortController().signal }, async () => decision)
    assert.equal(result, decision)
    assert.equal(startAnalysisCalled, false)
    const prompt = promptProvider!()
    assert.match(prompt, /提交阶段/)
    assert.match(prompt, /deployment_error/)
    assert.match(prompt, /数据资源/)
    assert.ok(prompt.includes(rejectionError))
    assert.doesNotMatch(prompt, /协助用户核对当前应用的第 3 步部署配置/)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('opc_delivery_inspect read_failed explains missing failed revision instead of Invalid revision', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-read-failed-msg-'))
  try {
    const contexts = new ContextStore()
    contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
    const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
    const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
    const runInspect = async (jobOverrides: Record<string, unknown>) => {
      const id = 'd8f86cd1-1f7d-4771-a96b-37e1b62c8829'
      const session = '58f5cbf4-db2a-4e02-970d-21bf73b3baee'
      const root = join(home, 'opc', 'apps', identityHash(contexts.current!), id)
      await mkdir(root, { recursive: true })
      const job = {
        id,
        name: 'giftfolio-dash',
        slug: 'giftfolio-dash',
        url: 'https://giftfolio-dash.example.test',
        status: 'analyzing',
        port: 8080,
        analysisSessionId: session,
        events: [],
        modelSelection: { provider: 'fixture', model: 'chosen-model' },
        ...jobOverrides,
      }
      await writeFile(join(root, 'job.json'), JSON.stringify(job))
      const tools = new Map<string, any>()
      let capturedError: unknown
      const fakeAgent = {
        session: { id: session, requestHeader: () => ({ config: { provider: 'fixture', model: 'chosen-model' } }) },
        model: { current: () => ({ provider: 'fixture', model: 'chosen-model' }), select() {} },
        inject() {},
        followup() {},
        send() {},
        cancel() {},
        whenIdle: async () => {
          const inspect = tools.get('opc_delivery_inspect')
          assert.ok(inspect)
          try {
            await inspect.execute({ action: 'read_failed', path: '@deployment/logs' })
          } catch (error) {
            capturedError = error
          }
        },
        ctx: {
          tools: {
            restrict() {},
            register(tool: any) {
              tools.set(tool.name, tool)
              return () => { tools.delete(tool.name) }
            },
          },
          systemPrompt: { section() { return () => {} } },
          on() { return () => {} },
        },
      }
      const fakeContext = {
        agents: {
          get: (target: string) => (target === session ? fakeAgent : undefined),
          resume: async () => ({ agent: fakeAgent, dispose: async () => {} }),
          create: async () => ({ agent: fakeAgent, dispose: async () => {} }),
        },
        on: () => () => {},
        get: () => undefined,
        effect() {},
      }
      attachAppAgent(fakeContext as any, delivery)
      await assert.rejects(() => delivery.analyze!(job as any, root, '', new AbortController().signal, async () => {}), /尚未提交/)
      return capturedError instanceof Error ? capturedError.message : String(capturedError)
    }

    const noRevisionError = await runInspect({ error: '平台拦截发布' })
    assert.match(noRevisionError, /没有已落盘的失败部署制品或日志/)
    assert.match(noRevisionError, /平台拦截发布/)
    assert.doesNotMatch(noRevisionError, /Invalid revision/)

    const rejectedError = await runInspect({
      revision: 'a'.repeat(32),
      deploymentProgress: { phase: 'submission_rejected' },
      error: '资源目标变更',
    })
    assert.match(rejectedError, /提交阶段即被平台拦截/)
    assert.match(rejectedError, /资源目标变更/)
    assert.doesNotMatch(rejectedError, /Invalid revision/)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
