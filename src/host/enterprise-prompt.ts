import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { OpcCore } from './core.ts'

interface PromptMcpItem { name: string; space: string; description: string }
interface PromptKbItem { name: string; space: string }

function shortText(raw: unknown, max = 40): string {
  if (typeof raw !== 'string') return ''
  const clean = raw.replace(/\s+/gu, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

export class EnterprisePromptCache {
  #epoch = -1
  #mcpItems: PromptMcpItem[] = []
  #mcpTotal = 0
  #kbItems: PromptKbItem[] = []
  #kbTotal = 0
  #loading: Promise<void> | undefined

  constructor(private readonly core: OpcCore) {
    core.auth.on('change', () => {
      if (!core.auth.state.signedIn || !core.auth.contexts.current) {
        this.clear()
        return
      }
      if (this.#epoch !== core.auth.contexts.epoch) {
        this.clear()
        void this.warm()
      }
    })
    if (core.auth.state.signedIn && core.auth.contexts.current) {
      void this.warm()
    }
  }

  private clear(): void {
    this.#epoch = -1
    this.#mcpItems = []
    this.#mcpTotal = 0
    this.#kbItems = []
    this.#kbTotal = 0
  }

  warm(): Promise<void> {
    if (!this.core.auth.state.signedIn || !this.core.auth.contexts.current) return Promise.resolve()
    const targetEpoch = this.core.auth.contexts.epoch
    if (this.#epoch === targetEpoch && this.#loading) return this.#loading
    this.#epoch = targetEpoch
    this.#loading = this.load(targetEpoch).finally(() => {
      if (this.#epoch === targetEpoch) this.#loading = undefined
    })
    return this.#loading
  }

  async refreshNow(): Promise<void> {
    this.#epoch = -1
    await this.warm()
  }

  private async load(targetEpoch: number): Promise<void> {
    const captured = this.core.auth.contexts.current
    if (!captured) return
    const spaceNames = new Map((captured.spacesDetail ?? []).map(item => [item.id, item.name]))
    const [mcpResult, kbResult] = await Promise.allSettled([
      this.core.listMcpServices(),
      this.core.catalog('knowledge-bases'),
    ])
    if (this.core.auth.contexts.epoch !== targetEpoch || !this.core.auth.state.signedIn) return

    if (mcpResult.status === 'fulfilled') {
      const rows = (mcpResult.value.data as { services?: Record<string, unknown>[] } | undefined)?.services ?? []
      this.#mcpTotal = rows.length
      this.#mcpItems = rows.slice(0, 20).map(svc => {
        const tid = typeof svc.tenant_id === 'string' ? svc.tenant_id : ''
        const space = (typeof svc.tenant_name === 'string' && svc.tenant_name.trim()) || spaceNames.get(tid) || tid
        const name = (typeof svc.name === 'string' && svc.name.trim()) || String(svc.service_id ?? '')
        const summary = typeof svc.description === 'string' && svc.description.trim() ? svc.description : svc.usage_instructions
        return { name, space, description: shortText(summary, 80) }
      })
    }

    if (kbResult.status === 'fulfilled') {
      const items = kbResult.value
      this.#kbTotal = items.length
      this.#kbItems = items.slice(0, 20).map(item => ({
        name: item.name,
        space: item.tenant_name || spaceNames.get(item.tenant_id) || item.tenant_id,
      }))
    }
  }

  render(): string {
    const current = this.core.auth.contexts.current
    if (!this.core.auth.state.signedIn || !current) return ''
    if (this.#epoch !== this.core.auth.contexts.epoch && !this.#loading) {
      void this.warm()
    }
    const userLabel = current.displayName || current.email || current.wecomId || current.subject
    const lines = [
      `当前已登录 OPC 企业平台（用户：${userLabel}）。`,
      '当用户的问题涉及公司内部制度、文档、需求、项目、审批或业务数据时，即使用户没有使用 @ 引用，也请主动优先调用 opc_knowledge_* 或 opc_mcp_* 工具查证，不要直接回答“无法访问企业系统”。',
      '知识库检索无结果时最多更换 1～2 组关键词，严禁在代码中 sleep 等待或定时循环重试。',
      '引用企业知识库文档作为参考时，若工具返回包含 reference_url，请原样使用该 reference_url 输出可点击的 Markdown 链接 [文档标题](reference_url)，不要自行编造链接。',
    ]
    if (this.#mcpTotal > 0) {
      const summary = this.#mcpItems
        .map(item => item.description ? `${item.name}（${item.space}：${item.description}）` : `${item.name}（${item.space}）`)
        .join('；')
      const suffix = this.#mcpTotal > this.#mcpItems.length ? ` 等（共 ${this.#mcpTotal} 个，完整清单可调 opc_mcp_list_services）` : ''
      lines.push(`可用企业 MCP 服务：${summary}${suffix}。`)
    }
    if (this.#kbTotal > 0) {
      const summary = this.#kbItems.map(item => `${item.name}（${item.space}）`).join('；')
      const suffix = this.#kbTotal > this.#kbItems.length ? ` 等（共 ${this.#kbTotal} 个，完整清单可调 opc_knowledge_list_bases）` : ''
      lines.push(`可用企业知识库：${summary}${suffix}。`)
    }
    return lines.join('\n')
  }
}

export function attachEnterprisePrompt(ctx: Context, core: OpcCore): void {
  const cache = new EnterprisePromptCache(core)
  ctx.systemPrompt.context({
    name: 'opc-enterprise-capabilities',
    order: 500,
    interpolate: false,
    text: () => cache.render(),
  })
}
