import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { hostname, platform, arch } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { ContextStore, OpcError, type EnterpriseContext } from './context.ts'
import { parsePlatformBaseUrl, PlatformHttp, TokenRefresh, type PlatformResponse } from './http.ts'

export type AuthStatus = 'restoring' | 'signed_in' | 'signed_out' | 'restore_failed'
export interface AuthDiagnosticEvent {
  source: string
  action: string
  code?: string
  httpStatus?: number
  at: string
}
export interface StoredGrant {
  refreshToken: string
  platformBaseUrl: string
  lastContext: EnterpriseContext
  deviceId?: string
}
export interface GrantStore {
  read(): Promise<StoredGrant | undefined>
  write(value: StoredGrant): Promise<void>
  delete(): Promise<void>
  runExclusiveRefresh?<T>(
    task: (current: StoredGrant | undefined) => Promise<{ next?: StoredGrant; result: T }>,
  ): Promise<T>
}
export interface PublicAuthState {
  signedIn: boolean
  authStatus: AuthStatus
  loginInProgress: boolean
  loginAuthorizeUrl?: string
  loginError?: { code: string; message: string }
  restoreError?: { code: string; message: string }
  lastSignOutReason?: { code: string; message: string; at: string }
  context: EnterpriseContext | null
  hostClientName: HostClientName
}
export interface AuthManagerOptions {
  homeDir?: string
  deviceId?: string
  retryDelaysMs?: readonly number[]
  onDiagnostic?: (event: AuthDiagnosticEvent) => void
}
const HARD_REVOCATION_CODES = new Set(['REFRESH_REUSE_DETECTED', 'SESSION_REVOKED', 'SUBJECT_NOT_PROVISIONED'])
const WRITE_RETRY_DELAYS_MS = [150, 400]
const DEFAULT_RESTORE_RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000]
const DEVICE_ID_PATTERN = /^[0-9a-f]{32}$/

function seedDeviceId(fallbackHost?: string): string {
  return createHash('sha256').update(`${fallbackHost ?? hostname()}:${platform()}:${arch()}`).digest('hex').slice(0, 32)
}

export function resolveStableDeviceId(homeDir?: string, fallbackHost?: string): string {
  const seed = seedDeviceId(fallbackHost)
  if (!homeDir) return seed
  const dir = join(homeDir, 'opc')
  const filePath = join(dir, 'device-id')
  try {
    const existing = readFileSync(filePath, 'utf8').trim()
    if (DEVICE_ID_PATTERN.test(existing)) return existing
  } catch {
  }
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(filePath, `${seed}\n`, { mode: 0o600 })
  } catch {
  }
  return seed
}

function samePlatformBase(left: string, right: string): boolean {
  try {
    return parsePlatformBaseUrl(left).href === parsePlatformBaseUrl(right).href
  } catch {
    return left === right
  }
}

function responseErrorCode(response: PlatformResponse): string {
  return text((response.body.error as { code?: unknown } | undefined)?.code)
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function text(value: unknown): string { return typeof value === 'string' ? value : '' }

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  SUBJECT_NOT_PROVISIONED: '当前账号未同步到 OPC 平台或已被禁用，请联系管理员在统一账户中心启用账号并执行全量同步后重试。',
  SUBJECT_CONFLICT: '当前账号存在身份绑定冲突，请联系管理员在统一账户中心核对账号信息。',
  WECOM_EXCHANGE_FAILED: '企业微信身份校验失败，请重试；如持续失败请联系管理员检查企业微信应用配置。',
  ACCOUNT_CENTER_UNAVAILABLE: '统一账户中心暂不可用，请稍后重试；如持续失败请联系管理员。',
  AUTH_STATE_MISMATCH: '登录会话已失效或状态不匹配，请返回 DSH 重新发起企业登录。',
  AUTH_CODE_REPLAYED: '授权码已失效或已被使用，请返回 DSH 重新发起企业登录。',
  INTERNAL_ERROR: 'OPC 平台认证服务异常，请稍后重试或联系管理员。',
  AUTHORIZATION_DENIED: '企业授权未完成或未返回授权码，请重试。',
  access_denied: '企业授权已取消或未通过，请重试。',
  INVALID_TOKEN_RESPONSE: '平台返回的登录令牌格式无效，请重试或联系管理员。',
  INVALID_SESSION_RESPONSE: '平台返回的会话信息无效，请重试或联系管理员。',
  SESSION_REVOKED: '企业登录会话已失效，请重新登录。',
  REFRESH_REUSE_DETECTED: '企业登录凭据已在其他会话中更新或失效，请重新登录。',
  PLATFORM_REQUEST_FAILED: '平台登录请求失败，请检查平台网关配置后重试。',
}

function normalizeCallbackErrorCode(rawError: string | null): string {
  const trimmed = rawError?.trim() ?? ''
  return /^[A-Za-z0-9_.-]{1,64}$/.test(trimmed) ? trimmed : 'AUTHORIZATION_DENIED'
}

function describeLoginError(code: string): string {
  return LOGIN_ERROR_MESSAGES[code]
    ?? LOGIN_ERROR_MESSAGES[code.toUpperCase()]
    ?? (code === 'LOGIN_FAILED' ? '企业登录未完成，请重试。' : `企业登录未完成（${code}），请重试。`)
}

function check(response: PlatformResponse): Record<string, unknown> {
  if (response.status >= 400) {
    const error = response.body.error as { code?: string } | undefined
    throw new OpcError(error?.code ?? 'PLATFORM_REQUEST_FAILED')
  }
  return response.body
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export type HostClientName = 'WorkOPC' | 'DeepSeek Harness'

export function detectHostClientName(options: {
  homeDir?: string
  execPath?: string
  resourcesPath?: string
  env?: NodeJS.ProcessEnv
} = {}): HostClientName {
  const env = options.env ?? process.env
  const explicit = env.WORKOPC_BRAND_NAME?.trim()
  if (explicit === 'WorkOPC' || explicit === 'DeepSeek Harness') return explicit
  const probes = [
    options.homeDir ?? '',
    options.execPath ?? process.execPath,
    options.resourcesPath ?? (process as { resourcesPath?: string }).resourcesPath ?? '',
    env.DSH_HOME ?? '',
  ]
  for (const probe of probes) {
    if (/(?:^|[\\/])\.workopc(?:[\\/]|$)/i.test(probe) || /workopc/i.test(probe)) {
      return 'WorkOPC'
    }
  }
  return 'DeepSeek Harness'
}

export function renderCallbackHtml(options: { ok: boolean; title: string; subtitle: string; code?: string; clientName?: HostClientName }): string {
  const clientName = options.clientName ?? detectHostClientName()
  const escapedClientName = escapeHtml(clientName)
  const returnHref = clientName === 'WorkOPC' ? 'workopc://open' : 'dsh://open'
  const icon = options.ok
    ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
    : '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
  const statusClass = options.ok ? 'success' : 'error'
  const codeHtml = options.code ? `<span class="error-code">${escapeHtml(options.code)}</span>` : ''
  const footerHtml = options.ok
    ? `<a class="btn-primary" href="${returnHref}">返回 ${escapedClientName}</a><p class="subtle-note">若浏览器未自动跳转，可点击上方按钮或关闭此标签页切回客户端</p>`
    : `<a class="btn-secondary" href="${returnHref}">返回 ${escapedClientName}</a>`
  const autoOpenScript = options.ok
    ? `<script>setTimeout(function(){window.location.href='${returnHref}'},180)</script>`
    : ''
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(options.title)} - OPC 工作台</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Segoe UI",sans-serif;background:radial-gradient(circle at 50% 0%,#eff6ff 0%,#f4f6fa 65%);color:#0f172a}
.card{width:100%;max-width:392px;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 12px 32px -8px rgba(15,23,42,.08),0 2px 6px rgba(15,23,42,.03);overflow:hidden}
.body{padding:28px 24px 22px;text-align:center}
.circle{width:56px;height:56px;border-radius:50%;margin:0 auto 14px;display:flex;align-items:center;justify-content:center}
.circle.success{background:#ecfdf5;color:#10b981;box-shadow:0 0 0 6px rgba(16,185,129,.1)}
.circle.error{background:#fef2f2;color:#ef4444;box-shadow:0 0 0 6px rgba(239,68,68,.1)}
h1{margin:0 0 8px;font-size:18px;font-weight:700;color:#0f172a}
p{margin:0;font-size:13px;color:#64748b;line-height:1.55}
.error-code{display:inline-block;margin-top:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:2px 8px;border-radius:6px}
.footer{padding:16px 24px 20px;background:#f8fafc;border-top:1px solid #f1f5f9;display:flex;flex-direction:column;gap:10px}
.btn-primary{width:100%;height:42px;border:0;border-radius:10px;background:linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%);color:#fff;font-size:13.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;box-shadow:0 4px 12px rgba(37,99,235,.25)}
.btn-primary:hover{background:linear-gradient(180deg,#1d4ed8 0%,#1e40af 100%)}
.btn-secondary{width:100%;height:38px;border:1px solid #e2e8f0;border-radius:9px;background:#fff;color:#475569;font-size:13px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.btn-secondary:hover{background:#f1f5f9;color:#0f172a}
.subtle-note{font-size:11.5px;color:#64748b;text-align:center}
</style>
</head>
<body>
<div class="card">
  <div class="body">
    <div class="circle ${statusClass}">${icon}</div>
    <h1>${escapeHtml(options.title)}</h1>
    <p>${escapeHtml(options.subtitle)}</p>
    ${codeHtml}
  </div>
  <div class="footer">${footerHtml}</div>
</div>
${autoOpenScript}
</body>
</html>`
}

export class AuthManager extends EventEmitter {
  readonly contexts = new ContextStore()
  #access = ''
  #refresh = ''
  #expiresAt = 0
  #revision = 0
  #sessionRequest = 0
  #writes: Promise<void> = Promise.resolve()
  #login: { server: Server; controller: AbortController; timer: ReturnType<typeof setTimeout>; url?: string } | undefined
  #error: PublicAuthState['loginError']
  #restoreError: PublicAuthState['restoreError']
  #lastSignOutReason: PublicAuthState['lastSignOutReason']
  #authStatus: AuthStatus = 'signed_out'
  #retryTimer: ReturnType<typeof setTimeout> | undefined
  #retryAttempt = 0
  #disposed = false
  #refreshFlight: TokenRefresh
  #deviceId: string
  readonly #retryDelaysMs: readonly number[]
  readonly #onDiagnostic?: (event: AuthDiagnosticEvent) => void
  get device(): string { return this.#deviceId }
  constructor(
    readonly http: PlatformHttp,
    private readonly grants: GrantStore,
    private readonly openBrowser: (url: string) => Promise<void>,
    readonly clientId = 'work-desktop',
    private readonly hostClientName: HostClientName = detectHostClientName(),
    options: AuthManagerOptions = {},
  ) {
    super()
    this.#deviceId = options.deviceId || resolveStableDeviceId(options.homeDir)
    this.#retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RESTORE_RETRY_DELAYS_MS
    this.#onDiagnostic = options.onDiagnostic
    this.#refreshFlight = new TokenRefresh(() => this.refresh())
  }
  get state(): PublicAuthState {
    return {
      signedIn: this.contexts.current !== null,
      authStatus: this.#authStatus,
      loginInProgress: !!this.#login,
      loginAuthorizeUrl: this.#login?.url,
      loginError: this.#error,
      restoreError: this.#restoreError,
      lastSignOutReason: this.#lastSignOutReason,
      context: this.contexts.current,
      hostClientName: this.hostClientName,
    }
  }
  private changed(): void { this.emit('change', this.state) }
  private emitDiagnostic(source: string, action: string, code?: string, httpStatus?: number): void {
    const event: AuthDiagnosticEvent = { source, action, at: new Date().toISOString(), ...(code ? { code } : {}), ...(httpStatus !== undefined ? { httpStatus } : {}) }
    this.#onDiagnostic?.(event)
    this.emit('auth-diagnostic', event)
    console.warn(`[dsh-plugin-opc:auth] ${action} source=${source}${code ? ` code=${code}` : ''}${httpStatus !== undefined ? ` status=${httpStatus}` : ''}`)
  }
  private clearRetryTimer(): void {
    if (this.#retryTimer !== undefined) {
      clearTimeout(this.#retryTimer)
      this.#retryTimer = undefined
    }
  }
  private scheduleRestoreRetry(): void {
    if (this.#disposed || this.contexts.current !== null || !this.#refresh || this.#retryDelaysMs.length === 0) return
    this.clearRetryTimer()
    const delay = this.#retryDelaysMs[Math.min(this.#retryAttempt, this.#retryDelaysMs.length - 1)]
    this.#retryAttempt++
    const timer = setTimeout(() => {
      this.#retryTimer = undefined
      if (this.#disposed || this.contexts.current !== null) return
      void this.restore().catch(() => {})
    }, delay)
    timer.unref?.()
    this.#retryTimer = timer
  }
  private persist(action: () => Promise<void>): Promise<void> {
    const next = this.#writes.then(action)
    this.#writes = next.catch(() => {})
    return next
  }
  private async writeGrantWithRetry(payload: StoredGrant, revision: number): Promise<void> {
    let lastError: unknown
    for (let attempt = 0; attempt <= WRITE_RETRY_DELAYS_MS.length; attempt++) {
      try {
        await this.persist(async () => {
          if (revision !== this.#revision) throw new OpcError('CONTEXT_CHANGED')
          await this.grants.write(payload)
        })
        return
      } catch (error) {
        if (error instanceof OpcError && error.code === 'CONTEXT_CHANGED') throw error
        lastError = error
        if (attempt < WRITE_RETRY_DELAYS_MS.length) await sleep(WRITE_RETRY_DELAYS_MS[attempt])
      }
    }
    throw lastError
  }
  private sessionContext(view: Record<string, unknown>, old: EnterpriseContext | null, newLogin = false): EnterpriseContext {
    const subject = text(view.subject)
    if (!subject || !Array.isArray(view.spaces) || !view.spaces.every(s => typeof s === 'string')) throw new OpcError('INVALID_SESSION_RESPONSE')
    const spaces = view.spaces as string[]
    const tenant = old?.subject === subject && spaces.includes(old.tenant) ? old.tenant : spaces.includes(text(view.tenant)) ? text(view.tenant) : spaces[0] ?? ''
    return { issuer: this.http.base.origin, subject, tenant, spaces, generation: newLogin || !old ? this.contexts.epoch + 1 : old.generation + Number(old.tenant !== tenant),
      displayName: text(view.name) || old?.displayName || '', email: text(view.email) || old?.email || '',
      wecomId: text(view.wecom_id) || (!newLogin && old?.subject === subject ? old?.wecomId : '') || '',
      spacesDetail: spaces.map(id => {
        const details = Array.isArray(view.spaces_detail) ? view.spaces_detail : []
        const detail = details.find(item => item && typeof item === 'object' && item.id === id)
        return { id, name: detail && typeof detail.name === 'string' ? detail.name : id }
      }),
    }
  }
  async forceRefresh(failedToken?: string): Promise<string> {
    if (failedToken && this.#access && this.#access !== failedToken && Date.now() < this.#expiresAt - 120_000) {
      return this.#access
    }
    return this.#refreshFlight.run()
  }
  async syncSession(): Promise<void> {
    const revision = this.#revision
    const request = ++this.#sessionRequest
    let token = await this.token()
    const isCurrent = () => revision === this.#revision && request === this.#sessionRequest && token === this.#access
    if (!isCurrent()) throw new OpcError('CONTEXT_CHANGED')
    let response = await this.http.request('/integration/v1/session', { token })
    if (!isCurrent()) throw new OpcError('CONTEXT_CHANGED')
    let code = responseErrorCode(response)
    if (HARD_REVOCATION_CODES.has(code)) {
      await this.invalidateSession(code, 'syncSession', response.status)
      check(response)
    }
    if (response.status === 401) {
      token = await this.forceRefresh(token)
      if (revision !== this.#revision || request !== this.#sessionRequest) throw new OpcError('CONTEXT_CHANGED')
      response = await this.http.request('/integration/v1/session', { token })
      if (!isCurrent()) throw new OpcError('CONTEXT_CHANGED')
      code = responseErrorCode(response)
      if (response.status === 401 || HARD_REVOCATION_CODES.has(code)) {
        await this.invalidateSession(code || 'SESSION_REVOKED', 'syncSession', response.status)
      }
    }
    const view = check(response)
    const current = this.contexts.current
    if (!current || view.subject !== current.subject) throw new OpcError('INVALID_SESSION_RESPONSE')
    const updated = this.sessionContext(view, current)
    if (JSON.stringify(current) !== JSON.stringify(updated)) {
      this.contexts.replace(updated)
      this.changed()
    }
  }
  private async prepareTokenResult(body: Record<string, unknown>, revision: number, newLogin: boolean) {
    if (revision !== this.#revision) throw new OpcError('CONTEXT_CHANGED')
    const access = text(body.access_token), refresh = text(body.refresh_token)
    if (!access || !refresh || typeof body.expires_in !== 'number' || body.expires_in <= 0) throw new OpcError('INVALID_TOKEN_RESPONSE')
    let view = body
    if (!text(view.subject) || !Array.isArray(view.spaces)) view = { ...body, ...check(await this.http.request('/integration/v1/session', { token: access })) }
    if (revision !== this.#revision) throw new OpcError('CONTEXT_CHANGED')
    const old = this.contexts.current
    const context = this.sessionContext(view, old, newLogin)
    const grant: StoredGrant = {
      refreshToken: refresh,
      platformBaseUrl: this.http.base.href,
      lastContext: context,
      deviceId: this.#deviceId,
    }
    return { access, refresh, expiresIn: body.expires_in, old, context, grant }
  }
  private commitTokenResult(result: { access: string; refresh: string; expiresIn: number; old: EnterpriseContext | null; context: EnterpriseContext }): string {
    this.clearRetryTimer()
    this.#retryAttempt = 0
    this.#access = result.access
    this.#refresh = result.refresh
    this.#expiresAt = Date.now() + result.expiresIn * 1000
    this.#authStatus = 'signed_in'
    this.#restoreError = undefined
    this.#lastSignOutReason = undefined
    if (!result.old || JSON.stringify(result.old) !== JSON.stringify(result.context)) this.contexts.replace(result.context)
    this.changed()
    return result.access
  }
  private async accept(body: Record<string, unknown>, revision: number, newLogin = false): Promise<string> {
    const prepared = await this.prepareTokenResult(body, revision, newLogin)
    try {
      await this.writeGrantWithRetry(prepared.grant, revision)
    } catch (error) {
      if (error instanceof OpcError && error.code === 'CONTEXT_CHANGED') throw error
      if (newLogin) {
        if (revision === this.#revision) await this.clear('CREDENTIAL_WRITE_FAILED', 'accept').catch(() => {})
        throw error
      }
      this.emitDiagnostic('accept', 'grant-write-failed', error instanceof OpcError ? error.code : 'WRITE_FAILED')
    }
    if (revision !== this.#revision) {
      await this.persist(async () => {
        if ((await this.grants.read())?.refreshToken === prepared.refresh) await this.grants.delete()
      })
      throw new OpcError('CONTEXT_CHANGED')
    }
    return this.commitTokenResult(prepared)
  }
  async syncExternalGrant(): Promise<void> {
    if (this.#login) return
    const stored = await this.grants.read()
    if (this.#login) return
    if (!stored) {
      if (this.contexts.current !== null || this.#refresh) {
        await this.clear('SESSION_REVOKED', 'syncExternalGrant', undefined, { deleteGrant: false })
      }
      return
    }
    if (!samePlatformBase(stored.platformBaseUrl, this.http.base.href)) return
    if (stored.deviceId) this.#deviceId = stored.deviceId
    if (stored.refreshToken && stored.refreshToken !== this.#refresh) {
      this.#refresh = stored.refreshToken
    }
  }
  async restore(): Promise<void> {
    const revision = this.#revision
    this.clearRetryTimer()
    const stored = await this.grants.read()
    if (revision !== this.#revision) return
    if (!stored || !samePlatformBase(stored.platformBaseUrl, this.http.base.href)) {
      this.#authStatus = 'signed_out'
      this.#restoreError = undefined
      this.changed()
      return
    }
    if (stored.deviceId) this.#deviceId = stored.deviceId
    this.#refresh = stored.refreshToken
    this.#authStatus = 'restoring'
    this.#restoreError = undefined
    this.changed()
    try {
      await this.#refreshFlight.run()
    } catch (error) {
      if (revision !== this.#revision) throw error
      if (error instanceof OpcError && HARD_REVOCATION_CODES.has(error.code)) {
        this.#authStatus = 'signed_out'
        this.#restoreError = undefined
        this.clearRetryTimer()
        this.changed()
        throw error
      }
      if (!this.#refresh) throw error
      await sleep(1500)
      if (revision !== this.#revision || !this.#refresh) return
      try {
        await this.#refreshFlight.run()
      } catch (retryError) {
        if (revision !== this.#revision) throw retryError
        if (retryError instanceof OpcError && HARD_REVOCATION_CODES.has(retryError.code)) {
          this.#authStatus = 'signed_out'
          this.#restoreError = undefined
          this.clearRetryTimer()
          this.changed()
          throw retryError
        }
        const code = retryError instanceof OpcError ? retryError.code : 'NETWORK_ERROR'
        this.#authStatus = 'restore_failed'
        this.#restoreError = { code, message: describeLoginError(code) }
        this.emitDiagnostic('restore', 'restore-failed-transient', code)
        this.changed()
        this.scheduleRestoreRetry()
        throw retryError
      }
    }
  }
  async retryRestore(): Promise<void> {
    if (this.contexts.current !== null) return
    this.clearRetryTimer()
    await this.restore()
  }
  async token(): Promise<string> {
    this.contexts.capture()
    if (Date.now() >= this.#expiresAt - 120_000) return this.#refreshFlight.run()
    return this.#access
  }
  private async refresh(): Promise<string> {
    const revision = this.#revision
    if (!this.#refresh && !this.grants.runExclusiveRefresh) throw new OpcError('ENTERPRISE_NOT_AUTHENTICATED')
    let revokedCode: string | undefined
    try {
      if (typeof this.grants.runExclusiveRefresh === 'function') {
        const prepared = await this.grants.runExclusiveRefresh(async current => {
          if (revision !== this.#revision) throw new OpcError('CONTEXT_CHANGED')
          let activeRefresh = this.#refresh
          let activeDevice = this.#deviceId
          if (current === undefined) {
            if (this.contexts.current !== null || this.#access) {
              revokedCode = 'SESSION_REVOKED'
            }
            throw new OpcError('ENTERPRISE_NOT_AUTHENTICATED')
          }
          if (!samePlatformBase(current.platformBaseUrl, this.http.base.href)) {
            throw new OpcError('ENTERPRISE_NOT_AUTHENTICATED')
          }
          if (current.deviceId) {
            activeDevice = current.deviceId
            this.#deviceId = current.deviceId
          }
          if (current.refreshToken && current.refreshToken !== activeRefresh) {
            activeRefresh = current.refreshToken
            this.#refresh = current.refreshToken
          }
          if (!activeRefresh) throw new OpcError('ENTERPRISE_NOT_AUTHENTICATED')
          const body = check(await this.http.request('/integration/v1/auth/refresh', {
            body: { refresh_token: activeRefresh, client_id: this.clientId, device: activeDevice },
          }))
          const next = await this.prepareTokenResult(body, revision, false)
          next.grant.deviceId = activeDevice
          return { next: next.grant, result: next }
        })
        if (revision !== this.#revision) throw new OpcError('CONTEXT_CHANGED')
        return this.commitTokenResult(prepared)
      }
      return await this.accept(check(await this.http.request('/integration/v1/auth/refresh', { body: { refresh_token: this.#refresh, client_id: this.clientId, device: this.#deviceId } })), revision)
    } catch (error) {
      if (revision === this.#revision) {
        if (revokedCode) {
          await this.clear(revokedCode, 'refresh', undefined, { deleteGrant: false })
        } else if (error instanceof OpcError && HARD_REVOCATION_CODES.has(error.code)) {
          await this.clear(error.code, 'refresh')
        }
      }
      throw error
    }
  }
  private async clear(reasonCode?: string, source?: string, httpStatus?: number, options?: { deleteGrant?: boolean; isLogout?: boolean }): Promise<void> {
    this.clearRetryTimer()
    this.#retryAttempt = 0
    this.#revision++
    this.cancelLogin()
    this.#access = ''
    this.#refresh = ''
    this.#expiresAt = 0
    this.#authStatus = 'signed_out'
    this.#restoreError = undefined
    if (options?.isLogout) {
      this.#lastSignOutReason = undefined
    } else if (reasonCode) {
      this.#lastSignOutReason = { code: reasonCode, message: describeLoginError(reasonCode), at: new Date().toISOString() }
      this.emitDiagnostic(source ?? 'auth', 'session-cleared', reasonCode, httpStatus)
    }
    this.contexts.replace(null)
    this.changed()
    if (options?.deleteGrant !== false) await this.persist(() => this.grants.delete())
  }
  async invalidateSession(reasonCode?: string, source?: string, httpStatus?: number): Promise<void> {
    await this.clear(reasonCode, source, httpStatus)
  }
  async setPlatformBase(baseUrl: string): Promise<boolean> {
    const next = parsePlatformBaseUrl(baseUrl)
    if (next.href === this.http.base.href) return false
    await this.invalidateSession(undefined, 'setPlatformBase')
    this.http.setBase(next.href)
    this.changed()
    return true
  }
  async logout(): Promise<void> {
    const refresh = this.#refresh, access = this.#access
    await this.clear(undefined, 'logout', undefined, { isLogout: true })
    if (refresh) {
      try { await this.http.request('/integration/v1/auth/logout', { token: access, body: { refresh_token: refresh, client_id: this.clientId } }) }
      catch (error) { this.emit('logout-remote-failed', error instanceof OpcError ? error.code : 'NETWORK_ERROR') }
    }
  }
  switchTenant(tenant: string): void { this.contexts.switchTenant(tenant); this.changed() }
  cancelLogin(): void {
    const login = this.#login
    if (!login) return
    this.#revision++; this.#login = undefined; clearTimeout(login.timer); login.controller.abort(); login.server.close(); this.changed()
  }
  async startLogin(options: { openExternal?: boolean } = {}): Promise<{ authorizeUrl: string }> {
    this.clearRetryTimer()
    this.cancelLogin(); this.#revision++; this.#error = undefined
    const revision = this.#revision
    const verifier = randomBytes(48).toString('base64url'), state = randomBytes(32).toString('base64url')
    const controller = new AbortController()
    let consumed = false
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      if (request.method !== 'GET' || url.pathname !== '/callback' || url.searchParams.get('state') !== state || consumed) { response.writeHead(400).end('Invalid callback'); return }
      consumed = true
      const code = url.searchParams.get('code')?.trim()
      const callbackError = url.searchParams.get('error')
      void (async () => {
        try {
          if (callbackError !== null && callbackError.trim() !== '') {
            const errorCode = normalizeCallbackErrorCode(callbackError)
            throw new OpcError(errorCode, describeLoginError(errorCode))
          }
          if (!code) throw new OpcError('AUTHORIZATION_DENIED', describeLoginError('AUTHORIZATION_DENIED'))
          const result = check(await this.http.request('/integration/v1/auth/token', { signal: controller.signal, body: { grant_type: 'authorization_code', client_id: this.clientId, code, code_verifier: verifier, device: this.device, audience: 'work' } }))
          if (controller.signal.aborted) throw new OpcError('LOGIN_CANCELLED')
          await this.accept(result, revision, true)
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(renderCallbackHtml({
            ok: true,
            title: '登录成功',
            subtitle: `已成功连接 OPC 企业工作空间，正在为您唤起 ${this.hostClientName} 客户端…`,
            clientName: this.hostClientName,
          }))
        } catch (error) {
          const errorCode = error instanceof OpcError ? error.code : 'LOGIN_FAILED'
          const message = describeLoginError(errorCode)
          if (revision === this.#revision) this.#error = { code: errorCode, message }
          response.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(renderCallbackHtml({
            ok: false,
            title: '授权未完成',
            subtitle: message,
            code: errorCode,
            clientName: this.hostClientName,
          }))
        } finally { if (this.#login?.server === server) this.cancelLogin() }
      })()
    })
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
    const address = server.address()
    if (!address || typeof address === 'string') { server.close(); throw new OpcError('CALLBACK_LISTEN_FAILED') }
    const timer = setTimeout(() => { if (this.#login?.server === server) { this.#error = { code: 'LOGIN_TIMEOUT', message: '登录等待超时，请重试。' }; this.cancelLogin() } }, 300_000)
    timer.unref()
    this.#login = { server, controller, timer }; this.changed()
    try {
      const result = check(await this.http.request('/integration/v1/auth/authorize', { signal: controller.signal, body: { client_id: this.clientId, redirect_uri: `http://127.0.0.1:${address.port}/callback`, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', device: this.device } }))
      const url = new URL(text(result.authorize_url), this.http.base)
      if (url.origin !== this.http.base.origin || url.username || url.password) throw new OpcError('INVALID_AUTHORIZATION_URL')
      if (this.#login?.server !== server || revision !== this.#revision) throw new OpcError('LOGIN_CANCELLED')
      this.#login.url = url.href; this.changed()
      if (options.openExternal !== false) await this.openBrowser(url.href)
      return { authorizeUrl: url.href }
    } catch (error) { if (this.#login?.server === server) this.cancelLogin(); throw error }
  }
  async dispose(): Promise<void> { this.#disposed = true; this.clearRetryTimer(); this.#revision++; this.cancelLogin(); this.contexts.replace(null); this.removeAllListeners() }
}
