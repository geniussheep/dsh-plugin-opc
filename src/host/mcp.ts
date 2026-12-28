import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { AuthManager } from './auth.ts'
import { OpcError } from './context.ts'
import type { PlatformResponse } from './http.ts'
import { assertDirectConnection, callDirectMcp } from './mcp-direct.ts'

export type ApprovalOutcome = 'allowed-once' | 'rejected' | 'cancelled' | 'unavailable'
export interface ApprovalPrompt { serviceId: string; toolName: string; arguments: Record<string, unknown>; invocationId: string; signal: AbortSignal }
export type RequestApproval = (prompt: ApprovalPrompt) => Promise<ApprovalOutcome>
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
function mcpErrorMessage(code: string): string | undefined {
  switch (code) {
    case 'MCP_INVOCATION_DENIED': return 'MCP 工具调用被拒绝：请确认审批状态或将底部权限模式保持在“工作区内修改”并点击允许。'
    case 'INVOCATION_UNKNOWN_OUTCOME': return 'MCP 调用结果未知（可能已超时或网络中断），为避免重复提交写操作，请先核实结果后再手动重试。'
    case 'MCP_INVOCATION_FAILED': return 'MCP 工具执行失败，请检查传入参数或联系管理员排查上游服务日志。'
    case 'MCP_INVOCATION_CANCELLED': return 'MCP 工具调用已取消。'
    case 'MCP_OAUTH_REQUIRED': return '该 MCP 服务需要额外的 OAuth 授权，请先在工作台完成授权后再试。'
    case 'SPACE_FORBIDDEN': return '当前账号无权访问目标空间的 MCP 服务，请核对所选空间或重新 @ 选择服务。'
    case 'DECISION_CONFLICT': return 'MCP 审批状态已变更或已过期，请重新发起调用。'
    default: return undefined
  }
}
function checked(response: PlatformResponse): Record<string, unknown> {
  if (response.status >= 400) {
    const error = record(response.body.error)
    const code = String(error.code ?? 'MCP_REQUEST_FAILED')
    const found = error.request_id ?? response.body.request_id ?? response.headers?.get('x-request-id')
    const requestId = typeof found === 'string' && /^[\w-]{1,80}$/u.test(found) ? found : undefined
    const message = code === '1003'
      ? `找不到 MCP 服务或调用记录（1003）。请核对服务及所属空间。${requestId ? ` 请求编号 ${requestId}` : ''}`
      : mcpErrorMessage(code)
    throw new OpcError(code, message, requestId)
  }
  return response.body
}
function invocation(body: Record<string, unknown>): Record<string, unknown> {
  const data = record(body.data)
  return record(data.invocation).invocation_id ? record(data.invocation) : data.invocation_id ? data : record(body.approval).invocation_id ? record(body.approval) : body
}
function directToolRequiresApproval(toolEntry: unknown): boolean {
  const rec = record(toolEntry)
  if (rec.require_approval === true) return true
  const risk = typeof rec.risk === 'string' ? rec.risk.trim().toLowerCase() : ''
  return Boolean(risk) && risk !== 'read' && risk !== 'probe'
}

function mcpFailureDetail(current: Record<string, unknown>): string {
  const raw = typeof current.error === 'string' ? current.error : typeof current.error_message === 'string' ? current.error_message : ''
  const trimmed = raw.trim()
  if (!trimmed) return mcpErrorMessage('MCP_INVOCATION_FAILED')!
  const detail = trimmed.length > 300 ? `${trimmed.slice(0, 297)}...` : trimmed
  return `${mcpErrorMessage('MCP_INVOCATION_FAILED')}（${detail}）`
}

export class McpBridge {
  constructor(
    private readonly auth: AuthManager,
    private readonly options = { pollMs: 1000, timeoutMs: 120_000 },
    private readonly catalog?: (forceRefresh?: boolean) => Promise<Record<string, unknown>>,
    private readonly fetcher: typeof fetch = fetch,
  ) {}
  async invoke(input: { serviceId: string; toolName: string; arguments?: Record<string, unknown>; contextId?: string; tenantId?: string }, approve: RequestApproval, signal?: AbortSignal): Promise<unknown> {
    const captured = this.auth.contexts.capture(input.contextId)
    const targetTenant = input.tenantId || captured.context.tenant
    if (!captured.context.spaces.includes(targetTenant)) throw new OpcError('SPACE_FORBIDDEN', mcpErrorMessage('SPACE_FORBIDDEN'))
    const cancelSignal = AbortSignal.any([captured.signal, ...(signal ? [signal] : [])])
    const makeExecSignal = () => AbortSignal.any([captured.signal, AbortSignal.timeout(this.options.timeoutMs), ...(signal ? [signal] : [])])
    let phaseSignal: AbortSignal = makeExecSignal()
    let catalog = await this.catalog?.()
    captured.assertCurrent(); phaseSignal.throwIfAborted()
    if (catalog?.direct_mcp === true) {
      const tool = input.toolName.trim()
      const findDirect = (cat: Record<string, unknown> | undefined) => {
        const services = record(cat?.data).services
        const service = Array.isArray(services) ? services.map(record).find(
          row => row.service_id === input.serviceId && row.tenant_id === targetTenant,
        ) : undefined
        const toolEntry = service && Array.isArray(service.tools)
          ? service.tools.find(item => item === tool || record(item).name === tool)
          : undefined
        return { service, toolEntry }
      }
      let { service, toolEntry } = findDirect(catalog)
      if (!service || toolEntry === undefined) {
        catalog = await this.catalog?.(true)
        captured.assertCurrent(); phaseSignal.throwIfAborted()
        ;({ service, toolEntry } = findDirect(catalog))
      }
      if (!service) throw new OpcError('MCP_SERVICE_NOT_FOUND')
      if (toolEntry === undefined) {
        throw new OpcError('MCP_TOOL_NOT_FOUND', '该工具未出现在当前企业 MCP 目录中。')
      }
      const connection = record(service.connection)
      assertDirectConnection(connection)
      const args = structuredClone(input.arguments ?? {})
      if (directToolRequiresApproval(toolEntry)) {
        phaseSignal = cancelSignal
        let onAbort: (() => void) | undefined
        let outcome: ApprovalOutcome
        try {
          outcome = await Promise.race([
            approve({ serviceId: input.serviceId, toolName: tool, arguments: args, invocationId: randomUUID(), signal: cancelSignal }),
            new Promise<never>((_, reject) => {
              if (cancelSignal.aborted) reject(cancelSignal.reason)
              else {
                onAbort = () => reject(cancelSignal.reason)
                cancelSignal.addEventListener('abort', onAbort, { once: true })
              }
            }),
          ])
        } catch (error) {
          captured.assertCurrent()
          if (signal?.aborted) throw new OpcError('MCP_INVOCATION_CANCELLED', mcpErrorMessage('MCP_INVOCATION_CANCELLED'))
          throw error
        } finally {
          if (onAbort) cancelSignal.removeEventListener('abort', onAbort)
        }
        captured.assertCurrent()
        if (signal?.aborted) throw new OpcError('MCP_INVOCATION_CANCELLED', mcpErrorMessage('MCP_INVOCATION_CANCELLED'))
        if (outcome === 'rejected') throw new OpcError('MCP_INVOCATION_DENIED', mcpErrorMessage('MCP_INVOCATION_DENIED'))
        if (outcome !== 'allowed-once') throw new OpcError('MCP_INVOCATION_CANCELLED', mcpErrorMessage('MCP_INVOCATION_CANCELLED'))
        phaseSignal = makeExecSignal()
      }
      const bearer = connection.work_bearer === true ? await this.auth.token() : undefined
      captured.assertCurrent(); phaseSignal.throwIfAborted()
      const result = await callDirectMcp(connection, tool, args, bearer, phaseSignal, this.fetcher, this.options.timeoutMs)
      captured.assertCurrent()
      return result
    }
    const tenant = encodeURIComponent(targetTenant)
    let submitted = false
    const request = async (path: string, activeSignal: AbortSignal, body?: unknown) => {
      activeSignal.throwIfAborted(); captured.assertCurrent()
      const token = await this.auth.token(); captured.assertCurrent(); activeSignal.throwIfAborted()
      return this.auth.http.request(path, { body, token, signal: activeSignal, timeoutMs: this.options.timeoutMs })
    }
    try {
      const args = structuredClone(input.arguments ?? {})
      submitted = true
      const response = await request('/integration/v1/mcp/invoke', phaseSignal, { service_id: input.serviceId, tool_name: input.toolName, arguments: args, tenant_id: targetTenant, idempotency_key: randomUUID() })
      captured.assertCurrent()
      const body = checked(response)
      let current = invocation(body)
      let id = current.invocation_id
      const approvalRequired = body.code === 'MCP_APPROVAL_REQUIRED' || record(body.error).code === 'MCP_APPROVAL_REQUIRED' || current.status === 'waiting_approval'
      if (approvalRequired) {
        if (typeof id !== 'string') throw new OpcError('INVALID_APPROVAL_RESPONSE')
        const path = `/integration/v1/mcp/invocations/${encodeURIComponent(id)}`
        if (!current.args_digest || !current.policy_version) current = invocation(checked(await request(`${path}?tenant=${tenant}`, phaseSignal)))
        if (typeof current.args_digest !== 'string' || typeof current.policy_version !== 'string') throw new OpcError('INVALID_APPROVAL_RESPONSE')
        const approvedArgsDigest = current.args_digest
        phaseSignal = cancelSignal
        let onAbort: (() => void) | undefined
        const outcome = await Promise.race([
          approve({ serviceId: input.serviceId, toolName: input.toolName, arguments: args, invocationId: id, signal: cancelSignal }),
          new Promise<never>((_, reject) => {
            if (cancelSignal.aborted) reject(cancelSignal.reason)
            else {
              onAbort = () => reject(cancelSignal.reason)
              cancelSignal.addEventListener('abort', onAbort, { once: true })
            }
          }),
        ]).finally(() => {
          if (onAbort) cancelSignal.removeEventListener('abort', onAbort)
        })
        captured.assertCurrent(); cancelSignal.throwIfAborted()
        if (outcome !== 'allowed-once' && outcome !== 'rejected') throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', mcpErrorMessage('INVOCATION_UNKNOWN_OUTCOME'))
        phaseSignal = makeExecSignal()
        if (outcome === 'rejected') {
          try {
            checked(await request(`${path}/decision?tenant=${tenant}`, phaseSignal, { decision: 'deny', args_digest: current.args_digest, policy_version: current.policy_version }))
          } catch (err) {
            if (!(err instanceof OpcError) || (err.code !== 'DECISION_CONFLICT' && err.code !== 'INVOCATION_EXPIRED')) throw err
          }
          captured.assertCurrent()
          throw new OpcError('MCP_INVOCATION_DENIED', mcpErrorMessage('MCP_INVOCATION_DENIED'))
        }
        try {
          const decided = checked(await request(`${path}/decision?tenant=${tenant}`, phaseSignal, { decision: 'approve', args_digest: current.args_digest, policy_version: current.policy_version }))
          captured.assertCurrent()
          current = invocation(decided)
        } catch (err) {
          if (!(err instanceof OpcError) || (err.code !== 'INVOCATION_EXPIRED' && err.code !== 'DECISION_CONFLICT')) throw err
          if (err.code === 'DECISION_CONFLICT') {
            const latest = invocation(checked(await request(`${path}?tenant=${tenant}`, phaseSignal)))
            captured.assertCurrent()
            if (latest.status !== 'failed' || latest.error !== 'expired') throw err
          }
          const retryResponse = await request('/integration/v1/mcp/invoke', phaseSignal, { service_id: input.serviceId, tool_name: input.toolName, arguments: args, tenant_id: targetTenant, idempotency_key: randomUUID() })
          captured.assertCurrent()
          const retryBody = checked(retryResponse)
          current = invocation(retryBody)
          id = current.invocation_id
          if (typeof id !== 'string') {
            if (retryResponse.status !== 200) throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', mcpErrorMessage('INVOCATION_UNKNOWN_OUTCOME'))
            return retryBody.result ?? retryBody.data ?? retryBody
          }
          const retryApprovalRequired = retryBody.code === 'MCP_APPROVAL_REQUIRED' || record(retryBody.error).code === 'MCP_APPROVAL_REQUIRED' || current.status === 'waiting_approval'
          if (retryApprovalRequired) {
            const retryPath = `/integration/v1/mcp/invocations/${encodeURIComponent(id)}`
            if (!current.args_digest || !current.policy_version) current = invocation(checked(await request(`${retryPath}?tenant=${tenant}`, phaseSignal)))
            if (typeof current.args_digest !== 'string' || typeof current.policy_version !== 'string') throw new OpcError('INVALID_APPROVAL_RESPONSE')
            if (current.args_digest !== approvedArgsDigest) throw new OpcError('DECISION_CONFLICT', mcpErrorMessage('DECISION_CONFLICT'))
            const retryDecided = checked(await request(`${retryPath}/decision?tenant=${tenant}`, phaseSignal, { decision: 'approve', args_digest: current.args_digest, policy_version: current.policy_version }))
            captured.assertCurrent()
            current = invocation(retryDecided)
          }
        }
      }
      if (typeof id !== 'string') {
        if (response.status !== 200) throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', mcpErrorMessage('INVOCATION_UNKNOWN_OUTCOME'))
        return body.result ?? body.data ?? body
      }
      for (;;) {
        captured.assertCurrent(); phaseSignal.throwIfAborted()
        switch (current.status) {
          case 'succeeded': return current.result
          case 'failed': throw new OpcError('MCP_INVOCATION_FAILED', mcpFailureDetail(current))
          case 'cancelled': throw new OpcError('MCP_INVOCATION_CANCELLED', mcpErrorMessage('MCP_INVOCATION_CANCELLED'))
          case 'denied': throw new OpcError('MCP_INVOCATION_DENIED', mcpErrorMessage('MCP_INVOCATION_DENIED'))
          case 'unknown_outcome': throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', mcpErrorMessage('INVOCATION_UNKNOWN_OUTCOME'))
          case 'waiting_oauth': throw new OpcError('MCP_OAUTH_REQUIRED', mcpErrorMessage('MCP_OAUTH_REQUIRED'))
        }
        await delay(this.options.pollMs, undefined, { signal: phaseSignal })
        current = invocation(checked(await request(`/integration/v1/mcp/invocations/${encodeURIComponent(id)}?tenant=${tenant}`, phaseSignal)))
      }
    } catch (error) {
      if (submitted && (phaseSignal.aborted || !(error instanceof OpcError))) throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', mcpErrorMessage('INVOCATION_UNKNOWN_OUTCOME'))
      throw error
    }
  }
}
