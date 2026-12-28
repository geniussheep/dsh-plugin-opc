import { OpcError } from './context.ts'

const reasons: Readonly<Record<string, string>> = {
  CONTEXT_CHANGED: '登录账号或工作空间已变化，请重新选择知识库后提问',
  ENTERPRISE_NOT_AUTHENTICATED: '请先登录 OPC 企业账号',
  AUTH_REQUIRED: '企业登录已失效，请重新登录',
  INVALID_ACCESS_TOKEN: '企业登录已失效，请重新登录',
  SESSION_REVOKED: '企业登录已失效，请重新登录',
  SESSION_NOT_AUTHORIZED: '企业会话校验失败，请检查登录状态',
  SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED: '当前账号无法通过 OPC 访问工作空间资源',
  SPACE_FORBIDDEN: '当前账号无权读取该工作空间的知识库',
  SCOPE_MISMATCH: '请求超出本轮指定的知识库或文档范围',
  SEARCH_LIMIT_EXCEEDED: '本轮知识库检索已达到次数上限，请停止继续搜索或等待重试，直接基于已获取信息作答或向用户说明未找到相关内容。',
  RESOURCE_NOT_ACCESSIBLE: '文档或知识库不存在，或当前账号没有读取权限',
  RESOURCE_AUTHORIZATION_FAILED: '平台未能完成知识库权限校验，请联系平台管理员',
  RESOURCE_DIRECTORY_INCOMPLETE: '知识库目录加载不完整，请刷新后重新提问',
  KNOWLEDGE_CONTENT_UNAVAILABLE: '平台未返回文档正文，请联系平台管理员',
  INVALID_PLATFORM_RESPONSE: '平台返回的知识库数据格式异常，请联系平台管理员',
  UPSTREAM_AUTH_REJECTED: '知识库服务拒绝了平台发出的访问凭证，请联系平台管理员',
  UPSTREAM_TIMEOUT: '知识库服务在平台的等待时限内未响应',
  UPSTREAM_NETWORK_ERROR: '平台连接知识库服务失败，已结束本次调用',
  UPSTREAM_UNAVAILABLE: '平台未能从知识库服务获取数据，请联系平台管理员',
  CLIENT_NETWORK_TIMEOUT: 'WorkOPC 等待平台响应超时',
  CLIENT_NETWORK_ERROR: 'WorkOPC 无法连接平台，请检查网络',
  PLATFORM_REQUEST_FAILED: '平台未能完成请求，请联系平台管理员',
}

const TURN_ABORT_CODES = new Set([
  'UPSTREAM_AUTH_REJECTED',
  'AUTH_REQUIRED',
  'INVALID_ACCESS_TOKEN',
  'SESSION_REVOKED',
  'ENTERPRISE_NOT_AUTHENTICATED',
  'SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED',
])

export class KnowledgeToolFailures {
  readonly #failures = new WeakMap<object, { turn: string; error: OpcError }>()
  readonly #turnStats = new WeakMap<object, { turn: string; searchCount: number; searchCache: Map<string, string>; scopeMismatchCount: number }>()

  private statsOf(agent: object, turn: string) {
    const existing = this.#turnStats.get(agent)
    if (existing?.turn === turn) return existing
    const next = { turn, searchCount: 0, searchCache: new Map<string, string>(), scopeMismatchCount: 0 }
    this.#turnStats.set(agent, next)
    return next
  }

  private searchKey(query: string, space?: string, knowledgeBaseId?: string): string {
    return `${query.trim().toLowerCase()}\0${(space ?? '').trim().toLowerCase()}\0${(knowledgeBaseId ?? '').trim().toLowerCase()}`
  }

  cachedSearch(agent: object, turn: string, query: string, space?: string, knowledgeBaseId?: string): string | undefined {
    const cached = this.statsOf(agent, turn).searchCache.get(this.searchKey(query, space, knowledgeBaseId))
    if (cached === undefined) return undefined
    try {
      const parsed = JSON.parse(cached) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return JSON.stringify({
          ...(parsed as Record<string, unknown>),
          duplicate: true,
          hint: '本轮已执行过相同条件的知识库检索，已返回缓存结果，请直接复用或更换不同关键词，不要重复重试。',
        })
      }
    } catch {
    }
    return cached
  }

  recordSearchResult(
    agent: object,
    turn: string,
    query: string,
    space: string | undefined,
    knowledgeBaseId: string | undefined,
    formatted: string,
  ): void {
    this.statsOf(agent, turn).searchCache.set(this.searchKey(query, space, knowledgeBaseId), formatted)
  }

  guardSearch(agent: object, turn: string, _query: string, _space?: string, _knowledgeBaseId?: string, maxPerTurn = 12): void {
    const stats = this.statsOf(agent, turn)
    if (stats.searchCount >= maxPerTurn) {
      throw new OpcError('SEARCH_LIMIT_EXCEEDED', reasons.SEARCH_LIMIT_EXCEEDED)
    }
    stats.searchCount += 1
  }

  assertActive(agent: object, turn: string): void {
    const failure = this.#failures.get(agent)
    if (failure?.turn === turn) throw failure.error
  }

  assertTurnActive(agent: object, turn: string): void {
    const failure = this.#failures.get(agent)
    if (failure?.turn === turn && TURN_ABORT_CODES.has(failure.error.code)) throw failure.error
  }

  async run<T>(agent: object, turn: string, action: string, signal: AbortSignal, operation: () => Promise<T>): Promise<T> {
    this.assertActive(agent, turn)
    try {
      const value = await operation()
      this.assertActive(agent, turn)
      return value
    } catch (error) {
      if (signal.aborted) throw error
      const previous = this.#failures.get(agent)
      if (previous?.turn === turn) throw previous.error
      const code = error instanceof OpcError ? error.code
        : error instanceof Error && error.name === 'TimeoutError' ? 'CLIENT_NETWORK_TIMEOUT'
        : error instanceof TypeError && error.message === 'fetch failed' ? 'CLIENT_NETWORK_ERROR' : ''
      const reason = Object.hasOwn(reasons, code) ? reasons[code] : undefined
      if (!reason) throw error
      const requestId = error instanceof OpcError ? error.requestId : undefined
      const retries = error instanceof OpcError ? error.retries : undefined
      const details = [code]
      if (retries !== undefined) details.push(`网络重试 ${retries} 次`)
      if (requestId) details.push(`请求 ID ${requestId}`)
      let detail = code === 'SCOPE_MISMATCH' && error instanceof OpcError && error.message && error.message !== code ? error.message : reason
      if (code === 'SCOPE_MISMATCH') {
        const stats = this.statsOf(agent, turn)
        stats.scopeMismatchCount += 1
        if (stats.scopeMismatchCount >= 3) {
          detail = `${detail} 已多次超出范围，请停止试探其他空间或知识库，直接省略 space 与 knowledge_base_id 检索或基于已有内容作答。`
        }
      }
      const failure = new OpcError(code, `${action}失败：${detail}（${details.join('，')}）`, requestId, retries)
      if (code === 'SCOPE_MISMATCH' || code === 'RESOURCE_NOT_ACCESSIBLE' || code === 'SPACE_FORBIDDEN' || code === 'SEARCH_LIMIT_EXCEEDED') throw failure
      this.#failures.set(agent, { turn, error: failure })
      throw failure
    }
  }
}
