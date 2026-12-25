import { contextId, OpcError } from './context.ts'
import type { OpcCore } from './core.ts'
import { mcpMountName } from './mcp-mount.ts'

interface McpTarget {
  serviceId: string
  tenantId?: string
  contextId: string
  service?: Record<string, unknown>
}

function parseMcpRef(raw: string): { contextId: string; tenantId: string; serviceId: string } {
  const match = /^([a-f0-9]{32})\/([^\s/()]+)\/([^\s/()]+)$/u.exec(raw)
  if (!match) throw new OpcError('INVALID_MCP_REFERENCE', 'MCP 引用无效，请重新选择服务。')
  try {
    return { contextId: match[1], tenantId: decodeURIComponent(match[2]), serviceId: decodeURIComponent(match[3]) }
  } catch {
    throw new OpcError('INVALID_MCP_REFERENCE', 'MCP 引用无效，请重新选择服务。')
  }
}

function formatServiceCandidates(services: Record<string, unknown>[]): string {
  return services
    .slice(0, 6)
    .map(svc => {
      const name = typeof svc.name === 'string' && svc.name.trim() ? svc.name.trim() : String(svc.service_id ?? '')
      const tenant = typeof svc.tenant_name === 'string' && svc.tenant_name.trim()
        ? svc.tenant_name.trim()
        : String(svc.tenant_id ?? '')
      return tenant ? `${name}（空间 ${tenant}）` : name
    })
    .join('、')
}

function serviceHasTool(service: Record<string, unknown>, toolName: string): boolean {
  if (!Array.isArray(service.tools)) return false
  return service.tools.some(item => {
    if (typeof item === 'string') return item === toolName
    return Boolean(item && typeof item === 'object' && 'name' in item && item.name === toolName)
  })
}

function collectMcpRefs(prompt: string, core: OpcCore, spaces: readonly string[]): Array<{ serviceId: string; tenantId: string }> {
  const scopes = new Map<string, { serviceId: string; tenantId: string }>()
  for (const [, raw] of prompt.matchAll(/\[OPC MCP\]\(opc-mcp:([^)]+)\)/gu)) {
    const parsed = parseMcpRef(raw)
    core.auth.contexts.capture(parsed.contextId)
    if (!spaces.includes(parsed.tenantId)) throw new OpcError('SPACE_FORBIDDEN')
    scopes.set(`${parsed.tenantId}\0${parsed.serviceId}`, { serviceId: parsed.serviceId, tenantId: parsed.tenantId })
  }
  return [...scopes.values()]
}

function matchMcpServices(services: Record<string, unknown>[], serviceId: string): Record<string, unknown>[] {
  const isAlias = /^opc-[a-f0-9]{16}$/u.test(serviceId)
  const exactId = services.filter(service => service.service_id === serviceId)
  if (exactId.length) return exactId
  if (isAlias) {
    const aliasMatches = services.filter(service => mcpMountName(String(service.service_id)) === serviceId)
    if (aliasMatches.length) return aliasMatches
  }
  const needle = serviceId.toLowerCase()
  const exactName = services.filter(service => typeof service.name === 'string' && service.name.trim().toLowerCase() === needle)
  if (exactName.length) return exactName
  const compactNeedle = needle.replace(/\s+/gu, '')
  const compactName = services.filter(service => typeof service.name === 'string' && service.name.replace(/\s+/gu, '').toLowerCase() === compactNeedle)
  if (compactName.length) return compactName
  const fuzzyName = services.filter(service => typeof service.name === 'string' && service.name.toLowerCase().includes(needle))
  if (fuzzyName.length) return fuzzyName
  return services.filter(service => typeof service.name === 'string' && service.name.replace(/\s+/gu, '').toLowerCase().includes(compactNeedle))
}

export async function resolveMcpTarget(core: OpcCore, input: { service_id?: string; tenant_id?: string }, prompt: string,
  signal: AbortSignal, requireCatalog = false, options?: { sessionPrompts?: string[]; toolName?: string }): Promise<McpTarget> {
  signal.throwIfAborted()
  const captured = core.auth.contexts.capture()
  const currentId = contextId(captured.context)
  const turnRefs = collectMcpRefs(prompt, core, captured.context.spaces)
  const alias = (id: string) => /^opc-[a-f0-9]{16}$/u.test(id)
  let serviceId = input.service_id?.trim()
  let tenantId = input.tenant_id?.trim()

  if (turnRefs.length) {
    const selected = turnRefs.filter(scope =>
      (!tenantId || tenantId === scope.tenantId) &&
      (!serviceId || serviceId === scope.serviceId || serviceId === mcpMountName(scope.serviceId)))
    if (selected.length === 1) {
      serviceId = selected[0].serviceId
      tenantId = selected[0].tenantId
    } else if (selected.length > 1) {
      throw new OpcError('MCP_SERVICE_REQUIRED', '本轮选择了多个 MCP 服务，请指定其中一个服务。')
    } else {
      if (!serviceId) throw new OpcError('MCP_SCOPE_MISMATCH', '请使用本轮 @ 选择的 MCP 服务和所属空间。')
      const body = await core.listMcpServices()
      captured.assertCurrent()
      signal.throwIfAborted()
      const rows = (body.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
      const turnKeys = new Set(turnRefs.filter(scope => !tenantId || tenantId === scope.tenantId).map(scope => `${scope.tenantId}\0${scope.serviceId}`))
      const scopedRows = rows.filter(svc => typeof svc.service_id === 'string' && typeof svc.tenant_id === 'string' &&
        turnKeys.has(`${svc.tenant_id}\0${svc.service_id}`))
      const matches = matchMcpServices(scopedRows, serviceId)
      if (!matches.length) throw new OpcError('MCP_SCOPE_MISMATCH', '请使用本轮 @ 选择的 MCP 服务和所属空间。')
      if (matches.length !== 1) throw new OpcError('MCP_SERVICE_REQUIRED', `匹配到多个 MCP 服务：${formatServiceCandidates(matches)}，请提供更精确的服务名称或指定 tenant_id。`)
      const service = matches[0]
      return { serviceId: String(service.service_id), tenantId: String(service.tenant_id), contextId: currentId, service }
    }
  } else if (serviceId && serviceId.startsWith('opc-mcp:')) {
    const parsed = parseMcpRef(serviceId.slice('opc-mcp:'.length))
    core.auth.contexts.capture(parsed.contextId)
    if (!captured.context.spaces.includes(parsed.tenantId)) throw new OpcError('SPACE_FORBIDDEN')
    if (tenantId && tenantId !== parsed.tenantId) throw new OpcError('MCP_SCOPE_MISMATCH', '请使用本轮 @ 选择的 MCP 服务和所属空间。')
    serviceId = parsed.serviceId
    tenantId = parsed.tenantId
  } else if (!serviceId && options?.sessionPrompts?.length) {
    const sessionScopes = new Map<string, { serviceId: string; tenantId: string }>()
    for (const item of options.sessionPrompts) {
      for (const ref of collectMcpRefs(item, core, captured.context.spaces)) {
        const key = `${ref.tenantId}\0${ref.serviceId}`
        if (!sessionScopes.has(key)) sessionScopes.set(key, ref)
      }
    }
    const candidates = [...sessionScopes.values()].filter(scope => !tenantId || tenantId === scope.tenantId)
    if (candidates.length === 1) {
      serviceId = candidates[0].serviceId
      tenantId = candidates[0].tenantId
    } else if (candidates.length > 1) {
      if (!options.toolName) {
        serviceId = candidates[0].serviceId
        tenantId = candidates[0].tenantId
      } else {
        const body = await core.listMcpServices()
        captured.assertCurrent()
        signal.throwIfAborted()
        const rows = (body.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
        const candidateKeys = new Set(candidates.map(c => `${c.tenantId}\0${c.serviceId}`))
        const toolMatches = rows.filter(svc =>
          typeof svc.service_id === 'string' && typeof svc.tenant_id === 'string' &&
          candidateKeys.has(`${svc.tenant_id}\0${svc.service_id}`) && serviceHasTool(svc, options.toolName!))
        if (toolMatches.length === 1) {
          const svc = toolMatches[0]
          return { serviceId: String(svc.service_id), tenantId: String(svc.tenant_id), contextId: currentId, service: svc }
        }
        const candidateList = formatServiceCandidates(rows.filter(svc =>
          typeof svc.service_id === 'string' && typeof svc.tenant_id === 'string' &&
          candidateKeys.has(`${svc.tenant_id}\0${svc.service_id}`)))
        throw new OpcError('MCP_SERVICE_REQUIRED', `本会话涉及多个 MCP 服务（${candidateList}），请通过 service_id（支持服务名）或 @ 指定具体服务。`)
      }
    }
  }

  if (!serviceId && options?.toolName) {
    const body = await core.listMcpServices()
    captured.assertCurrent()
    signal.throwIfAborted()
    const rows = (body.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
    const toolMatches = rows.filter(svc =>
      typeof svc.service_id === 'string' && typeof svc.tenant_id === 'string' &&
      captured.context.spaces.includes(svc.tenant_id) && (!tenantId || svc.tenant_id === tenantId) &&
      serviceHasTool(svc, options.toolName!))
    if (toolMatches.length === 1) {
      const svc = toolMatches[0]
      return { serviceId: String(svc.service_id), tenantId: String(svc.tenant_id), contextId: currentId, service: svc }
    }
    if (toolMatches.length > 1) {
      throw new OpcError('MCP_SERVICE_REQUIRED', `匹配到多个提供工具 ${options.toolName} 的 MCP 服务：${formatServiceCandidates(toolMatches)}，请通过 service_id（支持服务名）或 @ 指定具体服务。`)
    }
  }

  if (!serviceId) throw new OpcError('MCP_SERVICE_REQUIRED', '请先 @ 选择 MCP 服务，或指定服务 ID 或服务名称。')
  if (tenantId && !captured.context.spaces.includes(tenantId)) throw new OpcError('SPACE_FORBIDDEN')
  const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(serviceId)
  if (!requireCatalog && !turnRefs.length && !alias(serviceId) && (looksLikeUuid || core.resolveMcpServiceTenant(serviceId))) {
    return { serviceId, tenantId: tenantId || core.resolveMcpServiceTenant(serviceId), contextId: currentId }
  }

  const body = await core.listMcpServices()
  captured.assertCurrent()
  signal.throwIfAborted()
  const rows = (body.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
  const services = rows.filter(service => typeof service.service_id === 'string' && typeof service.tenant_id === 'string' &&
    captured.context.spaces.includes(service.tenant_id) && (!tenantId || service.tenant_id === tenantId))
  const matches = matchMcpServices(services, serviceId)
  if (!matches.length) throw new OpcError('MCP_SERVICE_NOT_FOUND', '当前空间找不到可用的 MCP 服务，请核对服务名称或从 @ 菜单选择。')
  if (matches.length !== 1) throw new OpcError('MCP_SERVICE_REQUIRED', `匹配到多个 MCP 服务：${formatServiceCandidates(matches)}，请提供更精确的服务名称、指定 tenant_id 或用 @ 选择。`)
  const service = matches[0]
  return { serviceId: String(service.service_id), tenantId: String(service.tenant_id), contextId: currentId, service }
}
