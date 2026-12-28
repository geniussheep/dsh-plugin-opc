import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'
import { OpcError } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'
import { registerTools } from '../src/host/tools.ts'
import { KnowledgeToolFailures } from '../src/host/knowledge-tool-failures.ts'

test('a body-read authorization failure ends the knowledge turn and blocks further calls', async () => {
  const tools = new Map<string, ToolDefinition>()
  const agent = { session: { id: 'session', snapshotEvents: () => [] } }
  let turnStart = 1
  let beforeStep: ((payload: { agent: typeof agent }, next: () => Promise<unknown>) => Promise<unknown>) | undefined
  const ctx = {
    agents: { turnBoundaryOf: () => ({ openTurnStartSeq: turnStart }) },
    on: (_event: string, listener: typeof beforeStep) => { beforeStep = listener },
    effect: (effect: () => void) => effect(),
    tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
  } as unknown as Context
  let reads = 0
  let searches = 0
  const core = {
    auth: { contexts: { epoch: 1 } },
    scopes: { begin() {}, end() {} },
    async read() {
      reads++
      throw new OpcError('UPSTREAM_AUTH_REJECTED', undefined, 'request-42')
    },
    async search() { searches++; return { results: [] } },
  } as unknown as OpcCore
  registerTools(ctx, core)
  const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
  const read = tools.get('opc_knowledge_read')!
  const search = tools.get('opc_knowledge_search')!
  assert.ok(beforeStep)
  const expectAuthFailure = /知识库正文读取失败.*UPSTREAM_AUTH_REJECTED.*request-42/
  await assert.rejects(read.execute({ knowledge_id: 'doc' }, exec), expectAuthFailure)
  await assert.rejects(search.execute({ query: 'other keywords' }, exec), expectAuthFailure)
  await assert.rejects(beforeStep({ agent }, async () => 'next model step'), expectAuthFailure)
  assert.equal(reads, 1)
  assert.equal(searches, 0)

  turnStart++
  assert.equal(await beforeStep({ agent }, async () => 'next model step'), 'next model step')
  assert.equal(await search.execute({ query: 'new question' }, exec), '{"results":[],"total":0}')
})

test('reports the platform retry count and resets on a new turn', async () => {
  const failures = new KnowledgeToolFailures()
  const signal = new AbortController().signal
  const agent = {}
  await assert.rejects(failures.run(agent, '1', '知识库搜索', signal, async () => {
    throw new OpcError('UPSTREAM_TIMEOUT', undefined, 'request-xyz', 3)
  }), /UPSTREAM_TIMEOUT.*网络重试 3 次.*request-xyz/)
  assert.throws(() => failures.assertActive(agent, '1'), { code: 'UPSTREAM_TIMEOUT' })
  assert.doesNotThrow(() => failures.assertActive(agent, '2'))
  assert.doesNotThrow(() => failures.assertActive({}, '1'))
})

test('SCOPE_MISMATCH on opc_knowledge_read does not abort the turn and allows subsequent opc_knowledge_search', async () => {
  const tools = new Map<string, ToolDefinition>()
  const agent = { session: { id: 'session', snapshotEvents: () => [] } }
  let beforeStep: ((payload: { agent: typeof agent }, next: () => Promise<unknown>) => Promise<unknown>) | undefined
  const ctx = {
    agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 1 }) },
    on: (_event: string, listener: typeof beforeStep) => { beforeStep = listener },
    effect: (effect: () => void) => effect(),
    tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
  } as unknown as Context
  const core = {
    auth: { contexts: { epoch: 1 } },
    scopes: { begin() {}, end() {} },
    async read() {
      throw new OpcError('SCOPE_MISMATCH')
    },
    async search() {
      return { results: [{ id: 'doc-1', title: '奖惩制度' }] }
    },
  } as unknown as OpcCore
  registerTools(ctx, core)
  const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
  const read = tools.get('opc_knowledge_read')!
  const search = tools.get('opc_knowledge_search')!
  assert.ok(beforeStep)

  await assert.rejects(read.execute({ knowledge_id: 'kb-id-instead-of-doc' }, exec), /SCOPE_MISMATCH/)
  assert.equal(await beforeStep({ agent }, async () => 'next model step'), 'next model step')
  assert.equal(await search.execute({ query: '忘记打卡' }, exec), '{"results":[{"id":"doc-1","title":"奖惩制度"}],"total":1}')
})

test('RESOURCE_NOT_ACCESSIBLE and SPACE_FORBIDDEN do not abort the turn', async () => {
  const tools = new Map<string, ToolDefinition>()
  const agent = { session: { id: 'session', snapshotEvents: () => [] } }
  let beforeStep: ((payload: { agent: typeof agent }, next: () => Promise<unknown>) => Promise<unknown>) | undefined
  const ctx = {
    agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 1 }) },
    on: (_event: string, listener: typeof beforeStep) => { beforeStep = listener },
    effect: (effect: () => void) => effect(),
    tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
  } as unknown as Context
  let mode: 'not_accessible' | 'space_forbidden' = 'not_accessible'
  const core = {
    auth: { contexts: { epoch: 1 } },
    scopes: { begin() {}, end() {} },
    async read() {
      throw new OpcError(mode === 'not_accessible' ? 'RESOURCE_NOT_ACCESSIBLE' : 'SPACE_FORBIDDEN')
    },
    async search() {
      return { results: [{ id: 'doc-2', title: '考勤规范' }] }
    },
  } as unknown as OpcCore
  registerTools(ctx, core)
  const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
  const read = tools.get('opc_knowledge_read')!
  const search = tools.get('opc_knowledge_search')!
  assert.ok(beforeStep)

  await assert.rejects(read.execute({ knowledge_id: 'doc-denied' }, exec), /RESOURCE_NOT_ACCESSIBLE/)
  assert.equal(await beforeStep({ agent }, async () => 'next step'), 'next step')
  mode = 'space_forbidden'
  await assert.rejects(read.execute({ knowledge_id: 'doc-other-space' }, exec), /SPACE_FORBIDDEN/)
  assert.equal(await beforeStep({ agent }, async () => 'next step'), 'next step')
  assert.equal(await search.execute({ query: '考勤' }, exec), '{"results":[{"id":"doc-2","title":"考勤规范"}],"total":1}')
})

test('timeout failures block knowledge calls in the same turn without aborting agent pre-step', async () => {
  for (const code of ['UPSTREAM_TIMEOUT', 'CLIENT_NETWORK_TIMEOUT'] as const) {
    const tools = new Map<string, ToolDefinition>()
    const agent = { session: { id: `session-${code}`, snapshotEvents: () => [] } }
    let beforeStep: ((payload: { agent: typeof agent }, next: () => Promise<unknown>) => Promise<unknown>) | undefined
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 1 }) },
      on: (_event: string, listener: typeof beforeStep) => { beforeStep = listener },
      effect: (effect: () => void) => effect(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
    } as unknown as Context
    const core = {
      auth: { contexts: { epoch: 1 } },
      scopes: { begin() {}, end() {} },
      async search() { throw new OpcError(code) },
    } as unknown as OpcCore
    registerTools(ctx, core)
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    const search = tools.get('opc_knowledge_search')!
    assert.ok(beforeStep)

    await assert.rejects(search.execute({ query: 'slow' }, exec), new RegExp(code))
    await assert.rejects(search.execute({ query: 'again' }, exec), new RegExp(code))
    assert.equal(await beforeStep({ agent }, async () => 'next model step'), 'next model step')
  }
})
