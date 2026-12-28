import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AuthManager, type StoredGrant } from '../src/host/auth.ts'
import { PlatformHttp } from '../src/host/http.ts'
import { McpBridge } from '../src/host/mcp.ts'
import { callDirectMcp, closeDirectMcpClients } from '../src/host/mcp-direct.ts'
import { buildSchemaTemplate } from '../src/client/McpServiceDetail.tsx'
import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'
import { OpcCore } from '../src/host/core.ts'
import { contextId } from '../src/host/context.ts'
import { mcpMountName } from '../src/host/mcp-mount.ts'
import { registerTools } from '../src/host/tools.ts'

async function setup(resourceErrorCode?: string) {
  const calls: { path: string; body: Record<string, unknown> }[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a', 'b'], generation: 1 } }
  const http = new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname, body = JSON.parse(String(init?.body ?? '{}'))
    calls.push({ path, body })
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a', 'b'], tenant: 'a' })
    if (resourceErrorCode) return Response.json({ error: { code: resourceErrorCode } }, { status: 403 })
    if (path.endsWith('/invoke')) return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    if (path.endsWith('/decision')) return Response.json({ success: true, data: { invocation: { invocation_id: 'inv1', status: 'executing' } } })
    return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'succeeded', result: { answer: 42 } } })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  return { auth, calls, mcp: new McpBridge(auth, { pollMs: 1, timeoutMs: 1000 }) }
}

test('the Platform directory routes Holo directly with the Work bearer and other MCPs without it', async () => {
  const endpoint = 'https://gateway.example/mcp-gateway/online/holo/mcp'
  const external = 'https://tools.example/mcp'
  const calls: string[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1,
  } }
  const service = (service_id: string, url: string, work_bearer: boolean) => ({
    service_id, tenant_id: 'a', tools: ['search_tables'], connection: { url, transport_type: 'http-streamable', work_bearer },
  })
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async url => {
    const requested = new URL(String(url))
    if (requested.pathname.endsWith('/refresh')) return Response.json({ access_token: 'work-token', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    calls.push(requested.pathname)
    assert.equal(requested.pathname, '/integration/v1/mcp/services')
    assert.equal(requested.searchParams.get('include_connection'), 'true')
    return Response.json({ direct_mcp: true, data: { services: [service('holo', endpoint, true), service('external', external, false), { service_id: 'stdio', tenant_id: 'a', tools: ['search_tables'] }] } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 1000 }, () => core.listMcpServices(), async (url, init) => {
      const req = new Request(url, init)
      assert.ok(req.url === endpoint || req.url === external)
      assert.equal(req.redirect, 'error')
      assert.equal(req.headers.get('authorization'), req.url === endpoint ? 'Bearer work-token' : null)
      assert.equal(req.headers.get('employee_id'), null)
      assert.equal(req.headers.get('user_mobile'), null)
      const rpc = await req.json() as { id: number; method: string; params: { name: string; arguments: unknown } }
      calls.push(rpc.method)
      if (rpc.method === 'server/discover') return Response.json({ jsonrpc: '2.0', id: rpc.id, result: {
        resultType: 'complete', supportedVersions: ['2026-07-28'], capabilities: { tools: {} },
        _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'test', version: '1' } }, ttlMs: 60000, cacheScope: 'private',
      } })
      assert.equal(rpc.method, 'tools/call')
      assert.equal(rpc.params.name, 'search_tables')
      assert.deepEqual(rpc.params.arguments, { keyword: 'a&b' })
      assert.equal(req.headers.get('MCP-Protocol-Version'), '2026-07-28')
      assert.equal(req.headers.get('Mcp-Method'), 'tools/call')
      assert.equal(req.headers.get('Mcp-Name'), 'search_tables')
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resultType: 'complete', content: [{ type: 'text', text: 'ok' }] } })
    })
    const approve = async () => { throw new Error('direct MCP must not enter managed approval') }
    const input = { toolName: 'search_tables', arguments: { keyword: 'a&b' } }
    assert.deepEqual((await mcp.invoke({ ...input, serviceId: 'holo' }, approve) as { content: unknown }).content, [{ type: 'text', text: 'ok' }])
    assert.deepEqual((await mcp.invoke({ ...input, serviceId: 'external' }, approve) as { content: unknown }).content, [{ type: 'text', text: 'ok' }])
    await assert.rejects(mcp.invoke({ ...input, serviceId: 'stdio' }, approve), { code: 'MCP_DIRECT_UNAVAILABLE' })
    await assert.rejects(mcp.invoke({ ...input, serviceId: 'unknown' }, approve), { code: 'MCP_SERVICE_NOT_FOUND' })
    await assert.rejects(mcp.invoke({ ...input, serviceId: 'holo', toolName: 'not-listed' }, approve), { code: 'MCP_TOOL_NOT_FOUND' })
    assert.deepEqual(calls, ['/integration/v1/mcp/services', 'server/discover', 'tools/call', 'server/discover', 'tools/call'])
  } finally { await auth.dispose() }
})

test('a catalog SSE endpoint uses its event stream and POST message URL directly', async () => {
  const endpoint = 'https://gateway.example/mcp-gateway/online/legacy/sse'
  const messageUrl = 'https://gateway.example/mcp-gateway/online/legacy/message?sessionId=fixture'
  const methods: string[] = []
  const encoder = new TextEncoder()
  let stream: ReadableStreamDefaultController<Uint8Array> | undefined
  const fetcher: typeof fetch = async (url, init) => {
    const request = new Request(url, init)
    assert.equal(request.headers.get('authorization'), 'Bearer work-token')
    if (request.method === 'GET') {
      assert.equal(request.url, endpoint)
      return new Response(new ReadableStream<Uint8Array>({ start(controller) {
        stream = controller
        controller.enqueue(encoder.encode('event: endpoint\ndata: /mcp-gateway/online/legacy/message?sessionId=fixture\n\n'))
        request.signal.addEventListener('abort', () => controller.close(), { once: true })
      } }), { headers: { 'content-type': 'text/event-stream' } })
    }
    assert.equal(request.url, messageUrl)
    const rpc = await request.json() as { id?: number; method: string }
    methods.push(rpc.method)
    if (rpc.id !== undefined) {
      const result = rpc.method === 'initialize'
        ? { protocolVersion: '2025-06-18', serverInfo: { name: 'fixture', version: '1' }, capabilities: { tools: {} } }
        : { content: [{ type: 'text', text: 'legacy result' }] }
      stream?.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result })}\n\n`))
    }
    return new Response(null, { status: 202 })
  }
  const result = await callDirectMcp({ url: endpoint, transport_type: 'sse' }, 'lookup', {}, 'work-token', AbortSignal.timeout(1000), fetcher) as { content: unknown }
  assert.deepEqual(result.content, [{ type: 'text', text: 'legacy result' }])
  assert.deepEqual(methods, ['initialize', 'notifications/initialized', 'tools/call'])
})

test('a system administrator resource denial explains which account to use', async () => {
  const { auth, mcp } = await setup('SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED')
  try {
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'read' }, async () => 'unavailable'), {
      code: 'SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED',
      message: /全局管理员.*日常账号/,
    })
  } finally {
    await auth.dispose()
  }
})

test('chat MCP resolves the selected service and its mount alias before forwarding', async () => {
  const id = 'hologres-service'
  const other = 'other-service'
  const calls: Record<string, unknown>[] = []
  const decisions: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/services')) return Response.json({ data: { services: [
      { service_id: id, name: 'Hologres', tenant_id: 'b', tools: [{ name: 'search_tables', input_schema: { type: 'object' } }, 'write'] },
      { service_id: other, name: 'Other', tenant_id: 'a', tools: ['search_tables'] },
    ] } })
    if (path.endsWith('/decision')) { decisions.push(body); return Response.json({ data: { invocation_id: 'inv', status: 'denied' } }) }
    assert.ok(path.endsWith('/invoke'))
    calls.push(body)
    if (body.service_id !== id || body.tenant_id !== 'b') return Response.json({ error: { code: 1003 } }, { status: 404 })
    if (body.tool_name === 'write') return Response.json({ data: { invocation_id: 'inv', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    return Response.json({ result: { tables: [] } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    let prompt = ''
    let approvals = 0
    const agent = { session: { id: 'chat', snapshotEvents: () => [null, {
      type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: prompt }] },
    }] } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 1 }) }, on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: { request: async () => { approvals++; return 'rejected' } },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)
    const invoke = tools.get('opc_mcp_invoke')!
    const catalog = tools.get('opc_mcp_list_tools')!

    const alias = mcpMountName(id)
    const args = { tool_name: 'search_tables', arguments: { keyword: '产品' } }
    assert.deepEqual(JSON.parse(String(await invoke.execute({ ...args, service_id: alias }, exec))), { tables: [] })
    assert.equal(calls[0].service_id, id)
    assert.equal(calls[0].tenant_id, 'b')
    await assert.rejects(invoke.execute({ ...args, service_id: 'opc-ffffffffffffffff' }, exec), { code: 'MCP_SERVICE_NOT_FOUND' })
    await assert.rejects(invoke.execute({ ...args, service_id: alias, tenant_id: 'a' }, exec), { code: 'MCP_SERVICE_NOT_FOUND' })
    assert.equal(calls.length, 1)

    const context = contextId(auth.contexts.capture().context)
    prompt = `@「Hologres」[OPC MCP](opc-mcp:${context}/b/${id}) 查询表`
    const view = JSON.parse(String(await catalog.execute({}, exec)))
    assert.equal(view.service_id, id)
    assert.equal(view.tenant_id, 'b')
    assert.equal(view.tools[0].name, 'search_tables')
    const viewByName = JSON.parse(String(await catalog.execute({ service_id: 'Hologres' }, exec)))
    assert.equal(viewByName.service_id, id)
    const viewByFuzzy = JSON.parse(String(await catalog.execute({ service_id: 'Holo gres' }, exec)))
    assert.equal(viewByFuzzy.service_id, id)
    await assert.rejects(invoke.execute({ ...args, service_id: 'Other' }, exec), { code: 'MCP_SCOPE_MISMATCH' })
    await invoke.execute(args, exec)
    await assert.rejects(invoke.execute({ ...args, service_id: other }, exec), { code: 'MCP_SCOPE_MISMATCH' })
    await assert.rejects(invoke.execute({ ...args, tenant_id: 'a' }, exec), { code: 'MCP_SCOPE_MISMATCH' })
    assert.equal(calls.length, 2)
    await assert.rejects(invoke.execute({ tool_name: 'write' }, exec), { code: 'MCP_INVOCATION_DENIED' })
    assert.equal(approvals, 1)
    assert.deepEqual(decisions.map(item => item.decision), ['deny'])
    auth.switchTenant('b')
    assert.deepEqual(JSON.parse(String(await invoke.execute(args, exec))), { tables: [] })
    assert.equal(calls.length, 4)
    prompt = `@「Hologres」[OPC MCP](opc-mcp:${context}/denied/${id}) 查询表`
    await assert.rejects(invoke.execute(args, exec), { code: 'SPACE_FORBIDDEN' })
    assert.equal(calls.length, 4)
  } finally { await auth.dispose() }
})

test('MCP reports a platform 1003 as a service or invocation lookup failure', async () => {
  const { auth, mcp } = await setup('1003')
  try {
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'read' }, async () => 'unavailable'), {
      code: '1003', message: /找不到.*MCP.*1003/,
    })
  } finally { await auth.dispose() }
})

test('approval sends authoritative digest and policy then polls result', async () => {
  const { auth, calls, mcp } = await setup()
  assert.deepEqual(await mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'allowed-once'), { answer: 42 })
  assert.deepEqual(calls.find(c => c.path.endsWith('/decision'))?.body, { decision: 'approve', args_digest: 'digest', policy_version: 'v1' })
  assert.equal(calls.filter(c => c.path.endsWith('/invoke')).length, 1)
  await auth.dispose()
})
test('space switch or unavailable approver never sends decision', async () => {
  for (const change of [true, false]) {
    const { auth, calls, mcp } = await setup()
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => {
      if (change) auth.switchTenant('b')
      return change ? 'allowed-once' : 'unavailable'
    }), { code: 'INVOCATION_UNKNOWN_OUTCOME' })
    assert.equal(calls.some(c => c.path.endsWith('/decision')), false)
    await auth.dispose()
  }
})
test('rejected approval submits deny exactly once', async () => {
  const { auth, calls, mcp } = await setup()
  await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'rejected'), { code: 'MCP_INVOCATION_DENIED' })
  assert.equal(calls.filter(c => c.path.endsWith('/decision')).length, 1)
  assert.equal(calls.find(c => c.path.endsWith('/decision'))?.body.decision, 'deny')
  await auth.dispose()
})

test('buildSchemaTemplate generates editable JSON defaults from tool inputSchema', () => {
  assert.equal(buildSchemaTemplate(undefined), '{}')
  assert.equal(buildSchemaTemplate({ type: 'object', properties: {} }), '{}')
  assert.deepEqual(
    JSON.parse(buildSchemaTemplate({
      type: 'object',
      properties: {
        order_id: { type: 'string', description: '订单编号' },
        page: { type: 'integer', default: 1 },
        status: { type: 'string', enum: ['open', 'closed'] },
        keyword: { type: 'string', examples: ['SUP-001'] },
        dry_run: { type: 'boolean' },
        tags: { type: 'array' },
        filter: {
          type: 'object',
          properties: {
            limit: { type: 'number' },
          },
        },
      },
    })),
    {
      order_id: '',
      page: 1,
      status: 'open',
      keyword: 'SUP-001',
      dry_run: false,
      tags: [],
      filter: { limit: 0 },
    },
  )
})

test('chat MCP reuses latest @ mention across turns, parses opc-mcp ref in service_id, and auto-approves under never policy', async () => {
  const id = 'da8f1272-f6f7-428d-bc60-58497d1726ff'
  const other = '11111111-2222-3333-4444-555555555555'
  const calls: Record<string, unknown>[] = []
  const decisions: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/services')) return Response.json({ data: { services: [
      { service_id: id, name: 'Feishu', tenant_id: 'b', tools: [{ name: 'search_tables', input_schema: { type: 'object' } }, 'write'] },
      { service_id: other, name: 'Other', tenant_id: 'a', tools: ['search_tables'] },
    ] } })
    if (path.endsWith('/decision')) {
      decisions.push(body)
      return Response.json({ data: { invocation_id: 'inv', status: body.decision === 'approve' ? 'succeeded' : 'denied', result: { ok: true } } })
    }
    assert.ok(path.endsWith('/invoke'))
    calls.push(body)
    if (body.tool_name === 'write') return Response.json({ data: { invocation_id: 'inv', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    return Response.json({ result: { ok: true } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    let approvals = 0
    const approvalReasons: string[] = []
    let overridePolicy: 'ask' | 'never' | undefined = 'never'
    let configPolicy: 'ask' | 'never' = 'ask'
    const ctxId = contextId(auth.contexts.capture().context)
    const events: Array<{ type: string; data: { source: { kind: string }; content: Array<{ type: string; text: string }> } }> = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「飞书项目 MCP」[OPC MCP](opc-mcp:${ctxId}/b/${id}) 你能做什么` }] } },
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '那你列一下还有多少需求未完成' }] } },
    ]
    let openTurnStartSeq = 1
    const agent = { session: { id: 'chat', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: {
        get config() { return { policy: configPolicy } },
        overrideOf: () => overridePolicy,
        request: async (req: { reason?: string }) => {
          approvals++
          if (req?.reason) approvalReasons.push(req.reason)
          return 'rejected'
        },
      },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)
    const invoke = tools.get('opc_mcp_invoke')!
    const catalog = tools.get('opc_mcp_list_tools')!

    const listed = JSON.parse(String(await catalog.execute({}, exec)))
    assert.equal(listed.service_id, id)
    assert.equal(listed.tenant_id, 'b')

    assert.deepEqual(JSON.parse(String(await invoke.execute({ tool_name: 'search_tables', arguments: {} }, exec))), { ok: true })
    assert.equal(calls.at(-1)?.service_id, id)
    assert.equal(calls.at(-1)?.tenant_id, 'b')

    assert.deepEqual(JSON.parse(String(await invoke.execute({ tool_name: 'write', arguments: {} }, exec))), { ok: true })
    assert.equal(approvals, 0)
    assert.equal(decisions.at(-1)?.decision, 'approve')

    overridePolicy = undefined
    configPolicy = 'never'
    assert.deepEqual(JSON.parse(String(await invoke.execute({ tool_name: 'write', arguments: {} }, exec))), { ok: true })
    assert.equal(approvals, 0)

    overridePolicy = 'ask'
    configPolicy = 'ask'
    await assert.rejects(invoke.execute({ tool_name: 'write', arguments: {} }, exec), { code: 'MCP_INVOCATION_DENIED' })
    assert.equal(approvals, 1)
    assert.equal(approvalReasons.at(-1), '企业 MCP 服务 Feishu 的工具 write 需要审批')
    assert.equal(decisions.at(-1)?.decision, 'deny')

    await assert.rejects(invoke.execute({ service_id: id, tool_name: 'write', arguments: {} }, exec), { code: 'MCP_INVOCATION_DENIED' })
    assert.equal(approvals, 2)
    assert.equal(approvalReasons.at(-1), '企业 MCP 服务 Feishu 的工具 write 需要审批')

    assert.deepEqual(JSON.parse(String(await invoke.execute({ service_id: `opc-mcp:${ctxId}/b/${id}`, tool_name: 'search_tables', arguments: {} }, exec))), { ok: true })
    assert.equal(calls.at(-1)?.service_id, id)
    assert.equal(calls.at(-1)?.tenant_id, 'b')

    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「Other」[OPC MCP](opc-mcp:${ctxId}/a/${other}) 查一下` }] } })
    openTurnStartSeq = 2
    const switchedTurn = JSON.parse(String(await catalog.execute({}, exec)))
    assert.equal(switchedTurn.service_id, other)
    assert.equal(switchedTurn.tenant_id, 'a')

    auth.switchTenant('b')
    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '继续查一下' }] } })
    openTurnStartSeq = 3
    await assert.rejects(invoke.execute({ tool_name: 'search_tables', arguments: {} }, exec), { code: 'MCP_SERVICE_REQUIRED' })
  } finally { await auth.dispose() }
})

test('MCP list_services, name matching, multi-MCP tool_name routing, list_tools filter, arg summary, and localized errors', async () => {
  const feishuId = '11111111-1111-1111-1111-111111111111'
  const holoId = '22222222-2222-2222-2222-222222222222'
  const holo2Id = '33333333-3333-3333-3333-333333333333'
  const calls: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/services')) return Response.json({ data: { services: [
      { service_id: feishuId, name: '飞书项目 MCP', description: '项目管理', usage_instructions: '先查空间再按 MQL 查询工作项', tenant_id: 'b', tools: [{ name: 'feishu_mql', input_schema: { type: 'object' } }, { name: 'shared_ping', input_schema: { type: 'object' } }, { name: 'write', input_schema: { type: 'object' } }] },
      { service_id: holoId, name: 'Hologres 数仓', description: '数仓查询', tenant_id: 'a', tools: [{ name: 'hologres_sql', input_schema: { type: 'object' } }, { name: 'shared_ping', input_schema: { type: 'object' } }] },
      { service_id: holo2Id, name: 'Hologres 备份仓', description: '备份查询', tenant_id: 'b', tools: [{ name: 'hologres_backup_sql', input_schema: { type: 'object' } }] },
    ] } })
    if (path.endsWith('/decision')) return Response.json({ data: { invocation_id: 'inv', status: 'denied' } })
    assert.ok(path.endsWith('/invoke'))
    calls.push(body)
    if (body.tool_name === 'write') return Response.json({ data: { invocation_id: 'inv', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    if (body.tool_name === 'timeout_tool') throw new Error('network down')
    return Response.json({ result: { ok: true, service: body.service_id } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    const approvalReasons: string[] = []
    const ctxId = contextId(auth.contexts.capture().context)
    const events: Array<{ type: string; data: { source: { kind: string }; content: Array<{ type: string; text: string }> } }> = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「飞书项目 MCP」[OPC MCP](opc-mcp:${ctxId}/b/${feishuId}) 查飞书` }] } },
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「Hologres 数仓」[OPC MCP](opc-mcp:${ctxId}/a/${holoId}) 查数仓` }] } },
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '继续帮我用飞书查一下' }] } },
    ]
    const agent = { session: { id: 'chat', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 2 }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: {
        overrideOf: () => 'ask',
        request: async (req: { reason?: string }) => {
          if (req?.reason) approvalReasons.push(req.reason)
          return 'rejected'
        },
      },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)

    const listServices = tools.get('opc_mcp_list_services')
    assert.ok(listServices)
    const allServices = JSON.parse(String(await listServices.execute({}, exec)))
    assert.equal(allServices.services.length, 3)
    assert.equal(allServices.services[0].tool_count, 3)
    assert.equal(allServices.services[0].usage_instructions, '先查空间再按 MQL 查询工作项')
    assert.equal(allServices.services[0].tools, undefined)

    const filteredByUsage = JSON.parse(String(await listServices.execute({ query: 'MQL' }, exec)))
    assert.equal(filteredByUsage.services.length, 1)
    assert.equal(filteredByUsage.services[0].service_id, feishuId)

    const filteredServices = JSON.parse(String(await listServices.execute({ query: '飞书' }, exec)))
    assert.equal(filteredServices.services.length, 1)
    assert.equal(filteredServices.services[0].service_id, feishuId)

    const invoke = tools.get('opc_mcp_invoke')!
    const catalog = tools.get('opc_mcp_list_tools')!

    const filteredTools = JSON.parse(String(await catalog.execute({ service_id: '飞书项目 MCP', query: 'write' }, exec)))
    assert.equal(filteredTools.description, '项目管理')
    assert.equal(filteredTools.usage_instructions, '先查空间再按 MQL 查询工作项')
    assert.equal(filteredTools.total_tools, 3)
    assert.equal(filteredTools.tools.length, 1)
    assert.equal(filteredTools.tools[0].name, 'write')

    await invoke.execute({ service_id: '飞书', tool_name: 'feishu_mql', arguments: {} }, exec)
    assert.equal(calls.at(-1)?.service_id, feishuId)

    const ambiguousErr = await invoke.execute({ service_id: 'Hologres', tool_name: 'hologres_sql', arguments: {} }, exec).catch(err => err)
    assert.equal(ambiguousErr.code, 'MCP_SERVICE_REQUIRED')
    assert.match(ambiguousErr.message, /Hologres 数仓/)
    assert.match(ambiguousErr.message, /Hologres 备份仓/)

    await invoke.execute({ tool_name: 'feishu_mql', arguments: {} }, exec)
    assert.equal(calls.at(-1)?.service_id, feishuId)

    await assert.rejects(invoke.execute({ tool_name: 'shared_ping', arguments: {} }, exec), { code: 'MCP_SERVICE_REQUIRED' })

    const deniedErr = await invoke.execute({ service_id: '飞书项目 MCP', tool_name: 'write', arguments: { item_id: 'REQ-101' } }, exec).catch(err => err)
    assert.equal(deniedErr.code, 'MCP_INVOCATION_DENIED')
    assert.match(deniedErr.message, /拒绝/)
    assert.equal(approvalReasons.at(-1), '企业 MCP 服务 飞书项目 MCP 的工具 write 需要审批（参数：{"item_id":"REQ-101"}）')

    const unknownErr = await invoke.execute({ service_id: '飞书项目 MCP', tool_name: 'timeout_tool', arguments: {} }, exec).catch(err => err)
    assert.equal(unknownErr.code, 'INVOCATION_UNKNOWN_OUTCOME')
    assert.match(unknownErr.message, /未知|超时|重试/)
  } finally { await auth.dispose() }
})

test('knowledge list_bases, Chinese kb name matching, multi-kb search, cross-turn reuse, and listMcpServices TTL cache', async () => {
  const kb1 = 'kb-rd-001'
  const kb2 = 'kb-hr-002'
  let mcpServiceCalls = 0
  const searchBodies: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const u = new URL(String(url))
    const path = u.pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/services')) {
      mcpServiceCalls++
      return Response.json({ data: { services: [{ service_id: 's1', name: 'Svc1', tenant_id: 'a', tools: [] }] } })
    }
    if (path.endsWith('/resources/knowledge-bases')) {
      return Response.json({
        items: [
          { knowledge_base_id: kb1, name: '研发规范库', tenant_id: 'a', tenant_name: '技术中心', availability: 'available' },
          { knowledge_base_id: kb2, name: '人力制度库', tenant_id: 'b', tenant_name: 'HR中心', availability: 'available' },
        ],
        total: 2,
        complete: true,
        includes_shared: true,
      })
    }
    if (path.endsWith('/knowledge/search')) {
      searchBodies.push(body)
      if (body.knowledge_base_id === kb1) {
        return Response.json({ results: [{ knowledge_id: 'doc-rd-1', knowledge_base_id: kb1, tenant_id: 'a', title: '研发规范' }] })
      }
      return Response.json({ results: [{ knowledge_id: 'doc-hr-1', knowledge_base_id: kb2, tenant_id: 'b', title: '休假制度' }] })
    }
    if (path.endsWith('/knowledge/doc-rd-1')) {
      return Response.json({ tenant_id: 'a', source_tenant: 'a', data: { knowledge_id: 'doc-rd-1', knowledge_base_id: kb1, content: '研发规范正文' } })
    }
    return Response.json({})
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    await core.listMcpServices()
    await core.listMcpServices()
    assert.equal(mcpServiceCalls, 1)
    auth.switchTenant('b')
    await core.listMcpServices()
    assert.equal(mcpServiceCalls, 2)
    auth.switchTenant('a')

    const tools = new Map<string, ToolDefinition>()
    const ctxId = contextId(auth.contexts.capture().context)
    const events: Array<{ type: string; data: { source: { kind: string }; content: Array<{ type: string; text: string }> } }> = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「研发规范库」[OPC 知识库](opc-kb:${ctxId}/a/${kb1}) @「人力制度库」[OPC 知识库](opc-kb:${ctxId}/b/${kb2}) 对比一下` }] } },
    ]
    let openTurnStartSeq = 0
    const agent = { session: { id: 'kb-chat', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: { request: async () => 'allowed-once' },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)

    const listBases = tools.get('opc_knowledge_list_bases')
    assert.ok(listBases)
    const basesFiltered = JSON.parse(String(await listBases.execute({ query: '研发' }, exec)))
    assert.equal(basesFiltered.knowledge_bases.length, 1)
    assert.equal(basesFiltered.knowledge_bases[0].knowledge_base_id, kb1)

    const searchTool = tools.get('opc_knowledge_search')!
    const readTool = tools.get('opc_knowledge_read')!
    const multiRes = JSON.parse(String(await searchTool.execute({ query: '规范' }, exec)))
    assert.equal(multiRes.results.length, 2)

    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '详细读一下研发规范那篇' }] } })
    openTurnStartSeq = 1
    const readRes = JSON.parse(String(await readTool.execute({ knowledge_id: 'doc-rd-1' }, exec)))
    assert.equal(readRes.data.content, '研发规范正文')

    events.push({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '去人力制度库查一下请假' }] } })
    openTurnStartSeq = 2
    const byNameRes = JSON.parse(String(await searchTool.execute({ query: '请假', knowledge_base_id: '人力制度库' }, exec)))
    assert.equal(byNameRes.results[0].knowledge_id, 'doc-hr-1')
    assert.equal(searchBodies.at(-1)?.knowledge_base_id, kb2)
  } finally { await auth.dispose() }
})

test('approval wait has no timeout and restarts execution timeout after user allows', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1 } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    if (path.endsWith('/decision')) return Response.json({ success: true, data: { invocation: { invocation_id: 'inv1', status: 'executing' } } })
    return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'succeeded', result: { answer: 42 } } })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 40 })
    let abortedDuringWait = true
    const result = await mcp.invoke({ serviceId: 's', toolName: 'write' }, async prompt => {
      await new Promise(resolve => setTimeout(resolve, 120))
      abortedDuringWait = prompt.signal.aborted
      return 'allowed-once'
    })
    assert.equal(abortedDuringWait, false)
    assert.deepEqual(result, { answer: 42 })
  } finally {
    await auth.dispose()
  }
})

test('caller abort during approval wait cancels immediately without sending decision', async () => {
  const calls: string[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1 } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    calls.push(path)
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    return Response.json({ success: true, data: {} })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 1000 })
    const controller = new AbortController()
    let promptSignal: AbortSignal | undefined
    await assert.rejects(
      mcp.invoke({ serviceId: 's', toolName: 'write' }, prompt => {
        promptSignal = prompt.signal
        controller.abort()
        return new Promise(() => {})
      }, controller.signal),
      { code: 'INVOCATION_UNKNOWN_OUTCOME' },
    )
    assert.equal(promptSignal?.aborted, true)
    assert.equal(calls.some(p => p.endsWith('/decision')), false)
  } finally {
    await auth.dispose()
  }
})

test('execution polling still times out after approval is granted', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1 } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    if (path.endsWith('/decision')) return Response.json({ success: true, data: { invocation: { invocation_id: 'inv1', status: 'executing' } } })
    return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'executing' } })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const mcp = new McpBridge(auth, { pollMs: 10, timeoutMs: 40 })
    await assert.rejects(
      mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'allowed-once'),
      { code: 'INVOCATION_UNKNOWN_OUTCOME' },
    )
  } finally {
    await auth.dispose()
  }
})

test('expired approval lease after allow resubmits once with new idempotency key and handles conflict/rejection cases', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: { issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1 } }
  const invokeKeys: string[] = []
  const decisionPaths: string[] = []
  const httpA = new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) {
      invokeKeys.push(String(body.idempotency_key))
      const id = invokeKeys.length === 1 ? 'inv1' : 'inv2'
      const policyVersion = invokeKeys.length === 1 ? 'v1' : 'v2'
      return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: id, status: 'waiting_approval', args_digest: 'digest', policy_version: policyVersion } }, { status: 202 })
    }
    if (path.endsWith('/invocations/inv1/decision')) {
      decisionPaths.push(path)
      return Response.json({ success: false, error: { code: 'DECISION_CONFLICT', message: 'invocation is failed, not waiting for approval' } }, { status: 409 })
    }
    if (path.endsWith('/invocations/inv1')) {
      return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'failed', error: 'expired' } })
    }
    if (path.endsWith('/invocations/inv2/decision')) {
      decisionPaths.push(path)
      return Response.json({ success: true, data: { invocation: { invocation_id: 'inv2', status: 'executing' } } })
    }
    if (path.endsWith('/invocations/inv2')) {
      return Response.json({ success: true, data: { invocation_id: 'inv2', status: 'succeeded', result: { ok: 'recreated' } } })
    }
    return Response.json({})
  })
  const authA = new AuthManager(httpA, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await authA.restore()
  try {
    const mcp = new McpBridge(authA, { pollMs: 1, timeoutMs: 1000 })
    const res = await mcp.invoke({ serviceId: 's', toolName: 'write', arguments: { x: 1 } }, async () => 'allowed-once')
    assert.deepEqual(res, { ok: 'recreated' })
    assert.equal(invokeKeys.length, 2)
    assert.notEqual(invokeKeys[0], invokeKeys[1])
    assert.deepEqual(decisionPaths, ['/integration/v1/mcp/invocations/inv1/decision', '/integration/v1/mcp/invocations/inv2/decision'])
  } finally {
    await authA.dispose()
  }

  let nonExpiredInvokes = 0
  const httpB = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) {
      nonExpiredInvokes++
      return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    }
    if (path.endsWith('/decision')) {
      return Response.json({ success: false, error: { code: 'DECISION_CONFLICT', message: 'policy changed' } }, { status: 409 })
    }
    return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'waiting_approval' } })
  })
  const authB = new AuthManager(httpB, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await authB.restore()
  try {
    const mcp = new McpBridge(authB, { pollMs: 1, timeoutMs: 1000 })
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'allowed-once'), { code: 'DECISION_CONFLICT' })
    assert.equal(nonExpiredInvokes, 1)
  } finally {
    await authB.dispose()
  }

  let rejectedInvokes = 0
  const httpC = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) {
      rejectedInvokes++
      return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: 'inv1', status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    }
    if (path.endsWith('/decision')) {
      return Response.json({ success: false, error: { code: 'DECISION_CONFLICT' } }, { status: 409 })
    }
    return Response.json({})
  })
  const authC = new AuthManager(httpC, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await authC.restore()
  try {
    const mcp = new McpBridge(authC, { pollMs: 1, timeoutMs: 1000 })
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'rejected'), { code: 'MCP_INVOCATION_DENIED' })
    assert.equal(rejectedInvokes, 1)
  } finally {
    await authC.dispose()
  }

  let boundedInvokes = 0
  const httpD = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    if (path.endsWith('/invoke')) {
      boundedInvokes++
      const id = boundedInvokes === 1 ? 'inv1' : 'inv2'
      return Response.json({ success: true, code: 'MCP_APPROVAL_REQUIRED', data: { invocation_id: id, status: 'waiting_approval', args_digest: 'digest', policy_version: 'v1' } }, { status: 202 })
    }
    if (path.endsWith('/decision')) {
      return Response.json({ success: false, error: { code: 'DECISION_CONFLICT' } }, { status: 409 })
    }
    return Response.json({ success: true, data: { invocation_id: 'inv1', status: 'failed', error: 'expired' } })
  })
  const authD = new AuthManager(httpD, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await authD.restore()
  try {
    const mcp = new McpBridge(authD, { pollMs: 1, timeoutMs: 1000 })
    await assert.rejects(mcp.invoke({ serviceId: 's', toolName: 'write' }, async () => 'allowed-once'), { code: 'DECISION_CONFLICT' })
    assert.equal(boundedInvokes, 2)
  } finally {
    await authD.dispose()
  }
})

test('direct MCP enforces approval for write and require_approval tools with unbounded wait and explicit timeout', async () => {
  const endpoint = 'https://gateway.example/mcp-gateway/online/holo/mcp'
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async url => {
    const requested = new URL(String(url))
    if (requested.pathname.endsWith('/refresh')) return Response.json({ access_token: 'work-token', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a', 'b'], tenant: 'a' })
    return Response.json({
      direct_mcp: true,
      data: {
        services: [{
          service_id: 'holo',
          tenant_id: 'a',
          tools: [
            { name: 'list_tables', risk: 'read', require_approval: false },
            { name: 'drop_table', risk: 'write', require_approval: false },
            { name: 'sensitive_read', risk: 'read', require_approval: true },
          ],
          connection: { url: endpoint, transport_type: 'http-streamable', work_bearer: true },
        }],
      },
    })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const directCalls: string[] = []
    let hangCallTool = false
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 40 }, () => core.listMcpServices(), async (url, init) => {
      const req = new Request(url, init)
      const rpc = await req.json() as { id: number; method: string; params?: { name?: string } }
      if (rpc.method === 'server/discover') {
        return Response.json({
          jsonrpc: '2.0',
          id: rpc.id,
          result: {
            resultType: 'complete',
            supportedVersions: ['2026-07-28'],
            capabilities: { tools: {} },
            _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'test', version: '1' } },
            ttlMs: 60000,
            cacheScope: 'private',
          },
        })
      }
      directCalls.push(String(rpc.params?.name ?? ''))
      if (hangCallTool) {
        return await new Promise<Response>((_, reject) => {
          req.signal.addEventListener('abort', () => reject(req.signal.reason), { once: true })
        })
      }
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resultType: 'complete', content: [{ type: 'text', text: String(rpc.params?.name ?? '') }] } })
    })

    let approvals = 0
    const readRes = await mcp.invoke({ serviceId: 'holo', toolName: 'list_tables', arguments: {} }, async () => {
      approvals++
      return 'allowed-once'
    }) as { content: Array<{ text: string }> }
    assert.equal(approvals, 0)
    assert.equal(readRes.content[0].text, 'list_tables')
    assert.deepEqual(directCalls, ['list_tables'])

    await assert.rejects(
      mcp.invoke({ serviceId: 'holo', toolName: 'drop_table', arguments: { table: 't1' } }, async () => {
        approvals++
        return 'rejected'
      }),
      { code: 'MCP_INVOCATION_DENIED' },
    )
    assert.equal(approvals, 1)
    assert.deepEqual(directCalls, ['list_tables'])

    let abortedDuringWait = true
    const writeRes = await mcp.invoke({ serviceId: 'holo', toolName: 'drop_table', arguments: { table: 't1' } }, async prompt => {
      approvals++
      await new Promise(resolve => setTimeout(resolve, 120))
      abortedDuringWait = prompt.signal.aborted
      return 'allowed-once'
    }) as { content: Array<{ text: string }> }
    assert.equal(approvals, 2)
    assert.equal(abortedDuringWait, false)
    assert.equal(writeRes.content[0].text, 'drop_table')
    assert.deepEqual(directCalls, ['list_tables', 'drop_table'])

    const sensitiveRes = await mcp.invoke({ serviceId: 'holo', toolName: 'sensitive_read', arguments: {} }, async () => {
      approvals++
      return 'allowed-once'
    }) as { content: Array<{ text: string }> }
    assert.equal(approvals, 3)
    assert.equal(sensitiveRes.content[0].text, 'sensitive_read')
    assert.deepEqual(directCalls, ['list_tables', 'drop_table', 'sensitive_read'])

    const controller = new AbortController()
    let cancelSignal: AbortSignal | undefined
    await assert.rejects(
      mcp.invoke({ serviceId: 'holo', toolName: 'drop_table', arguments: {} }, prompt => {
        cancelSignal = prompt.signal
        controller.abort()
        return new Promise(() => {})
      }, controller.signal),
      { code: 'MCP_INVOCATION_CANCELLED' },
    )
    assert.equal(cancelSignal?.aborted, true)
    assert.deepEqual(directCalls, ['list_tables', 'drop_table', 'sensitive_read'])

    hangCallTool = true
    await assert.rejects(
      mcp.invoke({ serviceId: 'holo', toolName: 'list_tables', arguments: {} }, async () => 'allowed-once'),
      { code: 'INVOCATION_UNKNOWN_OUTCOME' },
    )
    hangCallTool = false

    await assert.rejects(
      mcp.invoke({ serviceId: 'holo', toolName: 'drop_table', arguments: {} }, async () => {
        auth.switchTenant('b')
        return 'allowed-once'
      }),
      { code: 'CONTEXT_CHANGED' },
    )
  } finally {
    await auth.dispose()
  }
})

test('callDirectMcp distinguishes HTTP 401/403, HTTP 502, and network VPN/DNS failures', async () => {
  const endpoint = 'https://gateway.example/mcp-gateway/online/holo/mcp'
  const connection = { url: endpoint, transport_type: 'http-streamable' }
  const discoverOk = (id: number) => Response.json({
    jsonrpc: '2.0',
    id,
    result: {
      resultType: 'complete',
      supportedVersions: ['2026-07-28'],
      capabilities: { tools: {} },
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'test', version: '1' } },
      ttlMs: 60000,
      cacheScope: 'private',
    },
  })

  await assert.rejects(
    callDirectMcp(connection, 'list_schemas', {}, undefined, AbortSignal.timeout(1000), async (_url, init) => {
      const rpc = await new Request(_url, init).json() as { id: number; method: string }
      if (rpc.method === 'server/discover') return discoverOk(rpc.id)
      return Response.json({ error: 'unauthorized' }, { status: 401 })
    }),
    { code: 'MCP_DIRECT_UNAUTHORIZED', message: /401/ },
  )

  await assert.rejects(
    callDirectMcp(connection, 'list_schemas', {}, 'bad-token', AbortSignal.timeout(1000), async () => {
      return Response.json({ error: 'forbidden' }, { status: 403 })
    }),
    { code: 'MCP_DIRECT_UNAUTHORIZED', message: /403/ },
  )

  await assert.rejects(
    callDirectMcp(connection, 'list_schemas', {}, 'token', AbortSignal.timeout(1000), async () => {
      return new Response('bad gateway', { status: 502, statusText: 'Bad Gateway' })
    }),
    { code: 'MCP_DIRECT_CONNECTION_FAILED', message: /502/ },
  )

  await assert.rejects(
    callDirectMcp(connection, 'list_schemas', {}, 'token', AbortSignal.timeout(1000), async () => {
      throw new TypeError('fetch failed', { cause: Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' }) })
    }),
    { code: 'MCP_DIRECT_CONNECTION_FAILED', message: /VPN|超时/ },
  )

  await assert.rejects(
    callDirectMcp(connection, 'list_schemas', {}, 'token', AbortSignal.timeout(1000), async () => {
      throw new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' }) })
    }),
    { code: 'MCP_DIRECT_CONNECTION_FAILED', message: /域名|VPN/ },
  )
})

test('MCP invoke without @ mention or service_id falls back to catalog lookup by tool_name', async () => {
  const svcA = 'aaaaaaaa-1111-1111-1111-111111111111'
  const svcB = 'bbbbbbbb-2222-2222-2222-222222222222'
  const calls: Record<string, unknown>[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    const body = JSON.parse(String(init?.body ?? '{}'))
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/services')) return Response.json({ data: { services: [
      { service_id: svcA, name: '投标系统平台账号查询', tenant_id: 'a', tools: [{ name: 'searchPublicPlatformAccounts', input_schema: { type: 'object' } }, { name: 'shared_lookup', input_schema: { type: 'object' } }] },
      { service_id: svcB, name: '另一服务', tenant_id: 'b', tools: [{ name: 'shared_lookup', input_schema: { type: 'object' } }] },
    ] } })
    assert.ok(path.endsWith('/invoke'))
    calls.push(body)
    return Response.json({ result: { ok: true, service: body.service_id } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    const events = [{ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '国e平台的账号密码你知道吗' }] } }]
    const agent = { session: { id: 'no-mention', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 0 }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: { overrideOf: () => 'ask', request: async () => 'allowed-once' },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)

    const invoke = tools.get('opc_mcp_invoke')!
    await invoke.execute({ tool_name: 'searchPublicPlatformAccounts', arguments: { q: '国e平台' } }, exec)
    assert.equal(calls.at(-1)?.service_id, svcA)
    assert.equal(calls.at(-1)?.tenant_id, 'a')

    const ambiguousErr = await invoke.execute({ tool_name: 'shared_lookup', arguments: {} }, exec).catch(err => err)
    assert.equal(ambiguousErr.code, 'MCP_SERVICE_REQUIRED')
    assert.match(ambiguousErr.message, /投标系统平台账号查询/)
    assert.match(ambiguousErr.message, /另一服务/)

    await assert.rejects(invoke.execute({ tool_name: 'non_existent_tool', arguments: {} }, exec), { code: 'MCP_SERVICE_REQUIRED' })
  } finally {
    await auth.dispose()
  }
})

test('cross-turn triple @ references for MCP and knowledge stay usable after tenant switch', async () => {
  const svcId = 'cccccccc-1111-1111-1111-111111111111'
  const calls: string[] = []
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const auth = new AuthManager(new PlatformHttp('https://platform.example', 1000, async (url, init) => {
    const path = new URL(String(url)).pathname
    calls.push(path)
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (path.endsWith('/session')) return Response.json({ spaces: ['a', 'b'] })
    if (path.endsWith('/resources/knowledge-bases')) return Response.json({ items: [{ resource_kind: 'knowledge_base', tenant_id: 'a', knowledge_base_id: 'kb-1', name: 'KB 1', availability: 'available' }], total: 1, complete: true, includes_shared: true, failures: [] })
    if (path.endsWith('/knowledge/search')) return Response.json({ results: [{ knowledge_id: 'doc-1', tenant_id: 'a', source_tenant: 'a', knowledge_base_id: 'kb-1', title: 'Doc 1' }] })
    if (path.endsWith('/services')) return Response.json({ data: { services: [{ service_id: svcId, name: 'Svc', tenant_id: 'a', tools: [{ name: 'ping', input_schema: { type: 'object' } }] }] } })
    const body = JSON.parse(String(init?.body ?? '{}'))
    return Response.json({ result: { ok: true, service: body.service_id } })
  }), { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const oldCtxId = contextId(auth.contexts.capture().context)
    auth.switchTenant('b')
    const core = new OpcCore(auth, process.cwd())
    const tools = new Map<string, ToolDefinition>()
    const events = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `@「KB 1」[OPC 知识库](opc-kb:${oldCtxId}/a/kb-1) @「Svc」[OPC MCP](opc-mcp:${oldCtxId}/a/${svcId})` }] } },
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '继续查' }] } },
    ]
    const agent = { session: { id: 'cross-turn', snapshotEvents: () => events } }
    const ctx = {
      agents: { turnBoundaryOf: () => ({ openTurnStartSeq: 1 }) },
      on() {},
      effect: (callback: () => void) => callback(),
      tools: { register: (tool: ToolDefinition) => tools.set(tool.name, tool) },
      approval: { overrideOf: () => 'ask', request: async () => 'allowed-once' },
    } as unknown as Context
    const exec = { agent, signal: new AbortController().signal } as unknown as ToolRunContext
    registerTools(ctx, core)

    await tools.get('opc_mcp_invoke')!.execute({ tool_name: 'ping', arguments: {} }, exec)
    assert.ok(calls.some(p => p.endsWith('/invoke')))
    const kbOut = JSON.parse(String(await tools.get('opc_knowledge_search')!.execute({ query: 'hello' }, exec)))
    assert.equal(kbOut.results[0].knowledge_id, 'doc-1')
  } finally {
    await auth.dispose()
  }
})

test('McpBridge overrides PlatformHttp default timeoutMs for proxy invoke', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1,
  } }
  const http = new PlatformHttp('https://platform.example', 30, async (url, init) => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 80)
      init?.signal?.addEventListener('abort', () => { clearTimeout(timer); reject(init.signal?.reason) }, { once: true })
    })
    return Response.json({ result: { ok: true } })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 500 })
    assert.deepEqual(await mcp.invoke({ serviceId: 's', toolName: 'slow' }, async () => 'allowed-once'), { ok: true })
  } finally {
    await auth.dispose()
  }
})

test('OpcCore dedupes concurrent MCP, KB, and session calls, caches KB directory, and skips empty multi-space fallback', async () => {
  const counts = { mcp: 0, mcpTenant: 0, kb: 0, session: 0 }
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'alice', tenant: 'a', spaces: ['a', 'b'], generation: 1,
  } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const parsed = new URL(String(url))
    if (parsed.pathname.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'alice', spaces: ['a', 'b'], tenant: 'a' })
    if (parsed.pathname.endsWith('/session')) {
      counts.session++
      await new Promise(r => setTimeout(r, 20))
      return Response.json({ spaces: ['a', 'b'] })
    }
    if (parsed.pathname.endsWith('/mcp/services')) {
      if (parsed.searchParams.has('tenant')) counts.mcpTenant++
      else counts.mcp++
      await new Promise(r => setTimeout(r, 20))
      return Response.json({ data: { services: [] } })
    }
    counts.kb++
    await new Promise(r => setTimeout(r, 20))
    return Response.json({ items: [{ resource_kind: 'knowledge_base', tenant_id: 'a', knowledge_base_id: 'kb-1', name: 'KB 1', availability: 'available' }], total: 1, complete: true, includes_shared: true, failures: [] })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const core = new OpcCore(auth, process.cwd())
    await Promise.all([core.listMcpServices(), core.listMcpServices(), core.listMcpServices()])
    assert.equal(counts.mcp, 1)
    assert.equal(counts.mcpTenant, 0)

    await Promise.all([core.catalog('knowledge-bases'), core.catalog('knowledge-bases'), core.catalog('knowledge-bases')])
    assert.equal(counts.kb, 1)
    await core.catalog('knowledge-bases')
    assert.equal(counts.kb, 1)

    await Promise.all([core.authz.session(), core.authz.session(), core.authz.session()])
    assert.equal(counts.session, 1)
  } finally {
    await auth.dispose()
  }
})

test('proxy MCP failed status includes upstream error detail', async () => {
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1,
  } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    return Response.json({ data: { invocation_id: 'inv-err', status: 'failed', error: 'invalid argument: q is required' } })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  try {
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 1000 })
    await assert.rejects(
      mcp.invoke({ serviceId: 's', toolName: 'search' }, async () => 'allowed-once'),
      { code: 'MCP_INVOCATION_FAILED', message: /invalid argument: q is required/ },
    )
  } finally {
    await auth.dispose()
  }
})

test('direct MCP refreshes stale catalog once on missing tool and reuses connections per bearer', async () => {
  let listCalls = 0
  let discoverCalls = 0
  const grant: StoredGrant = { refreshToken: 'refresh', platformBaseUrl: 'https://platform.example/', lastContext: {
    issuer: 'https://platform.example', subject: 'a', tenant: 'a', spaces: ['a'], generation: 1,
  } }
  const http = new PlatformHttp('https://platform.example', 1000, async url => {
    const path = new URL(String(url)).pathname
    if (path.endsWith('/refresh')) return Response.json({ access_token: 'access', refresh_token: 'new', expires_in: 900, subject: 'a', spaces: ['a'], tenant: 'a' })
    listCalls++
    const tools = listCalls === 1
      ? [{ name: 'old_tool', input_schema: { type: 'object' } }]
      : [{ name: 'old_tool', input_schema: { type: 'object' } }, { name: 'new_tool', input_schema: { type: 'object' } }]
    return Response.json({
      direct_mcp: true,
      data: { services: [{ service_id: 'holo', tenant_id: 'a', tools, connection: { url: 'https://gateway.example/mcp', transport_type: 'http-streamable', work_bearer: true } }] },
    })
  })
  const auth = new AuthManager(http, { read: async () => grant, write: async () => {}, delete: async () => {} }, async () => {})
  await auth.restore()
  const core = new OpcCore(auth, process.cwd())
  const fakeFetcher: typeof fetch = async (input, init) => {
    const rpc = await new Request(input, init).json() as { id: number; method: string; params?: { name?: string } }
    if (rpc.method === 'server/discover') {
      discoverCalls++
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resultType: 'complete', supportedVersions: ['2026-07-28'], capabilities: { tools: {} }, _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'test', version: '1' } }, ttlMs: 60000, cacheScope: 'private' } })
    }
    if (rpc.method === 'notifications/initialized') return new Response(null, { status: 202 })
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resultType: 'complete', content: [{ type: 'text', text: String(rpc.params?.name ?? 'ok') }] } })
  }
  try {
    const mcp = new McpBridge(auth, { pollMs: 1, timeoutMs: 1000 }, force => core.listMcpServices(force), fakeFetcher)
    await core.listMcpServices()
    await mcp.invoke({ serviceId: 'holo', toolName: 'new_tool', arguments: {} }, async () => 'allowed-once')
    assert.equal(listCalls, 2)
    await mcp.invoke({ serviceId: 'holo', toolName: 'old_tool', arguments: {} }, async () => 'allowed-once')
    assert.equal(discoverCalls, 1)
    await closeDirectMcpClients()
    await mcp.invoke({ serviceId: 'holo', toolName: 'old_tool', arguments: {} }, async () => 'allowed-once')
    assert.equal(discoverCalls, 2)
  } finally {
    await closeDirectMcpClients()
    await auth.dispose()
  }
})
