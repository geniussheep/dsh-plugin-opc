import assert from 'node:assert/strict'
import test from 'node:test'
import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'
import { matchesMentionQuery } from '../src/client/mention-search.ts'
import { AuthManager, type StoredGrant } from '../src/host/auth.ts'
import { contextId } from '../src/host/context.ts'
import { OpcCore } from '../src/host/core.ts'
import { EnterprisePromptCache, attachEnterprisePrompt } from '../src/host/enterprise-prompt.ts'
import { PlatformHttp } from '../src/host/http.ts'
import { formatMcpInvokeOutput, registerTools } from '../src/host/tools.ts'

test('matchesMentionQuery matches Chinese text, full pinyin, and pinyin initials', () => {
  assert.equal(matchesMentionQuery('飞书项目 MCP 技术交付中心', ''), true)
  assert.equal(matchesMentionQuery('飞书项目 MCP 技术交付中心', 'fsxm'), true)
  assert.equal(matchesMentionQuery('飞书项目 MCP 技术交付中心', 'feishu'), true)
  assert.equal(matchesMentionQuery('研发规范库 技术中心', 'yfgf'), true)
  assert.equal(matchesMentionQuery('研发规范库 技术中心', 'yanfa'), true)
  assert.equal(matchesMentionQuery('研发规范库 技术中心', 'feishu'), false)
})

test('EnterprisePromptCache renders concise enterprise capabilities without tool schemas and respects login/logout', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', displayName: '杨羊', tenant: 'a',
    spaces: ['a'], spacesDetail: [{ id: 'a', name: '技术中心' }], generation: 1,
  } }
  const manyServices = Array.from({ length: 24 }, (_, idx) => ({
    service_id: `svc-${idx}`,
    tenant_id: 'a',
    tenant_name: '技术中心',
    name: `服务${idx}`,
    description: idx === 1 ? '' : `描述${idx}`,
    usage_instructions: idx === 1 ? '用途说明1：先查空间再查工作项' : undefined,
    tools: [{ name: `tool_${idx}`, input_schema: { type: 'object', properties: { secretSchemaMarker: { type: 'string' } } } }],
  }))
  const manyKbs = Array.from({ length: 23 }, (_, idx) => ({
    knowledge_base_id: `kb-${idx}`,
    tenant_id: 'a',
    tenant_name: '技术中心',
    name: `知识库${idx}`,
    availability: 'available',
  }))
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url) => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) {
      return Response.json({
        access_token: 'access', refresh_token: 'new', expires_in: 900,
        subject: 'alice', name: '杨羊', spaces: ['a'],
        spaces_detail: [{ id: 'a', name: '技术中心' }], tenant: 'a',
      })
    }
    if (path.endsWith('/services')) return Response.json({ data: { services: manyServices } })
    if (path.endsWith('/resources/knowledge-bases')) return Response.json({ items: manyKbs, total: manyKbs.length, complete: true, includes_shared: true })
    return Response.json({})
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})

  const core = new OpcCore(auth, process.cwd())
  const cache = new EnterprisePromptCache(core)
  assert.equal(cache.render(), '')

  await auth.restore()
  await cache.refreshNow()
  const rendered = cache.render()
  assert.match(rendered, /杨羊/)
  assert.match(rendered, /服务0/)
  assert.match(rendered, /用途说明1：先查空间再查工作项/)
  assert.match(rendered, /知识库0/)
  assert.match(rendered, /共 24 个/)
  assert.match(rendered, /共 23 个/)
  assert.equal(rendered.includes('secretSchemaMarker'), false)
  assert.equal(rendered.includes('服务20'), false)
  assert.equal(rendered.includes('知识库20'), false)

  let registeredText: (() => string) | undefined
  const fakeCtx = {
    systemPrompt: {
      getContextOrder: () => 500,
      context: (def: { text: string | (() => string) }) => {
        registeredText = typeof def.text === 'function' ? def.text : () => def.text as string
        return () => {}
      },
    },
  } as unknown as Context
  attachEnterprisePrompt(fakeCtx, core)
  assert.ok(registeredText)

  await auth.logout()
  assert.equal(cache.render(), '')
  await auth.dispose()
})

test('implicit carryover knowledge search falls back to all_spaces on zero hits while explicit @ or pin never falls back', async () => {
  const kb1 = 'kb-1'
  const kb2 = 'kb-2'
  const searchPayloads: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/resources/knowledge-bases')) {
      return Response.json({
        items: [
          { knowledge_base_id: kb1, name: '研发库', tenant_id: 'a', availability: 'available' },
          { knowledge_base_id: kb2, name: '行政库', tenant_id: 'b', availability: 'available' },
        ],
        total: 2,
        complete: true,
        includes_shared: true,
      })
    }
    if (path.endsWith('/knowledge/search')) {
      searchPayloads.push(body)
      if (body.all_spaces) {
        return Response.json({ results: [{ knowledge_id: 'doc-admin-1', knowledge_base_id: kb2, tenant_id: 'b', title: '报销流程' }] })
      }
      return Response.json({ results: [] })
    }
    if (path.endsWith('/knowledge/doc-admin-1')) {
      return Response.json({ tenant_id: 'b', source_tenant: 'b', data: { knowledge_id: 'doc-admin-1', knowledge_base_id: kb2, content: '行政报销流程正文' } })
    }
    return Response.json({})
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    const ctxId = contextId(auth.contexts.capture().context)
    const events: Array<{ type: string; data: { source: { kind: string }; content: Array<{ type: string; text: string }> } }> = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「研发库」[OPC 知识库](opc-kb:${ctxId}/a/${kb1}) 查研发` }] } },
    ]
    let openTurnStartSeq = 0
    const agent = { session: { id: 'fallback-chat', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: { request: async () => 'allowed-once' },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)

    const searchTool = tools.get('opc_knowledge_search')!
    const readTool = tools.get('opc_knowledge_read')!

    const explicitEmpty = JSON.parse(String(await searchTool.execute({ query: '报销' }, exec)))
    assert.equal(explicitEmpty.results.length, 0)
    assert.equal(explicitEmpty.fallback_all_spaces, undefined)
    assert.equal(searchPayloads.some(p => p.all_spaces === true), false)

    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '行政报销找谁' }] } })
    openTurnStartSeq = 1
    const fallbackRes = JSON.parse(String(await searchTool.execute({ query: '报销' }, exec)))
    assert.equal(fallbackRes.fallback_all_spaces, true)
    assert.equal(fallbackRes.results[0].knowledge_id, 'doc-admin-1')

    const readRes = JSON.parse(String(await readTool.execute({ knowledge_id: 'doc-admin-1' }, exec)))
    assert.equal(readRes.data.content, '行政报销流程正文')

    core.scopes.pin('fallback-chat', { tenantId: 'a', knowledgeBaseId: kb1, contextId: ctxId })
    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '再查一次报销' }] } })
    openTurnStartSeq = 2
    const pinnedCountBefore = searchPayloads.length
    const pinnedEmpty = JSON.parse(String(await searchTool.execute({ query: '报销' }, exec)))
    assert.equal(pinnedEmpty.results.length, 0)
    assert.equal(pinnedEmpty.fallback_all_spaces, undefined)
    assert.equal(searchPayloads.slice(pinnedCountBefore).some(p => p.all_spaces === true), false)
  } finally { await auth.dispose() }
})

test('formatMcpInvokeOutput preserves normal payloads and truncates oversized outputs with guidance', () => {
  const small = formatMcpInvokeOutput({ ok: true, count: 2 })
  assert.equal(small, JSON.stringify({ ok: true, count: 2 }))

  const huge = { items: Array.from({ length: 2000 }, (_, i) => ({ id: i, text: 'x'.repeat(20) })) }
  const truncated = JSON.parse(formatMcpInvokeOutput(huge, 24_000))
  assert.equal(truncated.truncated, true)
  assert.ok(truncated.original_length > 24_000)
  assert.ok(truncated.preview.length <= 24_000)
  assert.match(truncated.hint, /分页|筛选/)
})
