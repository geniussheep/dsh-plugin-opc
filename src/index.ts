import type { Context } from '@deepseek-ai/cordis'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-authorization'
import type {} from '@deepseek-ai/dsh-skill'
import type {} from '@deepseek-ai/dsh-mcp-manager'
import type {} from '@deepseek-ai/dsh-plugin-manager/types'
import z from '@deepseek-ai/schemastery'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import open from 'open'
import { AuthManager, detectHostClientName, type StoredGrant } from './host/auth.ts'
import { PlatformHttp } from './host/http.ts'
import { OpcCore } from './host/core.ts'
import { EnterpriseSkillProvider } from './host/skill-provider.ts'
import { OpcRemoteService } from './host/remote-service.ts'
import { OpcConfigStore } from './host/opc-config.ts'
import { registerTools } from './host/tools.ts'
import { AppDelivery } from './host/app-delivery.ts'
import { attachAppAgent } from './host/app-agent.ts'
import { attachEnterprisePrompt } from './host/enterprise-prompt.ts'
import { mountBenlaiLlmProvider } from './host/llm-provider.ts'
import { DEFAULT_WORKBENCH_NAME } from './workbench-config.ts'

export const name = 'dsh-plugin-opc'
export const inject = ['credentials', 'authorization', 'skills', 'tools', 'agents', 'approval', 'typert', 'llm']
export interface Config { platformBaseUrl: string; clientId: string; dataHome: string; appDomainRoot?: string; appDefaultPort?: number; workbenchName?: string; requireLogin?: boolean }
export const Config = z.object({ platformBaseUrl: z.string().default('https://aiwork.benlai.com'), clientId: z.string().default('work-desktop'), dataHome: z.string().default(''), appDomainRoot: z.string().default(''), appDefaultPort: z.number().default(8080), workbenchName: z.string().default(DEFAULT_WORKBENCH_NAME), requireLogin: z.boolean().default(false) })
function readStoredGrant(record: { kind?: string; payload?: unknown } | undefined): StoredGrant | undefined {
  if (record?.kind !== 'grant') return undefined
  const payload = record.payload as Partial<StoredGrant> | null
  if (!payload || typeof payload.refreshToken !== 'string' || typeof payload.platformBaseUrl !== 'string' || !payload.lastContext) return undefined
  return payload as StoredGrant
}
export function apply(ctx: Context, config: Config): void {
  const key = credentialKey(name, 'enterprise')
  const home = config.dataHome || resolveDshHome()
  const configStore = new OpcConfigStore(home, {
    platformBaseUrl: config.platformBaseUrl,
    appDomainRoot: config.appDomainRoot,
    appDefaultPort: config.appDefaultPort,
    workbenchName: config.workbenchName,
  })
  const initialConfig = configStore.loadSync()
  const auth = new AuthManager(new PlatformHttp(initialConfig.platform_base), {
    async read() {
      return readStoredGrant(await ctx.credentials.readRecord(key))
    },
    async write(payload) { await ctx.credentials.modifyRecord(key, async () => ({ kind: 'grant', payload })) },
    async delete() { await ctx.credentials.deleteRecord(key) },
    async runExclusiveRefresh(task) {
      let outcome!: { next?: StoredGrant; result: unknown }
      let failed: unknown
      let didFail = false
      await ctx.credentials.modifyRecord(key, async record => {
        try {
          outcome = await task(readStoredGrant(record))
          return outcome.next === undefined ? undefined : { kind: 'grant', payload: outcome.next }
        } catch (error) {
          failed = error
          didFail = true
          return undefined
        }
      })
      if (didFail) throw failed
      return outcome.result as never
    },
  }, async url => { await open(url) }, config.clientId, detectHostClientName({ homeDir: home }), { homeDir: home })
  const core = new OpcCore(auth, config.dataHome || resolveDshHome())
  const delivery = new AppDelivery(core, config.dataHome || resolveDshHome(), {
    async read(id) {
      const record = await ctx.credentials.readRecord(credentialKey(name, `app-${id}`))
      return record?.kind === 'grant' ? record.payload as Record<string, string> : {}
    },
    async write(id, payload) {
      await ctx.credentials.modifyRecord(credentialKey(name, `app-${id}`), async () => ({ kind: 'grant', payload }))
    },
    async delete(id) { await ctx.credentials.deleteRecord(credentialKey(name, `app-${id}`)) },
  }, { appDomainRoot: configStore.getPayload().effective_app_domain_root, appDefaultPort: initialConfig.app_default_port, requireStructuredDelivery: true })
  const benlaiLlm = mountBenlaiLlmProvider(ctx, auth, core)
  const getEnterpriseDefaultModel = () => benlaiLlm.getDefaultModel()
  const ensureEnterpriseDefaultModel = () => benlaiLlm.ensureDefaultModel()
  ctx.plugin(OpcRemoteService, { core, delivery, configStore, getEnterpriseDefaultModel, requireLogin: config.requireLogin === true })
  ctx.inject(['systemPrompt'], child => {
    attachAppAgent(child, delivery, { getEnterpriseDefaultModel, ensureEnterpriseDefaultModel })
    attachEnterprisePrompt(child, core)
  })
  // Native slash UI caches catalogs and observes the public composition event,
  // not the Host-only skills/change event. Bridge this plugin's inventory changes
  // through that public notification; do not patch native caches or UI sources.
  ctx.effect(() => {
    const changed = () => { ctx.emit('plugin-manager/changed', { reason: 'plugin' }) }
    core.on('skills-changed', changed)
    return () => { core.off('skills-changed', changed) }
  })
  ctx.effect(() => ctx.skills.registerProvider(control => new EnterpriseSkillProvider(core, control)))
  registerTools(ctx, core)
  ctx.effect(() => ctx.authorization.registerFlow({
    key, label: 'OPC 企业平台', methods: [{ id: 'oauth', label: '企业微信 / SSO 登录' }],
    async run(session) {
      const login = await auth.startLogin()
      session.notify({ message: '请在浏览器完成企业授权', url: login.authorizeUrl })
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => { auth.off('change', changed); session.signal.removeEventListener('abort', cancelled) }
        const changed = () => {
          if (auth.state.loginInProgress) return
          cleanup()
          if (auth.state.signedIn) resolve(); else reject(new Error(auth.state.loginError?.code ?? 'LOGIN_CANCELLED'))
        }
        const cancelled = () => { auth.cancelLogin(); cleanup(); reject(new Error('LOGIN_CANCELLED')) }
        auth.on('change', changed); session.signal.addEventListener('abort', cancelled, { once: true })
        if (session.signal.aborted) cancelled(); else changed()
      })
    },
  }))
  ctx.effect(() => ctx.on('credentials/record-updated', updatedKey => {
    if (updatedKey === key) void auth.syncExternalGrant().catch(() => {})
  }))
  ctx.effect(() => () => benlaiLlm.dispose())
  ctx.effect(() => { void auth.restore().catch(() => core.emit('change')); return () => auth.dispose() })
}

export { TYPERT } from './remote-contract.ts'
