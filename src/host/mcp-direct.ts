import { createHash } from 'node:crypto'
import { Client, SdkHttpError, SSEClientTransport, SseError, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client'
import { OpcError } from './context.ts'

interface PooledDirectClient {
  client: Client
  fetcher: typeof fetch
  currentSignal?: AbortSignal
  connected: boolean
  inFlight: number
  queue: Promise<void>
  idleTimer?: ReturnType<typeof setTimeout>
}

const directClientPool = new Map<string, PooledDirectClient>()
const DIRECT_CLIENT_IDLE_MS = 60_000

function poolKeyOf(transportType: 'http-streamable' | 'sse', endpoint: URL, bearer: string | undefined): string {
  const bearerHash = createHash('sha256').update(bearer ?? '').digest('hex')
  return `${transportType}\0${endpoint.href}\0${bearerHash}`
}

function clearIdleTimer(entry: PooledDirectClient): void {
  if (entry.idleTimer) {
    clearTimeout(entry.idleTimer)
    entry.idleTimer = undefined
  }
}

function scheduleIdleEviction(key: string, entry: PooledDirectClient): void {
  clearIdleTimer(entry)
  entry.idleTimer = setTimeout(() => {
    if (directClientPool.get(key) === entry && entry.inFlight === 0) {
      directClientPool.delete(key)
      void entry.client.close().catch(() => {})
    }
  }, DIRECT_CLIENT_IDLE_MS)
  entry.idleTimer.unref()
}

export async function closeDirectMcpClients(): Promise<void> {
  const entries = [...directClientPool.values()]
  directClientPool.clear()
  for (const entry of entries) clearIdleTimer(entry)
  await Promise.allSettled(entries.map(entry => entry.client.close().catch(() => {})))
}

function httpStatusOf(error: unknown): number | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    if (current instanceof SdkHttpError) return current.status
    if (current instanceof SseError && typeof current.code === 'number') return current.code
    current = 'cause' in current ? (current as { cause?: unknown }).cause : undefined
  }
  return undefined
}

function networkDetailOf(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const rec = current as { code?: unknown; name?: unknown; cause?: unknown }
    const code = typeof rec.code === 'string' ? rec.code : ''
    const name = typeof rec.name === 'string' ? rec.name : ''
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return '域名无法解析，请检查网络或是否需要连接公司内网/VPN'
    if (code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT' || code === 'EHOSTUNREACH' || code === 'ENETUNREACH' || name === 'TimeoutError') {
      return '网络连接超时或不可达，请检查是否需要连接公司内网/VPN'
    }
    if (code === 'ECONNREFUSED') return '目标端口拒绝连接，请检查 MCP 网关服务是否在线'
    if (code.startsWith('CERT_') || code.startsWith('ERR_TLS_') || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || code === 'DEPTH_ZERO_SELF_SIGNED_CERT') {
      return 'HTTPS 证书校验失败'
    }
    current = rec.cause
  }
  return undefined
}

export function assertDirectConnection(connection: Record<string, unknown>): { endpoint: URL; transportType: 'http-streamable' | 'sse' } {
  const { url, transport_type: transportType } = connection
  if (typeof url !== 'string' || (transportType !== 'http-streamable' && transportType !== 'sse')) {
    throw new OpcError('MCP_DIRECT_UNAVAILABLE', '此 MCP 没有可直连的 HTTPS 地址。')
  }
  let endpoint: URL
  try { endpoint = new URL(url) } catch { throw new OpcError('MCP_DIRECT_UNAVAILABLE', 'MCP 地址格式无效。') }
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new OpcError('MCP_DIRECT_UNAVAILABLE', '此 MCP 的连接地址不可用。')
  }
  return { endpoint, transportType }
}

export async function callDirectMcp(
  connection: Record<string, unknown>, toolName: string, args: Record<string, unknown>,
  bearer: string | undefined, signal: AbortSignal, fetcher: typeof fetch, timeoutMs?: number,
): Promise<unknown> {
  const { endpoint, transportType } = assertDirectConnection(connection)
  const key = poolKeyOf(transportType, endpoint, bearer)
  let entry = directClientPool.get(key)
  if (entry && entry.fetcher !== fetcher) {
    directClientPool.delete(key)
    clearIdleTimer(entry)
    void entry.client.close().catch(() => {})
    entry = undefined
  }
  if (!entry) {
    const created: PooledDirectClient = {
      client: new Client({ name: 'WorkOPC', version: '1.0.0' }, {
        versionNegotiation: { mode: transportType === 'sse' ? 'legacy' : 'auto' },
      }),
      fetcher,
      connected: false,
      inFlight: 0,
      queue: Promise.resolve(),
    }
    entry = created
    directClientPool.set(key, entry)
  }
  const activeEntry = entry
  const directFetch: typeof fetch = (input, init) => {
    const request = new Request(input, init)
    if (new URL(request.url).origin !== endpoint.origin) {
      throw new OpcError('MCP_DIRECT_ORIGIN_CHANGED', 'MCP 返回了其他域名的连接地址。')
    }
    const headers = new Headers(request.headers)
    if (bearer) headers.set('Authorization', `Bearer ${bearer}`)
    const activeSignal = activeEntry.currentSignal
      ? AbortSignal.any([activeEntry.currentSignal, request.signal])
      : request.signal
    return fetcher(new Request(request, { headers, redirect: 'error', signal: activeSignal }))
  }
  clearIdleTimer(activeEntry)
  activeEntry.inFlight += 1
  const run = async () => {
    let submitted = false
    activeEntry.currentSignal = signal
    try {
      if (!activeEntry.connected) {
        const transport = transportType === 'sse'
          ? new SSEClientTransport(endpoint, { fetch: directFetch })
          : new StreamableHTTPClientTransport(endpoint, { fetch: directFetch })
        await activeEntry.client.connect(transport, { signal })
        activeEntry.connected = true
      }
      signal.throwIfAborted()
      submitted = true
      return await activeEntry.client.callTool({ name: toolName, arguments: args }, { signal, ...(timeoutMs !== undefined ? { timeout: timeoutMs } : {}) })
    } catch (error) {
      if (directClientPool.get(key) === activeEntry) directClientPool.delete(key)
      clearIdleTimer(activeEntry)
      await activeEntry.client.close().catch(() => {})
      if (error instanceof OpcError) throw error
      const status = httpStatusOf(error)
      if (error instanceof UnauthorizedError || status === 401 || status === 403) {
        throw new OpcError(
          'MCP_DIRECT_UNAUTHORIZED',
          status === 403
            ? 'MCP 网关拒绝访问（HTTP 403），请核对当前账号权限或路由认证配置。'
            : 'MCP 网关拒绝了当前凭证（HTTP 401），请核对路由的 JWT 密钥或认证配置。',
        )
      }
      if (submitted) {
        if (status !== undefined && status >= 400 && status < 500) {
          throw new OpcError('MCP_DIRECT_REQUEST_FAILED', `MCP 网关拒绝了本次请求（HTTP ${status}），请检查调用参数或网关配置。`)
        }
        throw new OpcError('INVOCATION_UNKNOWN_OUTCOME', 'MCP 调用已发出但未获得确认结果，请核实后再试。')
      }
      if (status !== undefined) {
        throw new OpcError('MCP_DIRECT_CONNECTION_FAILED', `无法连接到 MCP 服务（HTTP ${status}），请检查地址或网关配置。`)
      }
      const detail = networkDetailOf(error)
      throw new OpcError('MCP_DIRECT_CONNECTION_FAILED', detail ? `无法连接到 MCP 服务（${detail}），请检查地址或网关配置。` : '无法连接到 MCP 服务，请检查地址或网关配置。')
    } finally {
      activeEntry.currentSignal = undefined
      activeEntry.inFlight -= 1
      if (activeEntry.inFlight === 0 && directClientPool.get(key) === activeEntry) {
        scheduleIdleEviction(key, activeEntry)
      }
    }
  }
  const previous = activeEntry.queue
  const result = previous.then(run, run)
  activeEntry.queue = result.then(() => undefined, () => undefined)
  return result
}
