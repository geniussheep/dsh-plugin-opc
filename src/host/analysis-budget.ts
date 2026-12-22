import { existsSync } from 'node:fs'
import { dirname } from 'node:path'

export const ANALYSIS_TIMEOUT_MS = 15 * 60_000
export const ANALYSIS_PROGRESS_EXTENSION_MS = 8 * 60_000
export const ANALYSIS_MAX_TIMEOUT_MS = 30 * 60_000
export const ANALYSIS_SOFT_NUDGE_STEPS = 12
export const ANALYSIS_URGENT_NUDGE_STEPS = 20
export const ANALYSIS_SOFT_NUDGE_MS = 6 * 60_000
export const ANALYSIS_URGENT_NUDGE_MS = 10 * 60_000

export interface AnalysisNudge {
  level: 'soft' | 'urgent'
  summary: string
  message: string
}

export class AnalysisBudget {
  private startedAt: number
  private hardDeadlineAt: number
  private currentDeadlineAt: number
  private steps = 0
  private softSent = false
  private urgentSent = false
  private draftSaved = false
  private submitted = false
  private unexpectedToolCalls = 0
  private readonly assessment: boolean

  constructor(options: { startedAt?: number; assessment?: boolean } = {}) {
    const now = options.startedAt ?? Date.now()
    this.startedAt = now
    this.currentDeadlineAt = now + ANALYSIS_TIMEOUT_MS
    this.hardDeadlineAt = now + ANALYSIS_MAX_TIMEOUT_MS
    this.assessment = Boolean(options.assessment)
  }

  get deadlineAt(): number {
    return this.currentDeadlineAt
  }

  initialTimeoutMs(): number {
    return ANALYSIS_TIMEOUT_MS
  }

  resetWindow(now = Date.now()): number {
    this.startedAt = now
    this.currentDeadlineAt = now + ANALYSIS_TIMEOUT_MS
    this.hardDeadlineAt = now + ANALYSIS_MAX_TIMEOUT_MS
    this.steps = 0
    this.softSent = false
    this.urgentSent = false
    this.unexpectedToolCalls = 0
    return ANALYSIS_TIMEOUT_MS
  }

  markDraftSaved(): void {
    this.draftSaved = true
  }

  markSubmitted(): void {
    this.submitted = true
  }

  extendOnProgress(now = Date.now()): number | undefined {
    const target = Math.min(now + ANALYSIS_PROGRESS_EXTENSION_MS, this.hardDeadlineAt)
    if (target <= this.currentDeadlineAt) return undefined
    this.currentDeadlineAt = target
    const remaining = target - now
    return remaining > 0 ? remaining : undefined
  }

  onStep(now = Date.now()): AnalysisNudge | undefined {
    if (this.assessment || this.submitted) return undefined
    this.steps += 1
    const elapsed = now - this.startedAt
    if (!this.urgentSent && (this.steps >= ANALYSIS_URGENT_NUDGE_STEPS || elapsed >= ANALYSIS_URGENT_NUDGE_MS)) {
      this.urgentSent = true
      this.softSent = true
      return {
        level: 'urgent',
        summary: '分析即将超时，请立即保存草稿并提交',
        message: '本轮分析即将达到时间上限。请停止读取新文件或运行探索脚本，立即把已确认的内容调用 opc_delivery_draft 落盘，随后调用 opc_delivery_submit_draft（或 opc_delivery_submit）完成提交；确有阻塞项直接写入 unresolved。',
      }
    }
    if (!this.softSent && !this.draftSaved && (this.steps >= ANALYSIS_SOFT_NUDGE_STEPS || elapsed >= ANALYSIS_SOFT_NUDGE_MS)) {
      this.softSent = true
      return {
        level: 'soft',
        summary: '请尽快收敛并分段保存提案草稿',
        message: '当前分析已耗时较多但尚未保存提案草稿。请停止重复浏览源码或使用通用代码执行脚本反复扫描，避免过度纠结细节；按已确认事实尽快用 opc_delivery_propose_file 和 opc_delivery_draft 分段保存方案（小型提案可直接调用 opc_delivery_submit）。',
      }
    }
    return undefined
  }

  onUnexpectedToolCall(toolName: string): AnalysisNudge | undefined {
    if (this.assessment || this.submitted || !toolName || toolName === 'run_code' || toolName.startsWith('opc_delivery_')) return undefined
    this.unexpectedToolCalls += 1
    if (this.unexpectedToolCalls === 1) {
      return {
        level: 'soft',
        summary: '请仅使用交付专用工具，不要运行脚本扫盘',
        message: `禁止调用 ${toolName} 等通用脚本工具遍历源码或隐藏目录（无关目录和噪音文件已由平台自动过滤并在打包时排除）。请仅使用 opc_delivery_inspect 读取关键源码，并尽快通过 opc_delivery_propose_file 与 opc_delivery_draft 保存方案。`,
      }
    }
    if (this.unexpectedToolCalls === 3) {
      return {
        level: 'urgent',
        summary: '立即停止脚本工具并提交当前提案',
        message: `你已多次调用非交付工具（${toolName}）。请立刻停止所有脚本执行和重复探查，直接基于当前已掌握的事实调用 opc_delivery_draft 落盘，并调用 opc_delivery_submit_draft（或 opc_delivery_submit）完成提交。`,
      }
    }
    return undefined
  }
}

export function scheduleAnalysisInject(shouldRun: () => boolean, inject: () => void): void {
  queueMicrotask(() => {
    if (!shouldRun()) return
    try {
      inject()
    } catch {
    }
  })
}

export function createDeliveryToolGuard(
  getAllowedTools: () => ReadonlySet<string> | undefined,
): (exec: { name: string }) => string | undefined {
  return exec => {
    const allowed = getAllowedTools()
    if (!allowed || exec.name === 'run_code' || allowed.has(exec.name)) return undefined
    const names = [...allowed].join('、')
    return `当前处于 OPC 应用部署/更新阶段，禁止执行 ${exec.name}。请仅使用本阶段允许的交付工具（${names}）。`
  }
}

export function hasUsableSessionCwd(
  agent: { session?: { header?: { cwd?: string }; meta?: { cwd?: string } } } | undefined,
  dirExists: (path: string) => boolean = existsSync,
): boolean {
  const cwd = agent?.session?.header?.cwd ?? agent?.session?.meta?.cwd
  if (!cwd) return true
  return dirExists(cwd)
}

export function isMissingSessionResumeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /working-directory|directory does not exist|ENOENT|not found|no such|missing/i.test(message)
}

export function resolvePersistentSessionCwd(root?: string): string | undefined {
  if (!root) return undefined
  return dirname(root)
}

export interface ModelSelectionConfig {
  provider: string
  model: string
  reasoningEffort?: string
}

export interface DeliveryModelChoice {
  provider: string
  model: string
}

export interface DeliveryModelCatalogGroup {
  id: string
  models: readonly { id: string; isDefault?: boolean; is_default?: boolean }[]
}

export const NO_AVAILABLE_DELIVERY_MODEL_ERROR =
  '当前没有可用的 AI 分析模型：企业平台未配置默认模型，且 WorkOPC 未设置可用模型。请先在 WorkOPC 设置中配置模型或联系管理员配置企业默认模型后再试。'

export function resolveDefaultDeliveryModel(input: {
  enterpriseDefault?: DeliveryModelChoice
  hostDefault?: DeliveryModelChoice
  availableGroups?: readonly DeliveryModelCatalogGroup[]
  enterpriseProviderId?: string
}): DeliveryModelChoice | undefined {
  if (input.enterpriseDefault?.provider && input.enterpriseDefault.model) {
    return { provider: input.enterpriseDefault.provider, model: input.enterpriseDefault.model }
  }
  const groups = input.availableGroups ?? []
  const enterpriseId = input.enterpriseProviderId ?? 'opc-benlai-ai'
  const enterpriseGroup = groups.find(group => group.id === enterpriseId && group.models.length > 0)
  if (enterpriseGroup) {
    const preferred = enterpriseGroup.models.find(item => item.isDefault === true || item.is_default === true) ?? enterpriseGroup.models[0]
    if (preferred?.id) return { provider: enterpriseGroup.id, model: preferred.id }
  }
  if (input.hostDefault?.provider && input.hostDefault.model) {
    return { provider: input.hostDefault.provider, model: input.hostDefault.model }
  }
  const fallbackGroup = groups.find(group => group.models.length > 0)
  if (!fallbackGroup) return undefined
  const fallbackModel = fallbackGroup.models.find(item => item.isDefault === true || item.is_default === true) ?? fallbackGroup.models[0]
  return fallbackModel?.id ? { provider: fallbackGroup.id, model: fallbackModel.id } : undefined
}

export function needsFallbackRuntimeLogs(failureText?: string): boolean {
  if (!failureText) return true
  const marker = '[Container logs]\n'
  const index = failureText.indexOf(marker)
  if (index < 0) return true
  return failureText.slice(index + marker.length).trim().length === 0
}

const RUNTIME_LOG_ERROR_RE = /(?:^|\s)(?:Caused by:|FATAL|ERROR|Exception\b|Traceback\b|panic:|Could not resolve placeholder|Error creating bean|Application run failed|SyntaxError:|TypeError:|ReferenceError:|ENOENT|ECONNREFUSED|exit code [1-9])/i

function stripDockerControlChars(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 32 || code === 9 || code === 10 || code === 13) {
      out += text[i]
    }
  }
  return out
}

export function extractDiagnosticRuntimeLogs(raw?: string, maxChars = 12_000): string {
  if (!raw) return ''
  const cleaned = stripDockerControlChars(raw).trim()
  if (cleaned.length <= maxChars) return cleaned
  const lines = cleaned.split(/\r?\n/)
  const errorIndex = lines.findIndex(line => RUNTIME_LOG_ERROR_RE.test(line))
  if (errorIndex < 0) {
    return cleaned.slice(-maxChars)
  }
  const headBudget = Math.floor(maxChars * 0.6)
  const tailBudget = Math.max(1_000, maxChars - headBudget - 64)
  const startLine = Math.max(0, errorIndex - 15)
  const endLine = Math.min(lines.length, errorIndex + 60)
  let rootWindow = lines.slice(startLine, endLine).join('\n')
  if (rootWindow.length > headBudget) {
    rootWindow = rootWindow.slice(0, headBudget)
  }
  const tail = cleaned.slice(-tailBudget)
  if (endLine >= lines.length || rootWindow.includes(tail.slice(0, Math.min(120, tail.length)))) {
    return `${rootWindow}\n${tail}`.slice(-maxChars)
  }
  return `${rootWindow}\n...\n${tail}`.slice(0, maxChars)
}

export function compactBuildLogForFailure(log?: string): string {
  if (!log) return ''
  const cleaned = stripDockerControlChars(log).trim()
  const successMarker = 'Build has finished successfully!'
  const markerIndex = cleaned.lastIndexOf(successMarker)
  if (markerIndex < 0) {
    return cleaned.length > 8_000 ? cleaned.slice(-8_000) : cleaned
  }
  return cleaned.slice(markerIndex)
}

const STALE_CONTAINER_LOG_ERROR_RE = /^\[Container logs\]\s+(?:invalid character\b|runtime log request failed\b|unavailable\b).*$/gm

export function mergeFailureContext(input: {
  currentFailure?: string
  errorMessage?: string
  buildLog?: string
  runtimeLogs?: string
}, maxChars = 24_000): string {
  const cleanText = (text?: string): string => {
    if (!text) return ''
    return stripDockerControlChars(text)
      .replace(STALE_CONTAINER_LOG_ERROR_RE, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  const runtimeSection = input.runtimeLogs
    ? `[Container logs]\n${extractDiagnosticRuntimeLogs(input.runtimeLogs, 12_000)}`
    : ''
  const buildSection = compactBuildLogForFailure(cleanText(input.buildLog))
  const currentSection = compactBuildLogForFailure(cleanText(input.currentFailure))
  const parts = [
    currentSection,
    cleanText(input.errorMessage),
    buildSection && buildSection !== currentSection ? buildSection : '',
  ].filter(Boolean)
  if (!runtimeSection) {
    const combined = parts.join('\n')
    return combined.length > maxChars ? combined.slice(-maxChars) : combined
  }
  const reservedForRuntime = Math.min(12_500, runtimeSection.length + 1)
  const prefixBudget = Math.max(0, maxChars - reservedForRuntime)
  let prefix = parts.join('\n')
  if (prefix.length > prefixBudget) {
    prefix = prefix.slice(-prefixBudget)
  }
  return prefix ? `${prefix}\n${runtimeSection}` : runtimeSection.slice(-maxChars)
}

export function resolveFreshAgentOptions(
  primary?: ModelSelectionConfig,
  existingModel?: ModelSelectionConfig,
  fallbackSelection?: ModelSelectionConfig,
): ModelSelectionConfig | undefined {
  const pick = primary ?? existingModel ?? fallbackSelection
  if (!pick?.provider || !pick?.model) return undefined
  return {
    provider: pick.provider,
    model: pick.model,
    ...(pick.reasoningEffort === undefined ? {} : { reasoningEffort: pick.reasoningEffort }),
  }
}
