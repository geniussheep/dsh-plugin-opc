import type { Context } from '@deepseek-ai/cordis'
import { defineTool, type ToolRunContext } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-user-approval'
import { OpcCore } from './core.ts'
import { attachKnowledgeReadReferenceUrl, attachKnowledgeSearchReferenceUrls } from '../knowledge-link.ts'
import { contextId, OpcError } from './context.ts'
import { KnowledgeToolFailures } from './knowledge-tool-failures.ts'
import { resolveMcpTarget } from './mcp-target.ts'

export function formatKnowledgeSearchOutput(
  result: unknown,
  maxItemContentChars = 2000,
  maxTotalChars = 24_000,
): string {
  const enriched = attachKnowledgeSearchReferenceUrls(result)
  if (!enriched || typeof enriched !== 'object' || Array.isArray(enriched)) {
    return JSON.stringify(enriched) ?? 'null'
  }
  const record = enriched as Record<string, unknown>
  if (!Array.isArray(record.results)) {
    return JSON.stringify(record) ?? 'null'
  }
  const rawResults = record.results
  const trimHits = (limit: number) => rawResults.map((hit) => {
    if (!hit || typeof hit !== 'object' || Array.isArray(hit)) return hit
    const item = { ...(hit as Record<string, unknown>) }
    for (const field of ['content', 'snippet'] as const) {
      if (typeof item[field] === 'string' && (item[field] as string).length > limit) {
        item[field] = `${(item[field] as string).slice(0, limit)}…`
      }
    }
    return item
  })
  let candidate: Record<string, unknown> = { ...record, total: rawResults.length, results: trimHits(maxItemContentChars) }
  let serialized = JSON.stringify(candidate)
  if (serialized.length <= maxTotalChars) return serialized
  candidate = { ...record, total: rawResults.length, truncated: true, results: trimHits(Math.min(400, maxItemContentChars)) }
  serialized = JSON.stringify(candidate)
  if (serialized.length <= maxTotalChars) return serialized
  const shrunk = candidate.results as unknown[]
  while (shrunk.length > 1) {
    shrunk.pop()
    serialized = JSON.stringify(candidate)
    if (serialized.length <= maxTotalChars) return serialized
  }
  return serialized
}

export function formatMcpInvokeOutput(result: unknown, maxChars = 24_000): string {
  const serialized = JSON.stringify(result) ?? 'null'
  if (serialized.length <= maxChars) return serialized
  return JSON.stringify({
    truncated: true,
    original_length: serialized.length,
    preview: serialized.slice(0, maxChars),
    hint: `返回内容过长（${serialized.length} 字符，已截取前 ${maxChars} 字符），请使用更精确的筛选条件或分页参数重试。`,
  })
}

export function registerTools(ctx: Context, core: OpcCore): void {
  const turns = new Map<string, { turn: string; epoch: number; implicitCarryover?: boolean }>()
  const failures = new KnowledgeToolFailures()
  type ToolAgent = NonNullable<ToolRunContext['agent']>
  const turnPrompt = (agent: ToolAgent, turnStart: number) => agent.session.snapshotEvents().slice(turnStart)
    .flatMap(event => event.type === 'user/message' && event.data.source.kind === 'user'
      ? event.data.content.flatMap(part => part.type === 'text' ? [part.text] : []) : []).join('\n')
  const latestSessionKnowledgePrompt = (agent: ToolAgent, beforeSeq: number, activeContextId: string, spaces: readonly string[]): string => {
    const history = agent.session.snapshotEvents().slice(0, beforeSeq)
    for (let i = history.length - 1; i >= 0; i--) {
      const event = history[i]
      if (!event || event.type !== 'user/message' || event.data?.source?.kind !== 'user') continue
      const text = event.data.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
      const refs = [...text.matchAll(/\[OPC 知识库\]\(opc-kb:([a-f0-9]{32})\/([^/)]+)(?:\/([^)]+))?\)/gu)]
      if (refs.some(match => {
        if (match[3] !== undefined) {
          try { return spaces.includes(decodeURIComponent(match[2])) } catch { return false }
        }
        return match[1] === activeContextId
      })) return text
    }
    return ''
  }
  const scope = (agent: ToolAgent, turn: string, turnStart: number, explicitKnowledgeBaseId?: string, explicitSpace?: string) => {
    const session = String(agent.session.id)
    const old = turns.get(session)
    if (old?.turn !== turn || old.epoch !== core.auth.contexts.epoch) {
      if (old) core.scopes.end(session, old.turn)
      let prompt = turnPrompt(agent, turnStart)
      let implicitCarryover = false
      if (!prompt.includes('[OPC 知识库](opc-kb:') && !explicitKnowledgeBaseId && !explicitSpace) {
        const pinned = core.scopes.pins?.()?.[session]
        if (!pinned) {
          const current = core.auth.contexts.current
          if (current) {
            prompt = latestSessionKnowledgePrompt(agent, turnStart, contextId(current), current.spaces)
            implicitCarryover = Boolean(prompt)
          }
        }
      }
      core.scopes.begin(session, turn, prompt)
      turns.set(session, { turn, epoch: core.auth.contexts.epoch, implicitCarryover })
    }
    return { session, turn, implicitCarryover: Boolean(turns.get(session)?.implicitCarryover) }
  }
  const knowledge = async <T>(exec: ToolRunContext, action: string, execute: (session: string, turn: string, implicitCarryover: boolean) => Promise<T>, explicitKnowledgeBaseId?: string, explicitSpace?: string) => {
    const agent = exec.agent
    if (!agent) throw new OpcError('AGENT_REQUIRED')
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(agent.session)
    if (openTurnStartSeq === null) throw new OpcError('TURN_REQUIRED')
    const turn = String(openTurnStartSeq)
    return failures.run(agent, turn, action, exec.signal, async () => {
      const current = scope(agent, turn, openTurnStartSeq, explicitKnowledgeBaseId, explicitSpace)
      return execute(current.session, current.turn, current.implicitCarryover)
    })
  }
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(agent.session)
    if (openTurnStartSeq !== null) failures.assertTurnActive(agent, String(openTurnStartSeq))
    return next()
  })
  const output = { schema: { type: 'string' as const }, render: (_args: unknown, value: string) => [{ type: 'text' as const, text: value }] }
  const sessionMcpPrompts = (agent: ToolAgent, beforeSeq: number, spaces: readonly string[]): string[] => {
    const history = agent.session.snapshotEvents().slice(0, beforeSeq)
    const matched: string[] = []
    for (let i = history.length - 1; i >= 0; i--) {
      const event = history[i]
      if (!event || event.type !== 'user/message' || event.data?.source?.kind !== 'user') continue
      const text = event.data.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
      const refs = [...text.matchAll(/\[OPC MCP\]\(opc-mcp:([a-f0-9]{32})\/([^/)]+)\/([^)]+)\)/gu)]
      if (refs.some(match => {
        try { return spaces.includes(decodeURIComponent(match[2])) } catch { return false }
      })) matched.push(text)
    }
    return matched
  }
  const summarizeArgs = (rawArgs: Record<string, unknown> | undefined): string => {
    if (!rawArgs || Object.keys(rawArgs).length === 0) return ''
    try {
      const text = JSON.stringify(rawArgs)
      if (!text || text === '{}') return ''
      return text.length > 120 ? `${text.slice(0, 117)}...` : text
    } catch {
      return ''
    }
  }
  const mcpTarget = (args: { service_id?: string; tenant_id?: string }, exec: ToolRunContext, requireCatalog = false, toolName?: string) => {
    if (!exec.agent) throw new OpcError('AGENT_REQUIRED')
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(exec.agent.session)
    const prompt = openTurnStartSeq === null ? '' : turnPrompt(exec.agent, openTurnStartSeq)
    let sessionPrompts: string[] | undefined
    if (!prompt.includes('[OPC MCP](opc-mcp:') && !args.service_id?.trim() && openTurnStartSeq !== null) {
      const current = core.auth.contexts.current
      if (current) sessionPrompts = sessionMcpPrompts(exec.agent, openTurnStartSeq, current.spaces)
    }
    return resolveMcpTarget(core, args, prompt, exec.signal, requireCatalog, { sessionPrompts, toolName })
  }
  const isAutoApproveSession = (session: ToolAgent['session']): boolean => {
    const approval = ctx.approval as unknown as {
      overrideOf?: (target: ToolAgent['session']) => 'ask' | 'never' | undefined
      config?: { policy?: 'ask' | 'never' }
    }
    const policy = approval.overrideOf?.(session) ?? approval.config?.policy ?? 'ask'
    return policy === 'never'
  }
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_knowledge_list_bases', description: '列出当前有权限访问的企业知识库精简目录（含名称、knowledge_base_id、所属空间）。当用户未 @ 但自然语言提及某个知识库名称时，先调用本工具查找。',
    parameters: { query: { type: 'string', description: '按知识库名称或空间名称关键词过滤。' } }, output,
    async execute(args, exec) {
      exec.signal.throwIfAborted()
      const items = await core.catalog('knowledge-bases')
      const q = args.query?.trim().toLowerCase() ?? ''
      const knowledge_bases = items
        .filter(item => {
          if (!q) return true
          return [item.name, item.tenant_name, item.source_tenant_name, item.knowledge_base_id].filter((v): v is string => typeof v === 'string').join(' ').toLowerCase().includes(q)
        })
        .map(item => ({
          knowledge_base_id: item.knowledge_base_id,
          tenant_id: item.tenant_id,
          tenant_name: item.tenant_name,
          name: item.name,
        }))
      return JSON.stringify({ knowledge_bases })
    },
  })))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_knowledge_search', description: '检索企业知识库；返回 JSON 字符串 {"results":[...],"total":N,"knowledge_base_id":"...","tenant_id":"..."}。当本轮已 @ 知识库时，省略 space 和 knowledge_base_id 仅传 query 即可，不要跨库试探；无结果时最多换 1～2 组关键词，不要等待或重复重试。命中后请用 opc_knowledge_read 读取正文，引用时使用 reference_url 写成 [文档标题](reference_url)。',
    parameters: { query: { type: 'string', required: true }, space: { type: 'string' }, knowledge_base_id: { type: 'string' } },
    output,
    async execute(args, exec) {
      return knowledge(exec, '知识库搜索', async (session, turn, implicitCarryover) => {
        const cached = failures.cachedSearch(exec.agent!, turn, args.query, args.space, args.knowledge_base_id)
        if (cached !== undefined) return cached
        failures.guardSearch(exec.agent!, turn, args.query, args.space, args.knowledge_base_id)
        const result = await core.search(session, turn, args.query, args.space, args.knowledge_base_id, implicitCarryover ? { allowFallbackAllSpaces: true } : undefined)
        const formatted = formatKnowledgeSearchOutput(result)
        failures.recordSearchResult(exec.agent!, turn, args.query, args.space, args.knowledge_base_id, formatted)
        return formatted
      }, args.knowledge_base_id, args.space)
    },
  })))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_knowledge_read', description: '读取企业知识文档；必须先调用 opc_knowledge_search 检索并传入命中结果里的文档 knowledge_id，不能传入知识库 ID。读取命中文档时通常应省略 space，不要传入中文空间名或共享来源空间 source_tenant。引用该文档作为参考时，请使用返回结果中的 reference_url 写成 [文档标题](reference_url)，不要自行编造其他 URL。',
    parameters: { knowledge_id: { type: 'string', required: true }, space: { type: 'string', description: '可选空间 ID；读取检索命中文档时建议省略。' } }, output,
    async execute(args, exec) {
      const result = await knowledge(exec, '知识库正文读取', (session, turn) => core.read(session, turn, args.knowledge_id, args.space))
      return JSON.stringify(attachKnowledgeReadReferenceUrl(result, args.knowledge_id, args.space))
    },
  })))
  const mcpServiceParameters = { service_id: { type: 'string', description: '可传服务中文名、平台服务 ID 或 opc- 别名。仅使用一个服务或沿用会话内唯一匹配的 MCP 时可省略。' },
    tenant_id: { type: 'string', description: '服务所属空间。使用 @ 引用或唯一匹配的服务时可省略。' } } as const
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_mcp_list_services', description: '列出当前可用企业 MCP 服务精简目录（含名称、service_id、所属空间与工具数）。当用户未 @ 但自然语言提及某个服务名称时，先调用本工具查找服务。',
    parameters: { query: { type: 'string', description: '按服务名称或描述关键词过滤。' } }, output,
    async execute(args, exec) {
      exec.signal.throwIfAborted()
      const captured = core.auth.contexts.capture()
      const body = await core.listMcpServices()
      captured.assertCurrent()
      const rows = (body.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
      const q = args.query?.trim().toLowerCase() ?? ''
      const services = rows
        .filter(svc => typeof svc.service_id === 'string' && typeof svc.tenant_id === 'string' && captured.context.spaces.includes(svc.tenant_id))
        .filter(svc => {
          if (!q) return true
          const text = [svc.name, svc.description, svc.usage_instructions, svc.service_id].filter((v): v is string => typeof v === 'string').join(' ').toLowerCase()
          return text.includes(q)
        })
        .map(svc => ({
          service_id: svc.service_id,
          tenant_id: svc.tenant_id,
          name: svc.name,
          description: svc.description,
          usage_instructions: svc.usage_instructions,
          tool_count: Array.isArray(svc.tools) ? svc.tools.length : 0,
        }))
      return JSON.stringify({ services })
    },
  })))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_mcp_list_tools', description: '列出选定 MCP 服务可用的工具和参数；支持按 query 过滤工具以节省上下文。service_id 支持传服务中文名或省略以沿用本轮/会话内 @ 的 MCP。',
    parameters: { ...mcpServiceParameters, query: { type: 'string', description: '按工具名或描述关键词过滤返回的工具。' } }, output,
    async execute(args, exec) {
      const { serviceId, tenantId, service } = await mcpTarget(args, exec, true)
      const allTools = Array.isArray(service?.tools) ? service.tools : []
      const q = args.query?.trim().toLowerCase() ?? ''
      const tools = q
        ? allTools.filter(item => {
            if (typeof item === 'string') return item.toLowerCase().includes(q)
            if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>
              return [rec.name, rec.description].filter((v): v is string => typeof v === 'string').join(' ').toLowerCase().includes(q)
            }
            return false
          })
        : allTools
      return JSON.stringify({ service_id: serviceId, tenant_id: tenantId, name: service?.name, description: service?.description, usage_instructions: service?.usage_instructions, total_tools: allTools.length, tools })
    },
  })))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'opc_mcp_invoke', description: '调用企业目录中的 MCP 工具。支持通过 service_id 传入服务中文名；省略 service_id 时可自动沿用会话 @ 或按 tool_name 唯一匹配服务。写操作或高敏工具需用户审批，调用结果未知时禁止自动重试。',
    parameters: { ...mcpServiceParameters, tool_name: { type: 'string', required: true }, arguments: { type: 'object', additionalProperties: true } }, output,
    async execute(args, exec) {
      const agent = exec.agent
      if (!agent) throw new OpcError('AGENT_REQUIRED')
      const { serviceId, tenantId, contextId: currentContextId, service } = await mcpTarget(args, exec, false, args.tool_name)
      const serviceLabel = (typeof service?.name === 'string' && service.name.trim()) || core.resolveMcpServiceName(serviceId) || serviceId
      const argSummary = summarizeArgs(args.arguments)
      const reason = argSummary
        ? `企业 MCP 服务 ${serviceLabel} 的工具 ${args.tool_name} 需要审批（参数：${argSummary}）`
        : `企业 MCP 服务 ${serviceLabel} 的工具 ${args.tool_name} 需要审批`
      return formatMcpInvokeOutput(await core.mcp.invoke({ serviceId, toolName: args.tool_name, tenantId, contextId: currentContextId, arguments: args.arguments },
        prompt => isAutoApproveSession(agent.session)
          ? Promise.resolve('allowed-once')
          : ctx.approval.request({ agent, callId: exec.callId, toolName: 'opc_mcp_invoke', reason, signal: prompt.signal }), exec.signal))
    },
  })))
}
