import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool, type ToolDefinition } from '@deepseek-ai/dsh-tools'
import type { AgentHandle, CreateAgentOptions } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-session-title'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { ReasoningEffortId, type ContextFormed, type LlmFailure } from '@deepseek-ai/dsh-llm'
import { analysisQuestions, AppDelivery, type AppDocument, type DeliveryJob, fingerprint, worker } from './app-delivery.ts'
import { deliveryDataStrategies, proposalParameters } from './app-proposal-schema.ts'
import {
  ANALYSIS_TIMEOUT_MS,
  AnalysisBudget,
  NO_AVAILABLE_DELIVERY_MODEL_ERROR,
  createDeliveryToolGuard,
  hasUsableSessionCwd,
  isMissingSessionResumeError,
  mergeFailureContext,
  needsFallbackRuntimeLogs,
  resolveDefaultDeliveryModel,
  resolveFreshAgentOptions,
  resolvePersistentSessionCwd,
  scheduleAnalysisInject,
  type DeliveryModelCatalogGroup,
  type DeliveryModelChoice,
} from './analysis-budget.ts'

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'opc-app-delivery': { kind: 'opc-app-delivery' } & ContextFormed
  }
}

const REPLY_TIMEOUT_MS = 30 * 60_000
const MAX_REPEATED_VALIDATION_ERRORS = 3
const MAX_VALIDATION_FAILURES = 12

function loadBundledSkillText(relativePath: string): string {
  const fromSrc = fileURLToPath(new URL(`../../runtime/app_delivery/${relativePath}`, import.meta.url))
  const fromLib = fileURLToPath(new URL(`../runtime/app_delivery/${relativePath}`, import.meta.url))
  const target = import.meta.url.endsWith('/lib/index.js') ? fromLib : fromSrc
  try {
    return readFileSync(target, 'utf8')
  } catch {
    return readFileSync(fromSrc, 'utf8')
  }
}

function normalizeDisplayPath(raw?: string): string {
  if (!raw) return ''
  let cleaned = raw.replace(/\\/g, '/')
  // Remove garbled or redundant top-level directory prefixes
  cleaned = cleaned.replace(/^[^/]+(?=\/(?:src|bff|app|lib|config|packages|server|client|api|doc|Dockerfile|package\.json))/i, '')
  // Strip non-ascii and non-chinese path segments (e.g. corrupted zip encoding bytes)
  cleaned = cleaned.replace(/^[^\s/]*[^\x00-\x7f\u4e00-\u9fa5\s/]+[^\s/]*\/+/g, '')
  return cleaned.replace(/^\/+/, '') || raw
}

function formatToolStep(action: string, rawPath?: string, language?: string): string {
  const path = normalizeDisplayPath(rawPath)
  if (action === 'inventory') return `🔍 正在扫描源码目录结构${path ? ` (${path})` : ''}`
  if (action === 'source_overview') return '🔍 正在核对源码入口和版本差异'
  if (action === 'scan_routes_and_pages') return '🧭 正在全量扫描应用后端 API 路由与前端页面视图'
  if (action === 'read') return path ? `📖 正在深入分析源码文件: ${path}` : '📖 正在读取源码文件'
  if (action === 'read_current_proposal') return '📋 正在读取当前已提交方案'
  if (action === 'read_failed') return path ? `🩹 正在读取上次失败部署制品文件: ${path}` : '🩹 正在读取失败部署制品'
  if (action === 'reference') return '🔍 参考标准适配契约与架构模式'
  if (action === 'read_go_dependency') return '📦 分析 Go 模块依赖契约 (go.mod)'
  if (action === 'template') return `🐳 匹配官方适配 Dockerfile 容器模板${language ? ` (${language})` : ''}`
  if (action === 'inspect_local_storage') return '💾 检测本地数据存储与持久化卷需求'
  if (action === 'propose_file') return path ? `✏️ 规划文件修改建议: ${path}` : '✏️ 规划文件修改方案'
  if (action === 'submit') return '📋 汇总技术改造方案与部署契约'
  return `⚡ 执行分析工具: ${action}${path ? ` (${path})` : ''}`
}

function compactPreviousPlan(proposal?: AppDocument): AppDocument | undefined {
  if (!proposal || typeof proposal !== 'object') return undefined
  const prevContract = proposal.contract ?? {}
  const compactContract: AppDocument = {}
  for (const key of [
    'schema_version', 'slug', 'name', 'description', 'base_url', 'runtime', 'build_context',
    'auth_profile', 'auth_profiles', 'auth_rules', 'auth_blockers', 'admin_account',
    'resources', 'storage_mounts', 'verification', 'data_plan',
  ]) {
    if (key in prevContract) compactContract[key] = prevContract[key]
  }
  const profileFields = ['login_url', 'login_method', 'token_json_path', 'username_env', 'password_env', 'token_env']
  const references = (profile: AppDocument) => Object.fromEntries(
    profileFields.filter(field => typeof profile?.[field] === 'string').map(field => [field, profile[field]]),
  )
  if (compactContract.auth_profile) compactContract.auth_profile = references(compactContract.auth_profile)
  if (compactContract.auth_profiles) compactContract.auth_profiles = Object.fromEntries(
    Object.entries(compactContract.auth_profiles).map(([id, profile]) => [id, references(profile as AppDocument)]),
  )
  return {
    summary: proposal.summary,
    readiness: proposal.readiness,
    issues: proposal.issues ?? [],
    unresolved: [...(proposal.unresolved ?? []), ...(prevContract.unresolved ?? [])],
    decisions: proposal.decisions ?? [],
    changes: (proposal.changes ?? []).map((c: AppDocument) => ({ id: c.id, path: c.path, reason: c.reason, group: c.group })),
    contract: compactContract,
  }
}

interface AnalysisRound {
  tools: Map<string, ToolDefinition>
  assessment: boolean
  reply(text: string, signal: AbortSignal): Promise<string>
  ready: Promise<boolean>
}

interface AnalysisSession {
  handle?: AgentHandle
  opening?: Promise<AgentHandle>
  round?: AnalysisRound
  context: string
  registerRound?: (round: AnalysisRound) => void
  clearRound?: () => void
  followupPrompt?: string
}

const jsonOutput = { schema: { type: 'string' as const }, render: (_: unknown, value: string) => [{ type: 'text' as const, text: value }] }

function deliveryAgentOptions(job: DeliveryJob) {
  const model = job.modelSelection
  return model ? { provider: model.provider, model: model.model,
    reasoningEffort: model.reasoningEffort ? ReasoningEffortId(model.reasoningEffort) : undefined } : undefined
}

interface DeliveryObservation {
  kind: string
  target?: string
  request_id: string
  result: AppDocument
}

function readCurrentProposal(proposal: AppDocument | undefined, path = '', start = 1) {
  if (!proposal) return { available: false }
  let value: unknown = proposal
  for (const section of path ? path.split('.') : []) {
    if (!section || !value || typeof value !== 'object' || !Object.hasOwn(value, section)) {
      throw new Error(`当前方案没有字段 ${path}`)
    }
    value = (value as AppDocument)[section]
  }
  const json = JSON.stringify(value, null, 2) ?? 'null'
  if (!Number.isSafeInteger(start) || start < 1) throw new Error('start 必须是从 1 开始的字符位置')
  const end = start + 20_000
  return { path, start, text: json.slice(start - 1, end - 1), next_start: end <= json.length ? end : undefined }
}

export function attachAppAgent(
  ctx: Context,
  delivery: AppDelivery,
  options?: {
    getEnterpriseDefaultModel?: () => DeliveryModelChoice | undefined
    ensureEnterpriseDefaultModel?: () => Promise<DeliveryModelChoice | undefined>
  },
) {
  const resolveAutoModelSelection = async (): Promise<{ provider: string; model: string; reasoningEffort?: ReasoningEffortId } | undefined> => {
    const enterpriseDefault = options?.getEnterpriseDefaultModel?.() ?? await options?.ensureEnterpriseDefaultModel?.()
    const llm = (ctx as unknown as {
      llm?: {
        listProviders?: () => readonly { id: string }[]
        listModels?: (provider: string) => Promise<readonly { id: string }[]>
      }
    }).llm
    const availableGroups: DeliveryModelCatalogGroup[] = []
    if (llm?.listProviders && llm?.listModels) {
      const providers = llm.listProviders()
      const groups = await Promise.all(providers.map(async provider => {
        const models = await llm.listModels!(provider.id).catch(() => [])
        return {
          id: provider.id,
          models: models.map(model => ({
            id: model.id,
            ...(enterpriseDefault?.provider === provider.id && enterpriseDefault.model === model.id ? { isDefault: true } : {}),
          })),
        }
      }))
      availableGroups.push(...groups)
    }
    return resolveDefaultDeliveryModel({ enterpriseDefault, availableGroups })
  }
  const sessions = new Map<string, AnalysisSession>()
  const sessionBindings = new WeakMap<Context, { live: AnalysisSession; dispose: () => void }>()
  const borrowedSessions = new Set<string>()
  ctx.on('agent/pre-step', async ({ agent, messages, signal }, next) => {
    const context = delivery.core.auth.contexts.applicationContextId
    const session = String(agent.session.id)
    if (!context || borrowedSessions.has(session) || messages.length !== 1) return next()
    const message = messages[0]!
    if (message.source.kind !== 'user' || !('rpcId' in message.source) ||
        message.content.some(part => part.type !== 'text')) return next()
    const text = message.content.map(part => part.type === 'text' ? part.text : '').join('\n').trim()
    if (!/^(?:请)?继续(?:(?:准备|分析|改造)(?:这个应用|应用)?|这次(?:应用)?改造)?[。！!]?$/u.test(text)) return next()

    const job = await delivery.getJobByAnalysisSession(session, context).catch(() => null)
    if (!job || job.analysisSessionId !== session || job.superseded || job.assessmentPending ||
        sessions.get(job.id)?.round ||
        !(job.status === 'cancelled' && !job.published ||
          job.status === 'failed' && (job.failureStage === 'analysis' || job.failureStage === 'preparation'))) return next()
    signal.throwIfAborted()
    void agent.whenIdle().then(async () => {
      if (signal.aborted || ctx.agents.get(agent.session.id) !== agent ||
          delivery.core.auth.contexts.applicationContextId !== context) return
      await delivery.startAnalysis(job.id, '', context, undefined, {
        mode: 'resume',
        fromChat: true,
        onChatReady: () => {
          if (sessions.get(job.id)?.round) agent.followup(message)
        },
      })
    }).catch(() => {})
    return { kind: 'reject' }
  })
  delivery.validateSessionReuse = session => {
    const agent = ctx.agents.get(session as never)
    if (!agent) return false
    if (agent.status === 'running' || borrowedSessions.has(session)) throw new Error('此会话正在处理消息，请等待完成或在新会话部署 [SESSION_BUSY]')
    return true
  }
  delivery.validateModelAvailability = async (session, keepCurrentSession, modelSelection) => {
    if (modelSelection?.provider && modelSelection?.model) return
    if (keepCurrentSession) {
      const existing = ctx.agents.get(session as never)
      const current = existing?.model.current() ?? existing?.session.requestHeader()?.config
      if (current?.provider && current.model) return
    }
    const resolved = await resolveAutoModelSelection()
    if (!resolved) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR)
  }
  const getSession = (id: string, context: string) => {
    const live = sessions.get(id) ?? { context }
    live.context = context
    sessions.set(id, live)
    return live
  }
  const openSession = async (
    job: DeliveryJob,
    live: AnalysisSession,
    options: Omit<CreateAgentOptions, 'sessionId' | 'meta'>,
    root?: string,
    fallbackAgentOptions?: CreateAgentOptions['agentOptions'],
  ) => {
    if (live.handle) return live.handle
    live.opening ??= (async () => {
      const setup = (child: Context) => { setupSession(child, job, live) }
      const sessionCwd = resolvePersistentSessionCwd(root)
      if (sessionCwd) mkdirSync(sessionCwd, { recursive: true })
      const sessionId = job.analysisSessionId as never
      const existing = sessionId ? ctx.agents.get(sessionId) : undefined
      const existingModel = existing?.model.current() ?? existing?.session.requestHeader()?.config
      const freshAgentOptions = resolveFreshAgentOptions(
        options.agentOptions as { provider: string; model: string; reasoningEffort?: string } | undefined,
        existingModel as { provider: string; model: string; reasoningEffort?: string } | undefined,
        fallbackAgentOptions as { provider: string; model: string; reasoningEffort?: string } | undefined,
      )
      const createFresh = () => {
        job.keepCurrentSession = false
        return ctx.agents.create({
          ...options,
          ...(freshAgentOptions ? { agentOptions: freshAgentOptions as CreateAgentOptions['agentOptions'] } : {}),
          setup,
          sessionId: randomUUID() as never,
          ...(sessionCwd ? { meta: { cwd: sessionCwd } } : {}),
        })
      }
      if (job.keepCurrentSession) {
        if (delivery.validateSessionReuse?.(String(sessionId)) === false || !existing) return createFresh()
        if (!hasUsableSessionCwd(existing)) return createFresh()
        const previous = existing.model.current() ?? existing.session.requestHeader()?.config
        const next = options.agentOptions ?? (!previous ? fallbackAgentOptions : undefined)
        if (!previous && !next?.provider && !next?.model) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR)
        const dispose = setupSession(existing.ctx, job, live)
        const key = String(sessionId)
        borrowedSessions.add(key)
        try {
          if (next?.provider && next.model) {
            existing.model.select({ provider: next.provider, model: next.model, reasoningEffort: next.reasoningEffort })
          }
        } catch (error) {
          borrowedSessions.delete(key)
          dispose()
          throw error
        }
        let disposed = false
        return { agent: existing, dispose: async () => {
          if (disposed) return
          disposed = true
          try {
            dispose()
            const current = existing.model.current()
            if (previous && next?.provider === current?.provider && next?.model === current?.model &&
                next?.reasoningEffort === current?.reasoningEffort) existing.model.select(previous)
          } finally {
            borrowedSessions.delete(key)
          }
        } }
      }
      if (existing && hasUsableSessionCwd(existing)) {
        const dispose = setupSession(existing.ctx, job, live)
        try {
          if (options.agentOptions?.provider && options.agentOptions.model) {
            existing.model.select({ provider: options.agentOptions.provider, model: options.agentOptions.model,
              reasoningEffort: options.agentOptions.reasoningEffort })
          }
          return { agent: existing, dispose: async () => dispose() }
        } catch (error) {
          dispose()
          throw error
        }
      }
      if (sessionId) {
        try {
          const resumed = await ctx.agents.resume({ ...options, setup, resumeSessionId: sessionId })
          if (hasUsableSessionCwd(resumed.agent)) return resumed
          await resumed.dispose().catch(() => {})
        } catch (error) {
          if (!isMissingSessionResumeError(error)) throw error
        }
      }
      return createFresh()
    })()
    const opening = live.opening
    try {
      return live.handle = await opening
    } finally {
      if (live.opening === opening) live.opening = undefined
    }
  }

  function setupSession(child: Context, job: DeliveryJob, live: AnalysisSession) {
    const previous = sessionBindings.get(child)
    if (previous && previous.live !== live && previous.live.round) {
      throw new Error('此会话正在处理另一个部署任务，请等待完成或为本次另开会话')
    }
    previous?.dispose()
    const disposers: (() => void)[] = []
    const binding = {
      live,
      dispose() {
        if (sessionBindings.get(child) !== binding) return
        sessionBindings.delete(child)
        live.handle = undefined
        live.registerRound = undefined
        live.clearRound = undefined
        for (const dispose of disposers.reverse()) dispose()
      },
    }
    sessionBindings.set(child, binding)
    try {
      registerSession(child, job, live, disposers)
    } catch (error) {
      binding.dispose()
      throw error
    }
    return binding.dispose
  }

  function registerSession(child: Context, job: DeliveryJob, live: AnalysisSession, disposers: (() => void)[]) {
    const updating = job.deliveryMode ? job.deliveryMode === 'update' : Boolean(job.upgrade)
    const deliveryPrompt = loadBundledSkillText(updating ? 'UPDATE.md' : 'SKILL.md') + '\n' +
      loadBundledSkillText('references/delivery-files.md')
    const assessmentPrompt = loadBundledSkillText('references/assessment.md')
    disposers.push(child.tools.restrict({ allow: [] }))
    if (typeof child.tools.guard === 'function') {
      disposers.push(child.tools.guard(createDeliveryToolGuard(() => live.round ? new Set(live.round.tools.keys()) : undefined)))
    }
    disposers.push(child.systemPrompt.section({ name: 'opc-delivery', order: 1,
      text: () => live.followupPrompt ?? (live.round?.assessment ? assessmentPrompt : deliveryPrompt), complete: true, interpolate: false }))
    const roundDisposers: (() => void)[] = []
    const clearRound = () => {
      for (const dispose of roundDisposers.splice(0)) dispose()
    }
    disposers.push(clearRound)
    live.clearRound = clearRound
    live.registerRound = round => {
      clearRound()
      for (const [name, tool] of round.tools) {
        const dispose = child.tools.register({ ...tool, execute: (...args) => {
          const current = live.round?.tools.get(name)
          if (!current) throw new Error('请先继续当前应用准备')
          return current.execute(...args)
        } })
        if (typeof dispose === 'function') roundDisposers.push(dispose)
      }
    }
    if (live.round) live.registerRound(live.round)
    disposers.push(child.on('agent/pre-step', async ({ signal: turnSignal }, next) => {
      const decision = await next()
      if (decision.kind !== 'enter' || !decision.messages.length) return decision
      if (!live.round && decision.messages.some(message => message.source.kind === 'user' && 'rpcId' in message.source)) {
        const deployed = await delivery.getDeploymentFollowup(job.id, live.context)
        turnSignal.throwIfAborted()
        if (deployed && !live.round) {
          live.followupPrompt = [
            '你正在原部署会话中提供部署后答疑。根据本会话的部署记录和应用说明，直接回答用户的问题。',
            '用普通用户能理解的话说明登录入口、配置项用途、在哪里操作以及怎样确认结果。信息不足时说明需要核实的内容。',
            '部署记录中的 verified 表示发布流程已完成，awaiting_page_verification 表示部署已完成但仍待页面验证，superseded 表示这是历史部署。',
            `本会话关联的部署记录：${JSON.stringify(deployed)}`,
          ].join('\n')
          return decision
        }
        const configReview = await delivery.getConfigReviewContext(job.id, live.context)
        turnSignal.throwIfAborted()
        if (configReview && !live.round) {
          const phase = configReview.deployment_progress?.phase
          const hasSubmissionIssue = phase === 'submission_rejected' || phase === 'blocked_previous' || Boolean(configReview.deployment_error)
          live.followupPrompt = hasSubmissionIssue
            ? [
                '你正在原部署会话中向用户解释当前应用第 4 步发布被平台拦截或阻塞的原因。',
                '本次发布在提交阶段即被平台拒绝或阻塞，尚未进入镜像构建、容器启动或运行验收阶段，因此不存在构建日志、容器运行日志或可验收阶段。',
                '直接根据下方记录中的 deployment_error 与 deployment_progress 向用户说明真实原因和下一步处理建议；严禁猜测容器启动、健康检查、端口或 worker 争抢等运行时问题，也不要要求用户重新粘贴右侧报错。',
                '如果报错表明平台侧数据资源目标变更或需要运维对账（例如数据资源绑定摘要不一致），请明确告知用户修改第 3 步表单无法解决，需联系运维或平台管理员核对资源配置与线上版本记录后再重新发布。',
                '如果报错属于配置值或交付包可调整的问题，请引导用户点击右侧「返回第三步」修改配置，或点击「返回核对方案」回到第 2 步调整。',
                `当前发布状态与配置概览：${JSON.stringify(configReview)}`,
              ].join('\n')
            : [
                '你正在原部署会话中协助用户核对当前应用的第 3 步部署配置。用普通用户听得懂的话直接回答配置项用途、填写方式以及应该在右侧表单中修改哪一项。',
                '你只能提供解答和修改建议，无法直接修改右侧表单；请引导用户在右侧配置表单中手动修改并最终确认发布。',
                '如果用户要求修改源码、Dockerfile、监听端口、已绑定平台资源、数据库连接、持久化挂载或新增配置项，请解释影响并引导用户点击右侧的「返回核对方案」，返回第 2 步继续调整。',
                `当前待发布配置概览：${JSON.stringify(configReview)}`,
              ].join('\n')
          return decision
        }
      }
      live.followupPrompt = undefined
      if (!live.round && !await delivery.canResumeFromChat(job.id, live.context)) {
        return decision
      }
      const messages = []
      for (const message of decision.messages) {
        if (message.source.kind !== 'user' || !('rpcId' in message.source)) {
          messages.push(message)
          continue
        }
        const text = message.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n').trim()
        if (!text) continue
        if (!live.round) {
          await new Promise<void>((resolve, reject) => {
            delivery.startAnalysis(job.id, '', live.context, undefined, {
              mode: 'resume', fromChat: true, onChatReady: resolve,
            }).catch(reject)
          })
        }
        const current = live.round
        if (!current || !await current.ready) throw new Error('当前应用会话未恢复，请核对任务状态后重试')
        const safeText = await current.reply(text, turnSignal)
        if (safeText) messages.push({ ...message, content: [{ type: 'text' as const, text: safeText }] })
      }
      return messages.length ? { ...decision, messages } : { kind: 'reject' }
    }))
  }

  delivery.analyze = async (job, root, feedback, signal, onSessionReady, fromChat, assessment) => {
    const parent = ctx.agents.get(job.session as never)
    const currentAgent = job.analysisSessionId ? ctx.agents.get(job.analysisSessionId as never) : undefined
    const chatSelection = currentAgent?.model.current() ?? currentAgent?.session.requestHeader()?.config
    const explicitSelection = chatSelection ?? deliveryAgentOptions(job) ??
      (!job.analysisSessionId || job.keepCurrentSession ? parent?.model.current() ?? parent?.session.requestHeader()?.config : undefined)
    const selection = explicitSelection ?? await resolveAutoModelSelection()
    if (!selection && !job.analysisSessionId) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR)
    const appCtxId = delivery.core.auth.contexts.applicationContextId!
    const isRepair = Boolean(job.failedRevision || job.failedSnapshot || job.failureContext || job.analysisMode === 'repair')
    const port = job.port ?? 8080
    const portLocked = job.portAuto !== true
    const updating = job.deliveryMode ? job.deliveryMode === 'update' : Boolean(job.upgrade)
    const inspectActions = [
      'source_overview', 'inventory', 'scan_routes_and_pages', 'read', 'read_current_proposal', 'read_failed', 'reference', 'template',
      'inspect_local_storage', 'read_go_dependency', 'resources', 'config_values', 'read_source_connection',
      ...(updating ? ['active_version', 'version_file', 'database_schema'] : []),
    ]
    const observationKinds = ['state', 'http', 'operation', ...(updating ? ['rehearsal'] : [])]
    const repairInstructions = isRepair
      ? '\n修复失败部署时，先核对失败阶段和证据，需要时用 read_failed 读取失败制品。用 read_current_proposal 取得已接受的完整字段；由你判断只改配置、重试，还是提交必要的完整替换文件。'
      : ''
    const hasDeploymentLog = Boolean(job.failedRevision && job.failedRevision === job.deploymentLogRevision)
    const portInstructions = portLocked
      ? `本任务锁定的容器端口为 ${port}。`
      : `容器端口策略：优先识别并沿用应用自身默认监听端口（从源码、现有 Dockerfile 或真实配置文件核实）；若应用无默认端口（或依赖外部注入 PORT 且无兜底值），则使用 OPC 默认端口 ${port}。${job.upgrade ? `本次为升级部署，如新版未变更端口优先沿用线上当前端口 ${port}。` : ''}容器内必须监听 0.0.0.0（禁止监听 127.0.0.1），且契约 configs 中的 PORT 必须与 runtime.port 一致，不要引用 *.example 示例文件中冲突的 PORT 或占位密钥。`
    const previousPlan = compactPreviousPlan(job.proposal)
    const prevPlan = previousPlan && Buffer.byteLength(JSON.stringify(previousPlan)) <= 16_000 ? previousPlan : undefined
    const taskInstruction = assessment
      ? `当前是${assessment.phase === 'build' ? '构建产物' : '运行版本'}验收阶段。先通过 opc_delivery_observe 读取事实，然后提交 opc_delivery_assess 结论。`
      : job.analysisFailure || previousPlan ? '根据本轮已保存的草稿、暂存文件和上次反馈继续，只补缺项和失败相关证据。'
      : isRepair ? '先核对本次失败日志和对应交付文件，沿用已确认方案，只修复导致中断的问题。'
        : '按部署指南完成本次应用改造。'

    const timeout = new AbortController()
    const abort = AbortSignal.any([signal, timeout.signal])
    const budget = new AnalysisBudget({ assessment: Boolean(assessment) })
    let deadline: ReturnType<typeof setTimeout> | undefined
    const setDeadline = (ms: number) => {
      clearTimeout(deadline)
      deadline = setTimeout(() => timeout.abort(new Error(ms === REPLY_TIMEOUT_MS
        ? '等待确认超时。已保留当前方案，可以继续准备。'
        : assessment ? 'AI 部署验收达到 15 分钟上限，可以重新验收。'
          : 'AI 分析达到 15 分钟上限。已保留当前草稿和回答，可以继续准备。')), ms)
      deadline.unref()
    }
    const extendAnalysisDeadline = () => {
      const nextMs = budget.extendOnProgress()
      if (nextMs !== undefined) setDeadline(nextMs)
    }
    let wakeReply: (() => void) | undefined
    let replyCount = 0
    const sessionReady = Promise.withResolvers<boolean>()
    const validationErrors: string[] = []
    const observations = new Map<string, DeliveryObservation>()
    let activeVersion: Promise<AppDocument> | undefined
    const readActiveVersion = () => activeVersion ??= (async (): Promise<AppDocument> => {
      if (!updating) throw new Error('首次部署没有可沿用的应用版本')
      const app = await delivery.platform(`/${job.slug}`, appCtxId)
      if (!app.can_manage) throw new Error('没有读取此应用版本的权限')
      const { versions } = await delivery.platform(`/${job.slug}/versions`, appCtxId)
      const releases: AppDocument[] = Array.isArray(versions) ? versions : []
      const active = releases.find(item => item.is_active === true && item.status === 'running')
        ?? (app.status === 'running' ? releases.find(item => item.version === app.current_version && item.status === 'running') : undefined)
      if (!active) throw new Error('找不到当前生效版本')
      return { ...active, storage_mounts: app.storage_mounts ?? active.storage_mounts }
    })().catch(error => { activeVersion = undefined; throw error })
    const activePlans = new Map<number, Promise<AppDocument>>()
    const readActivePlan = (active: AppDocument) => {
      if (!active.download_urls?.['delivery.json']) return undefined
      const existing = activePlans.get(active.version)
      if (existing) return existing
      const plan = delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/delivery.json`, appCtxId, { signal: abort })
        .catch(error => { activePlans.delete(active.version); throw error })
      activePlans.set(active.version, plan)
      return plan
    }
    const readActiveSnapshot = async (active: AppDocument) => {
      if (!active.download_urls?.['confirmed-deployment.json']) return undefined
      const snapshot = await delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/confirmed-deployment.json`, appCtxId)
      if (snapshot.config_revision !== active.config_revision) {
        activeVersion = undefined
        throw new Error('生效配置在读取期间已变化，请重新读取基线')
      }
      return snapshot
    }
    const rejectedProposals = new Set<string>()
    let consecutiveValidationErrors = 0
    let validationStopped = false
    let draftFileChanges: { id?: string; path?: string; reason?: string }[] = []
    try {
      const draftsRaw = JSON.parse(readFileSync(join(root, 'draft_files.json'), 'utf8'))
      if (draftsRaw && typeof draftsRaw === 'object') {
        draftFileChanges = Object.values(draftsRaw).map((c: any) => ({ id: c?.id, path: c?.path, reason: c?.reason }))
      }
    } catch { /* no staged draft files yet */ }
    const agentOptions = selection && !job.analysisSessionId
      ? { provider: selection.provider, model: selection.model, reasoningEffort: selection.reasoningEffort }
      : undefined
    const live = getSession(job.id, appCtxId)
    if (live.round) throw new Error('此会话正在处理消息，请等待完成后继续')
    const round: AnalysisRound = {
      tools: new Map(),
      assessment: Boolean(assessment),
      ready: sessionReady.promise,
      async reply(text, turnSignal) {
        if (assessment) return worker({ action: 'redact_feedback', root, text: text.slice(0, 20_000) }, AbortSignal.any([abort, turnSignal]))
        const safeText = await delivery.recordAnalysisReply(job, root, text, AbortSignal.any([abort, turnSignal]))
        validationErrors.length = 0
        rejectedProposals.clear()
        consecutiveValidationErrors = 0
        validationStopped = false
        replyCount++
        wakeReply?.()
        return safeText
      },
    }
    const register = (tool: ToolDefinition) => {
      if (!assessment || ['opc_delivery_observe', 'opc_delivery_assess'].includes(tool.name)) round.tools.set(tool.name, tool)
    }
    const output = jsonOutput
    register(defineTool({ name: 'opc_delivery_observe',
      description: '读取候选版本实际事实。state 读取状态和日志；运行态 http 或 operation 必须用 target 指定交付契约中的只读验收目标 ID。' +
        (updating ? '已确认 PostgreSQL 迁移时，rehearsal 在隔离库演练。' : ''),
      parameters: {
        kind: { type: 'string', enum: observationKinds, required: true },
        target: { type: 'string' },
        expected_statuses: { type: 'array', items: { type: 'number' } }, within_seconds: { type: 'number' },
        params: { type: 'object', additionalProperties: true },
        body: { type: 'object', additionalProperties: true },
      }, output,
      async execute(args) {
        if (!assessment || assessment.result) throw new Error('当前没有可验收的部署阶段')
        if (!observationKinds.includes(args.kind)) throw new Error('当前部署任务不支持该验收操作')
        if (!job.requestId) throw new Error('当前没有可核对的部署请求回执')
        if (args.kind === 'http' || args.kind === 'operation') {
          const targets: AppDocument[] = job.proposal?.contract?.verification?.targets ?? []
          if (!args.target || !targets.some(target => target.id === args.target && target.kind === args.kind)) {
            throw new Error('请使用当前交付契约声明的同类型只读验收目标 ID')
          }
        }
        if (observations.size >= 30) throw new Error('本轮事实读取已达到上限，请据此提交结论')
        const result = await delivery.observeDeployment(job, root, args, appCtxId, abort)
        const id = randomUUID()
        observations.set(id, { kind: args.kind, target: args.target, request_id: job.requestId, result })
        return JSON.stringify({ id, result })
      },
    }))
    register(defineTool({ name: 'opc_delivery_assess', description: '根据本轮实际观察提交构建或运行验收结论。使用 opc_delivery_observe 返回的证据 ID。',
      parameters: {
        outcome: { type: 'string', required: true, enum: ['passed', 'failed'] },
        report: { type: 'string', required: true },
        evidence: { type: 'array', items: { type: 'string' }, required: true },
      }, output,
      async execute(args) {
        if (!assessment || assessment.result) throw new Error('当前没有可提交的部署验收')
        const ids = [...new Set(args.evidence)]
        if (!args.report.trim() || args.report.length > 2000 || !ids.length || ids.length > 12 || ids.some(id => !observations.has(id))) {
          throw new Error('请提交简短结论以及本轮工具读取的证据 ID')
        }
        const evidence = ids.map(id => observations.get(id)!)
        if (args.outcome === 'passed') {
          const enough = assessment.phase === 'build'
            ? evidence.some(item => item.kind === 'state' && item.result.status === 'built')
            : evidence.some(item => (item.kind === 'http' || item.kind === 'operation') && item.target &&
              Number.isInteger(item.result.status) && item.result.status >= 100 && item.result.status <= 599)
          if (!enough) throw new Error(assessment.phase === 'build'
            ? '构建通过需要本轮实际 built 回执'
            : '运行验收通过需要已声明验收目标的实际响应；状态、日志和连接失败不能作为业务响应')
        }
        assessment.result = { phase: assessment.phase, outcome: args.outcome,
          report: await worker({ action: 'redact_feedback', root, text: args.report }, abort),
          evidence: evidence.map(item => JSON.stringify(item)) }
        return '验收结论与证据已记录。'
      },
    }))
    register(defineTool({ name: 'opc_delivery_inspect',
      description: '只读检查应用。source_overview 查看重点文件、ignore_files 和可用的版本变更；inventory 分页读取完整源码清单；read 或 read_failed 传 path；read_current_proposal 读取已接受的方案，可传 contract.configs 等字段及 next_start。resources 读取平台资源；config_values 读取配置生效值；reference 传文件名，例如 contract.md；template 传 language 和 version。也可用 scan_routes_and_pages、inspect_local_storage、read_go_dependency 和 read_source_connection。' +
        (updating ? 'active_version 读取线上基线；version_file 传 path 读取该版本文件；database_schema 读取应用专属 PostgreSQL 的结构。' : ''),
      parameters: {
        action: { type: 'string', enum: inspectActions, required: true },
        path: { type: 'string' },
        proposed: { type: 'boolean' },
        language: { type: 'string' },
        version: { type: 'string' },
        name: { type: 'string' },
        schema: { type: 'string' },
        table: { type: 'string' },
        key: { type: 'string' },
        source: { type: 'object', additionalProperties: true },
        bindings: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
          key: { type: 'string', required: true }, resource_id: { type: 'string', required: true }, resource_key: { type: 'string', required: true },
        } } },
        module: { type: 'string' },
        start: { type: 'number' },
      }, output,
      async execute(args) {
        if (!inspectActions.includes(args.action)) throw new Error('当前部署任务不支持该读取操作')
        const referenceName = args.name?.endsWith('.md') ? args.name : `${args.name ?? ''}.md`
        if (args.action === 'reference' && !['delivery-files.md', 'contract.md', 'framework-checks.md'].includes(referenceName)) {
          throw new Error('请读取 delivery-files.md、contract.md 或 framework-checks.md')
        }
        job.events.push(formatToolStep(args.action, args.path, args.language))
        delivery.core.emit('change')
        if (args.action === 'read_current_proposal') return JSON.stringify(readCurrentProposal(job.proposal, args.path, args.start))
        if (args.action === 'source_overview') {
          const baseline = updating ? await readActiveVersion()
            .then(active => delivery.localAnalysisBaseline(job.slug, active, appCtxId)).catch(() => undefined) : undefined
          try {
            return JSON.stringify(await worker({ action: 'source_overview', root, start: args.start, baseline_inventory: baseline?.inventory }, abort))
          } catch (error) {
            if (!baseline?.inventory || abort.aborted) throw error
            return JSON.stringify(await worker({ action: 'source_overview', root, start: args.start }, abort))
          }
        }
        if (args.action === 'resources') {
          const response = await delivery.platform('/resources', appCtxId, { query: { slug: job.slug } })
          return JSON.stringify((response.resources ?? []).map(({ id, name, type, env_keys, is_default, supports_auto_migration, host, port, database_name }: AppDocument) =>
            ({ id, name, type, env_keys, is_default, supports_auto_migration, host, port, database_name })))
        }
        if (args.action === 'config_values') {
          const values = await delivery.previewDeliveryConfig(job, root, appCtxId, abort, job.status === 'review')
          return JSON.stringify({ configs: values, resources: await delivery.resolveResourceValues(job.slug, args.bindings ?? [], appCtxId) })
        }
        if (args.action === 'active_version') {
          const active = await readActiveVersion()
          const plan = await readActivePlan(active)
          const snapshot = await readActiveSnapshot(active)
          const baseline = { version: active.version, config_revision: active.config_revision, container_port: active.container_port,
            configs: (active.app_config ?? snapshot?.app_config ?? []).map(({ key, value, effective_value, secret, resource_id, resource_key, has_value, preserve_on_upgrade }: AppDocument) =>
              ({ key, value: effective_value ?? value, secret, resource_id, resource_key, has_value, preserve_on_upgrade })),
            mounts: (snapshot?.storage_mounts ?? active.storage_mounts ?? []).map(({ name, container_path, resource_id, volume_name, storage_backend, kind, purpose }: AppDocument) =>
              ({ name, container_path, resource_id, volume_name, storage_backend, kind, purpose })),
            delivery: plan }
          if (args.path || args.start !== undefined) return JSON.stringify(readCurrentProposal(baseline, args.path, args.start))
          const result = JSON.stringify(baseline, null, 2)
          if (Buffer.byteLength(result) <= 24_000) return result
          return JSON.stringify({ version: active.version, config_revision: active.config_revision, container_port: active.container_port,
            paged: true, sections: ['configs', 'mounts', ...(plan ? ['delivery'] : [])],
            message: '线上基线较大。继续调用 active_version，按 path 分别读取 configs、mounts 或 delivery 下的具体字段，使用 next_start 续读。' })
        }
        if (args.action === 'version_file') {
          const active = await readActiveVersion()
          if (!args.path) throw new Error('请提供上一版交付文件路径')
          const normalizedPath = args.path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
          const file = await delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/app.tar`, appCtxId, { query: { file: normalizedPath } })
          if (typeof file?.text !== 'string') throw new Error('平台尚未提供上一版交付文件读取接口')
          const text = file.text
          const start = Math.max(0, (args.start ?? 1) - 1)
          return JSON.stringify({ path: normalizedPath, text: text.split('\n').slice(start, start + 200).join('\n') })
        }
        if (args.action === 'database_schema') {
          await readActiveVersion()
          return JSON.stringify(await delivery.platform(`/${job.slug}/database-schema`, appCtxId, {
            query: { ...(args.name ? { resource_id: args.name } : {}), ...(job.requestId ? { request_id: job.requestId } : {}),
              ...(args.table ? { table: args.table } : {}), ...(args.schema ? { schema: args.schema } : {}) },
          }))
        }
        if (args.action === 'template') {
          abort.throwIfAborted()
          const result = await delivery.platform('/dockerfile-templates', appCtxId, { query: { language: args.language ?? '', version: args.version ?? '' } })
          abort.throwIfAborted()
          return JSON.stringify(result.matched_template ?? null)
        }
        if (args.action === 'read_failed') {
          const revision = job.failedRevision || job.revision
          if (!revision) {
            const detail = job.error || job.failureContext
            throw new Error(detail
              ? `当前没有已落盘的失败部署制品或日志（最近错误：${detail}）。`
              : '当前还没有已落盘的失败部署制品或日志，因此无法读取 @deployment/logs 或历史交付文件。')
          }
          if (args.path === '@deployment/logs' && !job.deploymentLogRevision &&
              (job.deploymentProgress?.phase === 'submission_rejected' || job.deploymentProgress?.phase === 'blocked_previous')) {
            throw new Error(job.error
              ? `本次发布在提交阶段即被平台拦截，尚未进入镜像构建或容器启动，因此没有部署日志。平台报错：${job.error}`
              : '本次发布在提交阶段即被平台拦截，尚未进入镜像构建或容器启动，因此没有部署日志。')
          }
        }
        return JSON.stringify(await worker({ ...args, ...(args.action === 'reference' ? { name: referenceName } : {}),
          root, values_visible: true, revision: job.failedRevision || job.revision }, abort))
      } }))
    register(defineTool({ name: 'opc_delivery_propose_file', description: '暂存改造所需的 Dockerfile、配置或 SQL 文件。在 opc_delivery_submit 的 changes 中引用 ID 和实际部署路径。',
      parameters: {
        id: { type: 'string', required: true },
        path: { type: 'string', required: true },
        reason: { type: 'string', required: true },
        content: { type: 'string', required: true },
        executable: { type: 'boolean' },
        group: { type: 'string' },
      }, output,
      async execute(args) {
        if (assessment) throw new Error('当前正在验收，改造需回到原任务继续')
        if (job.status !== 'analyzing') throw new Error('本轮已提交方案')
        job.events.push(formatToolStep('propose_file', args.path))
        delivery.core.emit('change')
        const res = await worker({ action: 'propose_file', root, ...args, structured_delivery: true }, abort)
        budget.markDraftSaved()
        extendAnalysisDeadline()
        return JSON.stringify(res)
      } }))
    register(defineTool({ name: 'opc_delivery_draft',
      description: '按段暂存较大的提案。status 查询已保存段号；save 传 section、part、last，以及 content 或 items；clear 清空指定 section。完整后调用 opc_delivery_submit_draft。',
      parameters: {
        action: { type: 'string', enum: ['status', 'save', 'clear'], required: true },
        section: { type: 'string', description: 'proposal 或单个字段，如 contract.configs、file.docker' },
        part: { type: 'integer', description: '同一字段从 1 开始连续编号' },
        content: { type: 'string', description: '该段原文。proposal/契约字段拼接后应为合法 JSON，改造文件使用原始文本' },
        items: { type: 'array', items: { type: 'json' }, description: '为 contract.configs、contract.apis 等数组分批提供结构化条目。字段保持同一种格式。' },
        last: { type: 'boolean', description: '最后一段传 true' },
        replace: { type: 'boolean', description: '修改已保存的指定段时传 true' },
      }, output,
      async execute(args) {
        if (assessment || job.status !== 'analyzing') throw new Error('请先继续当前应用准备')
        const action = { status: 'proposal_draft_status', save: 'stage_proposal', clear: 'clear_proposal_section' }[args.action]
        if (!action) throw new Error('未知的草稿操作')
        const result = await worker({ ...args, action, root, draft_revision: job.revisionCount ?? 0 }, abort)
        if (args.action === 'save') {
          budget.markDraftSaved()
          extendAnalysisDeadline()
          if (args.last) {
            job.events.push(`已暂存提案内容：${args.section}`)
            delivery.core.emit('change')
          }
        }
        return JSON.stringify(result)
      },
    }))
    let submitting = false
    async function submitProposal(args: AppDocument, currentDraft = false, inherit: string[] = []) {
      if (assessment) throw new Error('当前正在验收，改造需回到原任务继续')
      if (submitting) throw new Error('当前提案正在校验，请等待校验结果')
      submitting = true
      try {
        if (job.status !== 'analyzing') throw new Error('本轮已提交方案')
        if (validationStopped) throw new Error('技术方案连续校验未通过，已停止自动重试')
        job.events.push(formatToolStep('submit'))
        delivery.core.emit('change')
        const { draft_id, proposal, ...fields } = args
        let candidate: AppDocument | undefined
        try {
          if (draft_id && (proposal || Object.values(fields).some(value => value !== undefined))) {
            throw new Error('请用 opc_delivery_submit_draft 提交当前草稿')
          }
          const savedDraft = currentDraft || draft_id
            ? await worker({ action: currentDraft ? 'assemble_current_proposal' : 'assemble_proposal',
              root, draft_revision: job.revisionCount ?? 0, draft_id }, abort)
            : undefined
          try {
            candidate = proposal ? JSON.parse(proposal) : { issues: [], unresolved: [], changes: [], decisions: [], ...(savedDraft ?? fields) }
          } catch (error) {
            if (error instanceof SyntaxError) throw new Error('提交的提案 JSON 格式无效。请用 opc_delivery_draft 分段保存，最后只提交草稿编号。')
            throw error
          }
          if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) throw new Error('提案必须是完整的 JSON 对象')
          if (Object.hasOwn(candidate, 'data_plan') && candidate.contract?.data_plan === undefined) {
            throw new Error('data_plan 放在了提案顶层。请将它移到 contract.data_plan，并补齐 contract 后提交完整提案。')
          }
          if (!candidate.contract || typeof candidate.contract !== 'object' || Array.isArray(candidate.contract)) {
            throw new Error('缺少有效的 contract 对象。请补齐 schema_version、runtime、build_context 等必填字段，并提交完整提案。')
          }
          if (inherit.length) {
            if (!updating) throw new Error('只有应用更新可以继承线上契约字段')
            const active = await readActiveVersion()
            const baseline = await readActivePlan(active)
            for (const field of new Set(inherit)) {
              if (!['configs', 'apis', 'pages'].includes(field)) throw new Error('不支持继承该字段')
              if (Object.hasOwn(candidate.contract, field)) throw new Error(`已提供 contract.${field}，请从继承清单中删去该字段`)
              const original = baseline?.contract?.[field]
              if (!Array.isArray(original)) throw new Error(`线上缺少 contract.${field}，请补齐本次提案的该字段`)
              if (field === 'configs') {
                const snapshot = active.app_config == null ? await readActiveSnapshot(active) : undefined
                const rows: AppDocument[] = active.app_config ?? snapshot?.app_config ?? []
                const live = new Map(rows.map(row => [row.key, row]))
                const missing = original.filter(config => {
                  const row = live.get(config.key)
                  return !row || (row.resource_id ? !row.resource_key : !row.has_value && row.value == null)
                }).map(config => config.key)
                if (missing.length) throw new Error(`这些配置缺少可沿用的生效值，请暂存完整配置及各自的取值来源：${missing.join('、')}`)
                candidate.contract.configs = original.map(({ value: _value, value_plan: _valuePlan,
                  resource_id: _resourceId, resource_key: _resourceKey, ...declaration }) => {
                  const current = live.get(declaration.key)!
                  return current.resource_id
                    ? { ...declaration, resource_id: current.resource_id, resource_key: current.resource_key, value_plan: { kind: 'resource' } }
                    : { ...declaration, value_plan: { kind: 'inherit' } }
                })
              } else candidate.contract[field] = original
            }
          }
          if (savedDraft) {
            const missing = ['summary', 'readiness'].filter(field => candidate![field] == null)
            const blocked = candidate.unresolved?.length || candidate.contract.unresolved?.length
            const required = ['schema_version', 'name', 'description', 'runtime', 'build_context', 'storage_mounts', 'apis', 'pages']
            if (!blocked) required.push('data_plan', 'configs')
            for (const field of required) {
              if (candidate.contract[field] == null) missing.push(`contract.${field}`)
            }
            if (missing.length) throw new Error(`提案草稿缺少以下字段，请补齐后提交：${missing.join('、')}`)
          }
          candidate.contract = { ...candidate.contract, slug: job.slug, base_url: job.url }
          candidate.delivery_format = 1
          candidate.config_format = 1
          candidate.verification_format = 1
          const strategy = candidate.contract?.data_plan?.strategy
          const strategies = deliveryDataStrategies(updating)
          const waitingForDecision = candidate.unresolved?.length || candidate.contract?.unresolved?.length
          if ((strategy !== undefined || !waitingForDecision) && !strategies.includes(strategy)) {
            const allowed = strategies.join('、')
            if (strategy == null || strategy === '') {
              throw new Error(`缺少 contract.data_plan.strategy。请在完整 contract 的 data_plan 中填写 ${allowed}，并补齐 summary 和 recovery。`)
            }
            throw new Error(`${updating ? '应用更新' : '首次部署'}的 contract.data_plan.strategy 只允许 ${allowed}`)
          }
          const readiness = candidate.readiness
          if (!readiness || !['ready', 'blocked'].includes(readiness.outcome) ||
              typeof readiness.reason !== 'string' || !readiness.reason.trim()) {
            throw new Error('请根据实际证据提交 readiness.outcome（ready 或 blocked）及 readiness.reason')
          }
          if ((readiness.outcome === 'blocked') !== Boolean(waitingForDecision)) {
            throw new Error('readiness 必须与 unresolved 一致。待处理的阻塞要列明原因，准备就绪时清空已解决项')
          }
          let existingMounts: AppDocument[] = []
          if (updating) {
            const active = await readActiveVersion()
            candidate.base_version = active.version
            candidate.base_config_revision = active.config_revision ?? ''
            const needsSnapshot = active.app_config == null ||
              (Array.isArray(candidate.contract?.storage_mounts) && candidate.contract.storage_mounts.length > 0 && active.storage_mounts == null)
            const snapshot = needsSnapshot ? await readActiveSnapshot(active) : undefined
            const activeConfig = active.app_config ?? snapshot?.app_config ?? []
            existingMounts = snapshot?.storage_mounts ?? active.storage_mounts ?? []
            const previous = new Map(activeConfig.map((c: AppDocument) => [c.key, c]))
            for (const config of candidate.contract?.configs ?? []) {
              if (!previous.has(config.key) && config.value_plan?.kind === 'inherit') {
                throw new Error(`线上生效版本不存在配置 ${config.key}，请声明此项实际取值来源`)
              }
              if ((previous.get(config.key) as AppDocument | undefined)?.has_value && config.value_plan?.kind === 'generate') {
                throw new Error(`现有配置 ${config.key} 已有值，升级请继承线上配置，不能自动重新生成`)
              }
            }
          } else {
            candidate.base_version = 0
            if (job.retryAppId) {
              const app = await delivery.platform(`/${job.slug}`, appCtxId)
              if (!app.can_manage || app.id !== job.retryAppId || app.current_version !== 0) throw new Error('应用已变化，请刷新后重新部署')
              existingMounts = app.storage_mounts ?? []
            }
          }
          await delivery.submit(job, root, candidate, abort, { dockerfileOnly: true, resourceReview: { contextId: appCtxId, existingMounts } })
          budget.markSubmitted()
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          const detail = await worker({ action: 'redact_feedback', root, text: message.slice(0, 2000) }, abort)
          const duplicateError = validationErrors.includes(detail)
          consecutiveValidationErrors = validationErrors.at(-1) === detail ? consecutiveValidationErrors + 1 : 1
          validationErrors.push(detail)
          job.analysisFailure = detail
          let referencedDrafts: unknown[] = []
          if (Array.isArray(candidate?.changes) && candidate.changes.length) {
            try {
              const drafts: Record<string, AppDocument> = JSON.parse(readFileSync(join(root, 'draft_files.json'), 'utf8'))
              referencedDrafts = candidate.changes.map((change: AppDocument | null) => change?.id ? drafts[change.id]
                : change?.path ? Object.values(drafts).findLast(draft => draft.path === change.path) : undefined)
            } catch {}
          }
          const rejected = candidate ? fingerprint({ proposal: candidate, referencedDrafts, reason: detail }) : undefined
          validationStopped = (rejected !== undefined && rejectedProposals.has(rejected)) || consecutiveValidationErrors >= MAX_REPEATED_VALIDATION_ERRORS ||
            validationErrors.length >= MAX_VALIDATION_FAILURES
          if (rejected) rejectedProposals.add(rejected)
          if (!duplicateError) job.events.push(`提案校验未通过：${detail}`)
          delivery.core.emit('change')
          if (validationStopped) cancel()
          throw new Error(detail)
        }
        const questions = analysisQuestions(job.proposal)
        return questions.length
          ? `方案已保存，等待用户回复。请在当前对话中列出待确认的问题与可选方案，再结束本轮：\n${questions.join('\n')}`
          : '方案已通过校验并保存。请向用户说明关键改造和待填项。OPC 随后生成交付包，实际准备结果以任务状态为准。'
      } finally {
        submitting = false
      }
    }
    register(defineTool({ name: 'opc_delivery_submit', description: '直接提交小型完整提案。结构化参数包含完整 contract，数据计划放在 contract.data_plan。大型提案请调用 opc_delivery_submit_draft。',
      parameters: proposalParameters(port, portLocked, updating), output,
      execute: args => submitProposal(args),
    }))
    register(defineTool({ name: 'opc_delivery_submit_draft', description: '提交当前任务中由 opc_delivery_draft 保存的草稿。系统自动读取本轮草稿。' +
      (updating ? '仅当你已验证与线上版本兼容时，用 inherit 指定省略并沿用的字段。' : ''),
      parameters: { ...(updating ? { inherit: { type: 'array', items: { type: 'string', enum: ['configs', 'apis', 'pages'] } } as const } : {}) },
      output,
      execute: args => submitProposal({}, true, args.inherit),
    }))
    const fallbackAgentOptions = selection
      ? { provider: selection.provider, model: selection.model, reasoningEffort: selection.reasoningEffort }
      : undefined
    live.followupPrompt = undefined
    live.round = round
    let analysis: AgentHandle
    try {
      live.registerRound?.(round)
      analysis = await openSession(job, live, { agentOptions, signal: abort }, root, fallbackAgentOptions)
      if (!(analysis.agent.model?.current() ?? analysis.agent.session?.requestHeader?.()?.config) && fallbackAgentOptions) {
        analysis.agent.model?.select(fallbackAgentOptions)
      }
    } catch (error) {
      if (live.round === round) {
        live.round = undefined
        live.clearRound?.()
      }
      if (!live.handle) sessions.delete(job.id)
      sessionReady.resolve(false)
      throw error
    }
    const turnOutcome: { failure?: LlmFailure; truncated?: boolean; stopped?: boolean } = {}
    const getTurnOutcome = () => ({ ...turnOutcome })
    const injectNudge = (nudge: { summary: string; message: string }) => {
      scheduleAnalysisInject(
        () => !abort.aborted && job.status === 'analyzing' && !assessment,
        () => {
          analysis.agent.inject({
            id: randomUUID() as never,
            role: 'user',
            source: { kind: 'opc-app-delivery', form: 'notice', summary: nudge.summary },
            content: [{ type: 'text', text: nudge.message }],
          })
        },
      )
    }
    const stopObserving = ctx.on('session/event', (session, event) => {
      if (session !== analysis.agent.session) return
      if (event.type === 'tool/call' && job.status === 'analyzing' && !assessment) {
        const toolName = typeof (event.data as { name?: unknown })?.name === 'string' ? (event.data as { name: string }).name : ''
        const nudge = budget.onUnexpectedToolCall(toolName)
        if (nudge) injectNudge(nudge)
        return
      }
      if (event.type === 'step/end' && job.status === 'analyzing' && !assessment) {
        const nudge = budget.onStep()
        if (nudge) injectNudge(nudge)
        return
      }
      if (event.type !== 'turn/end') return
      const reason = event.data.reason
      turnOutcome.failure = reason.kind === 'error' ? reason.error : undefined
      turnOutcome.truncated = reason.kind === 'max-tokens'
      turnOutcome.stopped = reason.kind === 'aborted' && reason.reason.kind === 'user'
    })
    const cancel = () => { analysis.agent.cancel({ kind: 'user' }, job.keepCurrentSession ? { keepInbox: true } : undefined) }
    const onAbort = () => {
      sessionReady.resolve(false)
      cancel()
      wakeReply?.()
    }
    abort.addEventListener('abort', onAbort, { once: true })
    const send = (text: string) => {
      analysis.agent.followup({
        id: randomUUID() as never,
        role: 'user',
        source: { kind: 'user' },
        content: [{
          type: 'text',
          text,
        }],
      })
    }
    try {
      abort.throwIfAborted()
      setDeadline(ANALYSIS_TIMEOUT_MS)
      const session = analysis.agent.session
      const selectedModel = analysis.agent.model?.current() ?? session.requestHeader?.()?.config ?? selection
      if (selectedModel) {
        const { provider, model, reasoningEffort } = selectedModel
        job.modelSelection = { provider, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) }
      }
      const titles = ctx.get('sessionTitle')
      if (!job.keepCurrentSession && titles && titles.get(session)?.source.kind !== 'user') {
        titles.rename(session, `部署${job.name}`)
      }
      const previous = !assessment && (job.published || job.upgrade)
        ? await delivery.platform('/' + job.slug, appCtxId).catch(() => undefined)
        : undefined
      const runtimeLogs = !assessment && job.published && (!hasDeploymentLog || needsFallbackRuntimeLogs(job.failureContext))
        ? await delivery.platform('/' + job.slug + '/logs', appCtxId).catch(() => undefined)
        : undefined

      if (!assessment && (isRepair || (job.published && (previous?.error_message || previous?.build_log || runtimeLogs?.runtime_logs)))) {
        const mergedFailure = mergeFailureContext({
          currentFailure: job.failureContext,
          errorMessage: !hasDeploymentLog ? previous?.error_message : undefined,
          buildLog: !hasDeploymentLog ? previous?.build_log : undefined,
          runtimeLogs: runtimeLogs?.runtime_logs,
        })
        if (mergedFailure) {
          job.failureContext = await worker({ action: 'redact_feedback', root, text: mergedFailure }, abort)
        }
      }

      const deployedBaseline = job.upgrade && previous ? {
        current_version: previous.current_version,
        container_port: previous.container_port,
        language: previous.language,
        runtime_version: previous.runtime_version,
        storage_mounts: Array.isArray(previous.storage_mounts)
          ? previous.storage_mounts.map((m: AppDocument) => ({
            id: m.id,
            kind: m.kind,
            container_path: m.container_path,
            resource_id: m.resource_id,
            seed_subpath: m.seed_subpath,
            description: m.description,
          }))
          : [],
        resource_ids: Array.isArray(previous.resource_ids) ? previous.resource_ids : [],
        config_keys: Array.isArray(previous.app_config)
          ? previous.app_config.map((c: AppDocument) => ({
            key: c.key,
            has_value: Boolean(c.has_value || c.value || c.resource_id),
            resource_id: c.resource_id || undefined,
          }))
          : [],
      } : undefined

      abort.throwIfAborted()
      const waitingForReply = !assessment && job.status === 'review' && analysisQuestions(job.proposal).length > 0
      const draft = !assessment && Boolean(job.analysisFailure || job.proposal || job.events.includes('🔄 正在继续准备应用'))
        ? await worker({ action: 'proposal_draft_status', root, draft_revision: job.revisionCount ?? 0 }, abort).catch(() => undefined)
        : undefined
      abort.throwIfAborted()
      const taskContext = JSON.stringify(assessment ? {
        name: job.name,
        slug: job.slug,
        request_id: job.requestId,
        assessment_phase: assessment.phase,
        task: taskInstruction,
        contract: { verification: { targets: job.proposal?.contract?.verification?.targets ?? [] },
          data_plan: { strategy: job.proposal?.contract?.data_plan?.strategy } },
      } : {
        name: job.name,
        description: job.description ?? '',
        slug: job.slug,
        base_url: job.url,
        container_port: port,
        port_policy: portLocked ? 'locked' : 'prefer_app_default_else_opc_default',
        default_container_port: port,
        upgrade: Boolean(job.upgrade),
        deployed_baseline: deployedBaseline,
        instructions: portInstructions + repairInstructions,
        user_answers: job.feedbackHistory || feedback,
        previous_validation_failure: job.analysisFailure ?? '',
        draft_sections: draft?.available ? draft.sections : undefined,
        draft_file_changes: draftFileChanges,
        analysis_mode: isRepair ? 'repair' : 'analysis',
        existing_deployment: Boolean(job.upgrade || job.published),
        previous_plan: prevPlan,
        previous_plan_available: Boolean(job.proposal),
        failed_snapshot: job.failedSnapshot,
        failure_log: job.failureContext ?? '',
        deployment_log: hasDeploymentLog ? '先调用 opc_delivery_inspect，action=read_failed，path=@deployment/logs，读取本次构建、部署与启动日志。用返回的 next_start 继续读取，直到定位报错和根因。' : undefined,
        task: waitingForReply ? '请结合 previous_plan 中的待确认事项处理接下来收到的用户回复。' : taskInstruction,
      })
      analysis.agent.inject({
        id: randomUUID() as never,
        role: 'user',
        source: { kind: 'opc-app-delivery', form: 'notice', summary: 'OPC 应用改造任务已载入' },
        content: [{ type: 'text', text: taskContext }],
      })
      const pendingQuestions = waitingForReply ? analysisQuestions(job.proposal) : []
      if (pendingQuestions.length > 0) {
        analysis.agent.inject({
          id: randomUUID() as never,
          role: 'user',
          source: { kind: 'opc-app-delivery', form: 'notice', summary: `等待确认的问题：${pendingQuestions.join('；')}` },
          content: [{ type: 'text', text: pendingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n') }],
        })
      }
      await onSessionReady(String(analysis.agent.session.id))
      sessionReady.resolve(true)
      let prompt = taskInstruction
      for (let attempt = 0; ; attempt++) {
        turnOutcome.failure = undefined
        turnOutcome.truncated = false
        turnOutcome.stopped = false
        const repliesBeforeTurn = replyCount
        let errorMessage = ''
        try {
          if (job.status === 'review') {
            if (!analysisQuestions(job.proposal).length) return
            setDeadline(REPLY_TIMEOUT_MS)
            if (!abort.aborted) await new Promise<void>(resolve => { wakeReply = resolve })
            wakeReply = undefined
            signal.throwIfAborted()
            if (abort.aborted && replyCount === repliesBeforeTurn) return
            abort.throwIfAborted()
            if (job.status === 'review' && !analysisQuestions(job.proposal).length) return
            setDeadline(budget.resetWindow())
          } else {
            abort.throwIfAborted()
            if (!fromChat || attempt > 0) send(prompt)
          }
          await analysis.agent.whenIdle()
          if (assessment?.result) return
        } catch (err) {
          if (signal.aborted || (abort.aborted && !validationStopped)) throw err
          errorMessage = err instanceof Error ? err.message : String(err)
        }
        if (job.status === 'review') {
          if (!analysisQuestions(job.proposal).length) return
          attempt = -1
          continue
        }
        if (validationStopped) {
          throw new Error(validationErrors.at(-1) ?? '技术方案连续校验未通过，已停止自动重试')
        }
        abort.throwIfAborted()
        const { failure, truncated, stopped } = getTurnOutcome()
        if (stopped) throw new Error('已停止 AI 分析，原源码和已有回答已保留。')
        if (replyCount !== repliesBeforeTurn) attempt = 0
        const providerMessage = failure?.message ?? errorMessage
        const badToolJson = /tool input is invalid JSON/i.test(providerMessage) ||
          (failure?.code === 'MALFORMED_RESPONSE' && /tool call.*JSON/i.test(providerMessage))
        const invalidOutput = badToolJson || truncated
        const networkError = /(?:timed?\s*out|timeout|connection\s*reset|ECONNRESET|ETIMEDOUT|fetch failed|network|terminated)/i.test(providerMessage)
        const reason = invalidOutput
          ? (badToolJson ? '模型返回的工具参数不是合法 JSON' : '模型输出达到长度上限')
          : providerMessage
            ? await worker({ action: 'redact_feedback', root, text: providerMessage.slice(0, 2000) }, abort)
            : validationErrors.at(-1) || (assessment ? 'AI 尚未提交验收结论' : 'AI 尚未提交完整提案')
        job.analysisFailure = reason
        if (providerMessage && !invalidOutput && !networkError) throw new Error(reason)
        if (attempt === 2) {
          if (/(?:timed?\s*out|timeout|AI.*超时)/i.test(reason)) {
            throw new Error('AI 服务请求超时。已保留当前草稿，可以继续准备或切换模型。')
          }
          if (/(?:connection\s*error|connection\s*reset|connect\s*timeout|ECONNRESET|ETIMEDOUT|fetch failed)/i.test(reason)) {
            throw new Error('AI 服务连接中断，原源码和已有回答已保留。请检查模型连接后重新分析。')
          }
          throw new Error(reason)
        }
        job.events.push(invalidOutput
          ? `🔄 ${reason}，正在继续提交已保存的提案（${attempt + 1}/2）`
          : networkError ? `🔄 AI 服务暂时中断，正在继续准备（${attempt + 1}/2）`
          : `🔄 正在修正应用准备检查（${attempt + 1}/2）`)
        delivery.core.emit('change')
        prompt = invalidOutput && !assessment
          ? `${reason}。用 opc_delivery_draft 的 status 查看已保存的字段和下一段编号，补齐后调用 opc_delivery_submit_draft。若继续受限，减少每段内容。`
          : !assessment && !job.proposal
            ? `用 opc_delivery_draft 的 status 确认已有内容。沿用已保存的段，只补反馈指出的问题。提交草稿用 opc_delivery_submit_draft，小型完整提案可直接提交：${reason}`
          : `先用 read_current_proposal 读取已接受的相关字段并保留完整方案，按以下反馈只修正需要改动的字段。需要补证据时只重读对应位置：${reason}`
      }
    } finally {
      sessionReady.resolve(false)
      clearTimeout(deadline)
      stopObserving()
      abort.removeEventListener('abort', onAbort)
      if (live.round === round) {
        live.round = undefined
        live.clearRound?.()
      }
      if (job.keepCurrentSession) {
        sessions.delete(job.id)
        await analysis.dispose()
      }
    }
  }
  ctx.effect(() => async () => {
    delivery.analyze = undefined
    delivery.validateSessionReuse = undefined
    delivery.validateModelAvailability = undefined
    await Promise.allSettled([...sessions.values()].map(session => session.handle?.dispose()))
    sessions.clear()
  })
}
