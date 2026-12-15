import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import LlmRuntime, { createUserMessage, LlmAdapter, ReasoningEffortId, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolExecutor from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { attachAppAgent } from '../src/host/app-agent.ts'
import { AppDelivery, type DeliveryJob } from '../src/host/app-delivery.ts'
import { ContextStore, identityHash } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'

class DeliveryAdapter extends LlmAdapter {
  requests: GenerateOptions[] = []

  async resolveModel(provider: string, model: string) {
    return { provider, id: model, name: model, reasoning: { efforts: [{ id: ReasoningEffortId('high'), name: 'High' }] } }
  }

  async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    this.requests.push(options)
    yield { type: 'block-start', index: 0, blockType: 'text' }
    if (options.messages.some(message => JSON.stringify(message.content).includes('聊聊其他事情'))) {
      yield { type: 'text-delta', index: 0, text: '一般对话' }
      yield { type: 'block-end', index: 0, block: { type: 'text', text: '一般对话' } }
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    if (options.signal) await setTimeout(30_000, undefined, { signal: options.signal })
  }
}

async function waitFor<T>(read: () => T | Promise<T>, matches: (value: T) => boolean, message: string) {
  const deadline = Date.now() + 4000
  do {
    const value = await read()
    if (matches(value)) return value
    await setTimeout(20)
  } while (Date.now() < deadline)
  assert.fail(message)
}

test('continuing a stopped delivery in the same chat uses the newly selected model and resumes the job', async t => {
  await t.test('an existing conversation reused for delivery', () => verifyChatResume(true))
  await t.test('a dedicated conversation resumes and can be reused by an upgrade', () => verifyChatResume(false))
  await t.test('the Continue button in a dedicated conversation', () => verifyChatResume(false, true))
})

async function verifyChatResume(keepCurrentSession: boolean, viaButton = false) {
  const workDir = await mkdtemp(join(tmpdir(), 'opc-chat-resume-'))
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const contextId = contexts.applicationContextId!
  const scope = contexts.captureApplication(contextId)
  const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
  const delivery = new AppDelivery(core, workDir, { read: async () => ({}), write: async () => {} })
  const ctx = new Context()
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(MemorySessionDataService)
  await ctx.plugin(SessionStore)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolExecutor)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(AgentLoop)
  const adapter = new DeliveryAdapter()
  ctx.llm.registerAdapter(['original', 'switched'], adapter)
  attachAppAgent(ctx, delivery)
  const sessionId = 'session-ad1d1fe6-86db-445d-84c2-a98f93a5c4eb' as SessionId
  const { agent, dispose } = await ctx.agents.create({ sessionId, agentOptions: { provider: 'original', model: 'first' } })
  const job: DeliveryJob = {
    id: '9f9a9830-b454-44b6-9cd6-5ed5dbd3d2fd',
    session: sessionId, analysisSessionId: sessionId, keepCurrentSession,
    name: '部署测试', slug: 'delivery-fixture', url: 'https://delivery-fixture.example.test',
    status: 'draft', events: [],
  }
  const jobRoot = join(workDir, 'opc', 'apps', identityHash(scope.context), job.id)
  const jobPath = join(jobRoot, 'job.json')
  const getJob = () => delivery.getJob(job.id, contextId)
  const readSavedJob = async () => JSON.parse(await readFile(jobPath, 'utf8')) as DeliveryJob
  const followup = (text: string) => {
    const source = { kind: 'user' as const, rpcId: 'test-input' }
    agent.followup(createUserMessage({ content: [{ type: 'text', text }], source }))
  }
  try {
    await mkdir(jobRoot, { recursive: true })
    await writeFile(jobPath, JSON.stringify(job))
    const draft = '{"fixture":{"path":"main.py","content":"retained draft"}}'
    const draftPath = join(jobRoot, 'draft_files.json')
    await delivery.startAnalysis(job.id, '', contextId, sessionId)
    await waitFor(() => adapter.requests.length, length => length === 1, 'initial delivery never reached the model')
    await writeFile(draftPath, draft)
    agent.cancel({ kind: 'user' })
    await agent.whenIdle()
    const paused = await waitFor(getJob, state => state.status === 'failed', 'stopping did not pause the delivery')
    assert.match(paused.error ?? '', /已停止 AI 分析/)

    agent.model.select({ provider: 'switched', model: 'second', reasoningEffort: ReasoningEffortId('high') })
    if (viaButton) {
      await writeFile(jobPath, JSON.stringify({ ...await readSavedJob(), modelSelection: { provider: 'original', model: 'first' } }))
      await delivery.startAnalysis(job.id, '', contextId, sessionId, { mode: 'resume' })
    }
    else followup('继续')
    await waitFor(() => adapter.requests.length, length => length === 2, 'continuing never reached the model')
    const resumed = await getJob()
    assert.equal(resumed.status, 'analyzing', 'the delivery panel still receives a paused job while the chat is running')
    assert.equal(resumed.analysisChatActive, true)
    assert.equal(resumed.error, undefined)
    assert.equal(resumed.analysisSessionId, sessionId)
    const request = adapter.requests[1]!
    assert.equal(request.provider, 'switched')
    assert.equal(request.model, 'second')
    assert.equal(request.reasoningEffort, 'high')
    assert.ok(request.tools?.some(tool => tool.name === 'opc_delivery_inspect'))
    if (!viaButton) assert.match((await readSavedJob()).feedbackHistory ?? '', /继续/)
    assert.equal(await readFile(draftPath, 'utf8'), draft)

    agent.cancel({ kind: 'user' })
    await agent.whenIdle()
    await waitFor(getJob, state => state.status === 'failed', 'stopping resumed delivery did not pause it')
    if (keepCurrentSession) {
      followup('聊聊其他事情')
      await agent.whenIdle()
      assert.equal((await getJob()).status, 'failed')
      assert.equal(adapter.requests[2]?.provider, 'switched')
      assert.ok(!adapter.requests[2]?.tools?.some(tool => tool.name === 'opc_delivery_inspect'))
    }
    if (!keepCurrentSession && !viaButton) {
      const upgrade: DeliveryJob = {
        ...job, id: 'b9eb142a-ed3f-44d2-9169-2e9ef9d9934c', status: 'analyzing',
        upgrade: true, deliveryMode: 'update', events: [],
      }
      delivery.platform = async () => ({ current_version: 1 })
      const run = async (attempt: DeliveryJob, count: number, whileRunning?: () => Promise<void>) => {
        const controller = new AbortController()
        const outcome = delivery.analyze!(attempt, jobRoot, '', controller.signal,
          async id => assert.equal(id, sessionId)).catch(error => error)
        try {
          const observed = await Promise.race([
            outcome,
            waitFor(() => adapter.requests.length, length => length === count, 'delivery did not reach model'),
          ])
          if (observed instanceof Error) throw observed
          const tools = adapter.requests[count - 1]?.tools ?? []
          assert.equal(tools.filter(tool => tool.name === 'opc_delivery_observe').length, 1)
          const draft = tools.find(tool => tool.name === 'opc_delivery_submit_draft')
          assert.equal(Boolean(draft?.parameters.properties?.inherit), Boolean(attempt.upgrade))
          await whileRunning?.()
        } finally {
          controller.abort()
          await outcome
        }
      }
      await run(upgrade, 3, async () => {
        await assert.rejects(delivery.analyze!({ ...job, status: 'analyzing' }, jobRoot, '',
          AbortSignal.timeout(2000), async () => assert.fail('the older job took over')), /此会话正在处理/)
      })
      await run(upgrade, 4)
      await run({ ...job, status: 'analyzing' }, 5)
    }
  } finally {
    await delivery.cancelAnalysis(job.id, contextId).catch(() => {})
    await dispose()
    await rm(workDir, { recursive: true, force: true })
  }
}

test('the linked upgrade uses the current attempt receipt even when the local job still shows building', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-linked-attempt-'))
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const contextId = contexts.applicationContextId!
  const scope = contexts.captureApplication(contextId)
  const core = Object.assign(new EventEmitter(), { auth: { contexts } }) as unknown as OpcCore
  const delivery = new AppDelivery(core, home, { read: async () => ({}), write: async () => {} })
  const session = 'session-fc1d1fe6-86db-445d-84c2-a98f93a5c4eb'
  const job: DeliveryJob = {
    id: 'af9a9830-b454-44b6-9cd6-5ed5dbd3d2fd',
    session, analysisSessionId: session, name: '更新测试', slug: 'delivery-fixture',
    url: 'https://delivery-fixture.example.test', status: 'building', events: [],
    requestId: 'attempt-2', upgrade: true, version: 2, deploymentProgress: { phase: 'building' },
  }
  const root = join(home, 'opc', 'apps', identityHash(scope.context), job.id)
  const path = join(root, 'job.json')
  const queries: string[] = []
  let receipt = {
    request_id: 'attempt-2', version: 2, published_version: 0, status: 'building',
    progress: { phase: 'building', active_version: 1 },
  }
  delivery.platform = async route => {
    queries.push(route)
    return receipt
  }
  try {
    await mkdir(root, { recursive: true })
    await writeFile(path, JSON.stringify(job))
    const getLinked = () => delivery.getJobByAnalysisSession(session, contextId)
    assert.equal((await getLinked())?.deploymentProgress?.phase, 'building')
    receipt = {
      ...receipt, published_version: 2, status: 'running',
      progress: { phase: 'succeeded', active_version: 2 },
    }
    assert.equal((await getLinked())?.deploymentProgress?.phase, 'succeeded')
    receipt = { ...receipt, request_id: 'other-attempt' }
    assert.equal((await getLinked())?.deploymentProgress?.phase, 'building')
    assert.deepEqual(queries, Array(3).fill('/delivery-fixture/requests/attempt-2'))
    assert.equal(await readFile(path, 'utf8'), JSON.stringify(job))
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
