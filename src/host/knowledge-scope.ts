import { ContextStore, OpcError } from './context.ts'

interface Scope { tenantId: string; knowledgeBaseId: string; epoch: number }
interface Turn { scopes: Scope[]; epoch: number; hits: Set<string> }
interface SessionHit { tenantId: string; knowledgeBaseId?: string; epoch: number }

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function normalizeKnowledgeBaseRef(raw?: string): { contextId?: string; tenantId?: string; knowledgeBaseId?: string } {
  const trimmed = raw?.trim()
  if (!trimmed) return {}
  const withoutScheme = (trimmed.startsWith('opc-kb:') ? trimmed.slice(7) : trimmed).trim()
  if (!withoutScheme) return {}
  const triple = /^([a-f0-9]{32})\/([^/]+)\/([^/]+)$/.exec(withoutScheme)
  if (triple) {
    return {
      contextId: triple[1],
      tenantId: safeDecode(triple[2]),
      knowledgeBaseId: safeDecode(triple[3]),
    }
  }
  const pair = /^([a-f0-9]{32})\/([^/]+)$/.exec(withoutScheme)
  if (pair) {
    return {
      contextId: pair[1],
      knowledgeBaseId: safeDecode(pair[2]),
    }
  }
  return { knowledgeBaseId: withoutScheme }
}

export class KnowledgeScopes {
  #pins = new Map<string, Scope>()
  #turns = new Map<string, Map<string, Turn>>()
  #hitTenants = new Map<string, Map<string, Map<string, string>>>()
  #sessionHits = new Map<string, Map<string, SessionHit>>()
  constructor(private readonly contexts: ContextStore) {}
  pin(session: string, scope: { tenantId: string; knowledgeBaseId: string; contextId: string } | null): void {
    if (!scope) { this.#pins.delete(session); return }
    const snapshot = this.contexts.capture(scope.contextId)
    if (!snapshot.context.spaces.includes(scope.tenantId)) throw new OpcError('SCOPE_MISMATCH')
    this.#pins.set(session, { ...scope, epoch: snapshot.epoch })
  }
  pins(): Record<string, string> { return Object.fromEntries([...this.#pins].filter(([, scope]) => scope.epoch === this.contexts.epoch).map(([session, scope]) => [session, scope.knowledgeBaseId])) }
  pinDetails(): Record<string, { tenantId: string; knowledgeBaseId: string }> {
    return Object.fromEntries([...this.#pins].filter(([, scope]) => scope.epoch === this.contexts.epoch).map(([session, scope]) => [session, { tenantId: scope.tenantId, knowledgeBaseId: scope.knowledgeBaseId }]))
  }
  begin(session: string, turn: string, prompt = ''): void {
    const pinned = this.#pins.get(session)
    const refs = new Set(Array.from(prompt.matchAll(/\[OPC 知识库\]\(opc-kb:([^)]+)\)/g), match => match[1]))
    const parsedScopes: Scope[] = []
    const seen = new Set<string>()
    for (const ref of refs) {
      const triple = /^([a-f0-9]{32})\/([^/]+)\/([^/]+)$/.exec(ref)
      const pair = !triple ? /^([a-f0-9]{32})\/([^/]+)$/.exec(ref) : null
      if (!triple && !pair) throw new OpcError('INVALID_KNOWLEDGE_REFERENCE')
      const refContextId = triple ? triple[1] : pair![1]
      const snapshot = this.contexts.capture(refContextId)
      const tenantId = triple ? decodeURIComponent(triple[2]) : snapshot.context.tenant
      const knowledgeBaseId = decodeURIComponent(triple ? triple[3] : pair![2])
      if (!snapshot.context.spaces.includes(tenantId)) throw new OpcError('SPACE_FORBIDDEN')
      const key = `${tenantId}\0${knowledgeBaseId}`
      if (!seen.has(key)) {
        seen.add(key)
        parsedScopes.push({ tenantId, knowledgeBaseId, epoch: snapshot.epoch })
      }
    }
    const scopes = parsedScopes.length > 0 ? parsedScopes : (pinned && pinned.epoch === this.contexts.epoch ? [pinned] : [])
    this.#hitTenants.get(session)?.delete(turn)
    if (scopes.length === 0) { this.#turns.get(session)?.delete(turn); return }
    const turns = this.#turns.get(session) ?? new Map<string, Turn>()
    turns.set(turn, { scopes, epoch: scopes[0].epoch, hits: new Set() })
    this.#turns.set(session, turns)
  }
  scopesOf(session: string, turn: string): Scope[] {
    this.contexts.capture()
    const current = this.#turns.get(session)?.get(turn)
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError('CONTEXT_CHANGED')
    return current ? current.scopes : []
  }
  scope(session: string, turn: string): (Scope & { hits: Set<string> }) | undefined {
    this.contexts.capture()
    const current = this.#turns.get(session)?.get(turn)
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError('CONTEXT_CHANGED')
    if (!current || current.scopes.length === 0) return undefined
    return { ...current.scopes[0], hits: current.hits }
  }
  resolveSpaceId(space?: string): string | undefined {
    const trimmed = space?.trim()
    if (!trimmed) return undefined
    const detail = this.contexts.capture().context.spacesDetail
    if (!detail?.length) return trimmed
    const needle = trimmed.toLowerCase()
    const byId = detail.find(item => item.id.trim().toLowerCase() === needle)
    if (byId) return byId.id
    const byName = detail.find(item => item.name.trim().toLowerCase() === needle)
    return byName ? byName.id : trimmed
  }
  searchTargets(session: string, turn: string, space?: string, knowledgeBaseId?: string): Array<{ tenant_id: string; knowledge_base_id?: string }> | { all_spaces: true } {
    const resolvedSpace = this.resolveSpaceId(space)
    const parsed = normalizeKnowledgeBaseRef(knowledgeBaseId)
    if (parsed.contextId) this.contexts.capture(parsed.contextId)
    const scopes = this.scopesOf(session, turn)
    if (scopes.length > 0) {
      if (resolvedSpace && parsed.tenantId && resolvedSpace !== parsed.tenantId) {
        throw new OpcError('SCOPE_MISMATCH', '本轮已通过 @ 锁定知识库范围，请直接省略 space 和 knowledge_base_id，仅传 query 检索；不要跨空间或跨知识库试探。')
      }
      const targetSpace = resolvedSpace ?? parsed.tenantId
      const targetKbId = parsed.knowledgeBaseId
      const matched = scopes.filter(s => (!targetSpace || s.tenantId === targetSpace) && (!targetKbId || s.knowledgeBaseId === targetKbId))
      if (matched.length === 0) {
        throw new OpcError('SCOPE_MISMATCH', '本轮已通过 @ 锁定知识库范围，请直接省略 space 和 knowledge_base_id，仅传 query 检索；不要跨空间或跨知识库试探。')
      }
      return matched.map(s => ({ tenant_id: s.tenantId, knowledge_base_id: s.knowledgeBaseId }))
    }
    const targetSpace = resolvedSpace ?? parsed.tenantId
    const targetKbId = parsed.knowledgeBaseId
    if (targetSpace || targetKbId) {
      return [{ tenant_id: targetSpace ?? this.contexts.capture().context.tenant, knowledge_base_id: targetKbId }]
    }
    return { all_spaces: true as const }
  }
  searchParams(session: string, turn: string, space?: string, knowledgeBaseId?: string) {
    const targets = this.searchTargets(session, turn, space, knowledgeBaseId)
    if ('all_spaces' in targets) return targets
    return targets[0]
  }
  recordHits(session: string, turn: string, hits: (string | { id: string; tenantId?: string; knowledgeBaseId?: string })[]): void {
    this.contexts.capture()
    const current = this.#turns.get(session)?.get(turn)
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError('CONTEXT_CHANGED')
    let sessionMap = this.#hitTenants.get(session)
    if (!sessionMap) {
      sessionMap = new Map()
      this.#hitTenants.set(session, sessionMap)
    }
    let turnMap = sessionMap.get(turn)
    if (!turnMap) {
      turnMap = new Map()
      sessionMap.set(turn, turnMap)
    }
    let sessionHitMap = this.#sessionHits.get(session)
    if (!sessionHitMap) {
      sessionHitMap = new Map()
      this.#sessionHits.set(session, sessionHitMap)
    }
    const defaultScope = current?.scopes[0]
    for (const hit of hits) {
      const id = typeof hit === 'string' ? hit : hit.id
      current?.hits.add(id)
      const tenantId = (typeof hit !== 'string' ? hit.tenantId : undefined) ?? defaultScope?.tenantId
      const kbId = (typeof hit !== 'string' ? hit.knowledgeBaseId : undefined) ?? defaultScope?.knowledgeBaseId
      if (tenantId) {
        turnMap.set(id, tenantId)
        sessionHitMap.set(id, { tenantId, knowledgeBaseId: kbId, epoch: this.contexts.epoch })
      } else {
        sessionHitMap.set(id, { tenantId: this.contexts.capture().context.tenant, knowledgeBaseId: kbId, epoch: this.contexts.epoch })
      }
    }
  }
  hitTenant(session: string, turn: string, id: string): string | undefined {
    const fromTurn = this.#hitTenants.get(session)?.get(turn)?.get(id)
    if (fromTurn) return fromTurn
    const fromSession = this.#sessionHits.get(session)?.get(id)
    if (fromSession && fromSession.epoch === this.contexts.epoch) return fromSession.tenantId
    return undefined
  }
  assertReadable(session: string, turn: string, id: string): void {
    const scopes = this.scopesOf(session, turn)
    if (scopes.length === 0) return
    const current = this.#turns.get(session)?.get(turn)
    if (current?.hits.has(id)) return
    const fromSession = this.#sessionHits.get(session)?.get(id)
    if (fromSession && fromSession.epoch === this.contexts.epoch) {
      const allowed = scopes.some(s => s.tenantId === fromSession.tenantId && (!fromSession.knowledgeBaseId || s.knowledgeBaseId === fromSession.knowledgeBaseId))
      if (allowed) return
    }
    if (!current || current.hits.size === 0 || scopes.some(s => id === s.knowledgeBaseId)) {
      throw new OpcError('SCOPE_MISMATCH', '限定知识库模式下必须先调用 opc_knowledge_search 检索并获取命中文档的 knowledge_id，不能直接调用 opc_knowledge_read 或传入知识库 ID')
    }
    throw new OpcError('SCOPE_MISMATCH')
  }
  verifyDocument(session: string, turn: string, tenant: string, knowledgeBaseId: string): void {
    const scopes = this.scopesOf(session, turn)
    if (scopes.length > 0 && !scopes.some(s => s.tenantId === tenant && s.knowledgeBaseId === knowledgeBaseId)) {
      throw new OpcError('SCOPE_MISMATCH')
    }
  }
  end(session: string, turn: string): void {
    this.#turns.get(session)?.delete(turn)
    this.#hitTenants.get(session)?.delete(turn)
  }
  clear(): void {
    this.#pins.clear()
    this.#turns.clear()
    this.#hitTenants.clear()
    this.#sessionHits.clear()
  }
}
