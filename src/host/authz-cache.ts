import { AuthManager } from './auth.ts'
import { OpcError } from './context.ts'

export interface ResourceItem {
  tenant_id: string; tenant_name?: string; source_tenant_id?: string; source_tenant_name?: string; permission?: string; availability: string; catalog_id?: string; knowledge_base_id?: string
  name: string; version?: string; bundle_sha256?: string; description?: string
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OpcError('INVALID_PLATFORM_RESPONSE')
  return value as Record<string, unknown>
}
export function resourceItem(value: unknown): ResourceItem {
  const item = object(value)
  if (typeof item.tenant_id !== 'string' || typeof item.name !== 'string' || typeof item.availability !== 'string') throw new OpcError('INVALID_PLATFORM_RESPONSE')
  return {
    tenant_id: item.tenant_id, name: item.name, availability: item.availability,
    tenant_name: typeof item.tenant_name === 'string' ? item.tenant_name : undefined,
    source_tenant_id: typeof item.source_tenant_id === 'string' ? item.source_tenant_id : undefined,
    source_tenant_name: typeof item.source_tenant_name === 'string' ? item.source_tenant_name : undefined,
    permission: typeof item.permission === 'string' ? item.permission : undefined,
    catalog_id: typeof item.catalog_id === 'string' ? item.catalog_id : undefined,
    knowledge_base_id: typeof item.knowledge_base_id === 'string' ? item.knowledge_base_id : undefined,
    version: typeof item.version === 'string' ? item.version : undefined,
    bundle_sha256: typeof item.bundle_sha256 === 'string' ? item.bundle_sha256 : undefined,
    description: typeof item.description === 'string' ? item.description : undefined,
  }
}

export function resourceAccessRank(tenantId: string, sourceTenantId?: string, permission?: string): number {
  if (!sourceTenantId || sourceTenantId === tenantId) return 4
  if (permission === 'admin') return 3
  if (permission === 'editor') return 2
  if (permission === 'viewer') return 1
  return 0
}

export function dedupeResources(items: ResourceItem[]): ResourceItem[] {
  const bestIdx = new Map<string, number>()
  const out: ResourceItem[] = []
  for (const item of items) {
    const owner = item.source_tenant_id || item.tenant_id
    const resourceId = item.catalog_id ?? item.knowledge_base_id ?? item.name
    const kind = item.catalog_id ? 'skill' : 'kb'
    const key = `${kind}\0${owner}\0${resourceId}`
    const idx = bestIdx.get(key)
    if (idx !== undefined) {
      const cur = out[idx]
      const curRank = resourceAccessRank(cur.tenant_id, cur.source_tenant_id, cur.permission)
      const newRank = resourceAccessRank(item.tenant_id, item.source_tenant_id, item.permission)
      if (newRank > curRank || (newRank === curRank && item.tenant_id < cur.tenant_id)) {
        out[idx] = item
      }
      continue
    }
    bestIdx.set(key, out.length)
    out.push(item)
  }
  return out
}

/** Cache keys include the captured epoch; late authorization never crosses identities. */
export class ResourceAuthorization {
  #entries = new Map<string, { expires: number; item: ResourceItem }>()
  #sessionExpires = 0
  #sessionInflight?: { epoch: number; promise: Promise<void> }
  #epoch = -1
  constructor(private readonly auth: AuthManager, private readonly onRevoked: (tenant: string, catalog: string) => Promise<void>) {}
  private sync(): void {
    if (this.#epoch === this.auth.contexts.epoch) return
    this.#entries.clear(); this.#sessionExpires = 0; this.#sessionInflight = undefined; this.#epoch = this.auth.contexts.epoch
  }
  async session(): Promise<void> {
    this.sync()
    const captured = this.auth.contexts.capture()
    if (this.#sessionExpires > Date.now()) return
    if (this.#sessionInflight?.epoch === captured.epoch) return this.#sessionInflight.promise
    const promise = (async () => {
      let token = await this.auth.token(); captured.assertCurrent()
      let response = await this.auth.http.request('/integration/v1/session', { token, signal: captured.signal })
      captured.assertCurrent()
      if (response.status !== 200) {
        let code = (response.body.error as { code?: string } | undefined)?.code
        if (code === 'SESSION_REVOKED' || code === 'SUBJECT_NOT_PROVISIONED') {
          await this.auth.invalidateSession(code, 'authz-cache', response.status)
          throw new OpcError(code)
        }
        if (response.status === 401) {
          token = await this.auth.forceRefresh(token)
          captured.assertCurrent()
          response = await this.auth.http.request('/integration/v1/session', { token, signal: captured.signal })
          captured.assertCurrent()
          if (response.status !== 200) {
            code = (response.body.error as { code?: string } | undefined)?.code
            if (response.status === 401 || code === 'SESSION_REVOKED' || code === 'SUBJECT_NOT_PROVISIONED') {
              await this.auth.invalidateSession(code ?? 'SESSION_REVOKED', 'authz-cache', response.status)
            }
            throw new OpcError(code ?? 'SESSION_NOT_AUTHORIZED')
          }
        } else {
          throw new OpcError(code ?? 'SESSION_NOT_AUTHORIZED')
        }
      }
      if (!Array.isArray(response.body.spaces) || response.body.spaces.length === 0) throw new OpcError('SPACE_FORBIDDEN')
      this.#sessionExpires = Date.now() + 60_000
    })().finally(() => {
      if (this.#sessionInflight?.promise === promise) this.#sessionInflight = undefined
    })
    this.#sessionInflight = { epoch: captured.epoch, promise }
    return promise
  }
  async knowledge(tenant: string, id: string, list: () => Promise<ResourceItem[]>): Promise<ResourceItem> {
    this.sync()
    const captured = this.auth.contexts.capture()
    if (!captured.context.spaces.includes(tenant)) throw new OpcError('SPACE_FORBIDDEN')
    await this.session(); captured.assertCurrent()
    const key = JSON.stringify(['knowledge', tenant, id])
    const cached = this.#entries.get(key)
    if (cached && cached.expires > Date.now()) return cached.item
    const items = await list(); captured.assertCurrent()
    const item = items.find(item => item.tenant_id === tenant && item.knowledge_base_id === id && item.availability === 'available')
    if (!item) { this.#entries.delete(key); throw new OpcError('RESOURCE_NOT_ACCESSIBLE') }
    this.#entries.set(key, { item, expires: Date.now() + 30_000 })
    return item
  }
  async catalog(tenant: string, catalog: string): Promise<ResourceItem> {
    this.sync()
    const captured = this.auth.contexts.capture()
    if (!captured.context.spaces.includes(tenant)) throw new OpcError('SPACE_FORBIDDEN')
    try { await this.session() } catch (error) {
      if (error instanceof OpcError && error.code === 'SPACE_FORBIDDEN') await this.onRevoked(tenant, catalog)
      throw error
    }
    captured.assertCurrent()
    const key = JSON.stringify([tenant, catalog])
    const cached = this.#entries.get(key)
    if (cached && cached.expires > Date.now()) return cached.item
    const token = await this.auth.token(); captured.assertCurrent()
    const response = await this.auth.http.request(`/integration/v1/resources/skills/${encodeURIComponent(catalog)}?tenant_id=${encodeURIComponent(tenant)}`, { token, signal: captured.signal })
    captured.assertCurrent()
    if ([403, 404].includes(response.status)) { await this.onRevoked(tenant, catalog); throw new OpcError('RESOURCE_NOT_ACCESSIBLE') }
    if (response.status !== 200) throw new OpcError('RESOURCE_AUTHORIZATION_FAILED')
    const item = resourceItem(response.body.item)
    if (item.tenant_id !== tenant || item.catalog_id !== catalog || item.availability !== 'available') throw new OpcError('RESOURCE_NOT_ACCESSIBLE')
    this.#entries.set(key, { item, expires: Date.now() + 30_000 })
    return item
  }
}
