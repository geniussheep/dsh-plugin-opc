import type { Context } from '@deepseek-ai/cordis'
import {
  attributionHeaders,
  contentHasImage,
  LlmAdapter,
  LlmError,
  offloadedImageText,
  projectImagesForTextModel,
  projectOffloadedImages,
  ReasoningEffortId,
  type AdapterRegistrationHandle,
  type FinishReason,
  type GenerateOptions,
  type ImageBlock,
  type LlmModelInfo,
  type LlmModelReasoningInfo,
  type LlmProviderInfo,
  type LlmResolvedModelInfo,
  type ModelModality,
  type RequestMessage,
  type StreamChunk,
  type ToolCallId,
} from '@deepseek-ai/dsh-llm'
import type { AuthManager, HostClientName } from './auth.ts'
import type { OpcCore } from './core.ts'

export const BENLAI_PROVIDER_ID = 'opc-benlai-ai'
export const DEFAULT_BENLAI_PROVIDER_NAME = '本来 AI'
export const DEFAULT_LITELLM_PUBLIC_URL = 'https://opc-litellm.benlai.com'

const MINIMAX_FLASH_REASONING: LlmModelReasoningInfo = {
  efforts: [
    { id: ReasoningEffortId('low'), name: 'Low' },
    { id: ReasoningEffortId('medium'), name: 'Medium' },
    { id: ReasoningEffortId('high'), name: 'High' },
    { id: ReasoningEffortId('xhigh'), name: 'Extra High' },
    { id: ReasoningEffortId('max'), name: 'Max' },
  ],
}

type ImageAttachmentReader = Pick<Context['attachments'], 'readImage'>

export interface PlatformLlmModelDescriptor {
  id: string
  model_name?: string
  name?: string
  base_url?: string
  api_key?: string
  context_window?: number
  max_tokens?: number
  supports_vision?: boolean
  supports_reasoning?: boolean
  is_default?: boolean
}

export interface BenlaiLlmClient {
  baseUrl(): string
  token(): Promise<string>
  hostClientName?: HostClientName
  userId?(): string | undefined
  defaultLiteLLMUrl?(): string | undefined
  attachments?(): ImageAttachmentReader | undefined
}

type OpenAIImage = { type: 'image_url'; image_url: { url: string } }
type OpenAIContentPart = { type: 'text'; text: string } | OpenAIImage

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content?: string | null | OpenAIContentPart[]
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>
  tool_call_id?: string
}

function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/+$/, '')
}

function extractText(blocks: readonly RequestMessage['content'][number][]): string {
  const parts: string[] = []
  for (const block of blocks) {
    if (block.type === 'text') parts.push(block.text)
  }
  return parts.join('\n')
}

async function serializeMessages(
  options: GenerateOptions,
  supportsVision: boolean,
  attachments: ImageAttachmentReader | undefined,
): Promise<OpenAIMessage[]> {
  const messages = supportsVision
    ? projectOffloadedImages(options.messages, ref => offloadedImageText(ref))
    : projectImagesForTextModel(options.messages)
  const images = new Map<ImageBlock['attachment']['attachmentId'], OpenAIImage>()
  const readImage = async (ref: ImageBlock['attachment']): Promise<OpenAIImage> => {
    const cached = images.get(ref.attachmentId)
    if (cached) return cached
    if (!attachments) throw new LlmError('本来 AI 无法读取图片附件：附件服务不可用', 'UNSUPPORTED_CONTENT')
    const stored = await attachments.readImage(ref, options.signal)
    const part: OpenAIImage = {
      type: 'image_url',
      image_url: { url: `data:${stored.ref.mediaType};base64,${Buffer.from(stored.data).toString('base64')}` },
    }
    images.set(ref.attachmentId, part)
    return part
  }

  const out: OpenAIMessage[] = []
  let toolImages: OpenAIContentPart[] = []
  const flushToolImages = () => {
    if (toolImages.length === 0) return
    out.push({ role: 'user', content: toolImages })
    toolImages = []
  }
  if (typeof options.system === 'string' && options.system.length > 0) {
    out.push({ role: 'system', content: options.system })
  }
  for (const msg of messages) {
    if (msg.role !== 'tool') flushToolImages()
    if (msg.role === 'system' || msg.role === 'developer') {
      const content = extractText(msg.content)
      if (content.length > 0) out.push({ role: 'system', content })
      continue
    }
    if (msg.role === 'user') {
      if (!contentHasImage(msg.content)) {
        out.push({ role: 'user', content: extractText(msg.content) })
        continue
      }
      const content: OpenAIContentPart[] = []
      for (const item of msg.content) {
        if (item.type === 'text' && item.text.length > 0) content.push({ type: 'text', text: item.text })
        if (item.type === 'image') content.push(await readImage(item.attachment))
      }
      out.push({ role: 'user', content })
      continue
    }
    if (msg.role === 'tool') {
      out.push({
        role: 'tool',
        tool_call_id: msg.toolCallId,
        content: extractText(msg.content),
      })
      if (contentHasImage(msg.content)) {
        toolImages.push({ type: 'text', text: `Images from tool result ${msg.toolCallId}:` })
        for (const item of msg.content) {
          if (item.type === 'image') toolImages.push(await readImage(item.attachment))
        }
      }
      continue
    }
    if (msg.role === 'assistant') {
      const text = extractText(msg.content)
      const toolCalls: NonNullable<OpenAIMessage['tool_calls']> = []
      for (const block of msg.content) {
        if (block.type === 'tool-call') {
          toolCalls.push({
            id: block.id,
            type: 'function',
            function: { name: block.name, arguments: block.arguments },
          })
        }
      }
      const entry: OpenAIMessage = {
        role: 'assistant',
        content: text.length > 0 ? text : toolCalls.length > 0 ? null : '',
      }
      if (toolCalls.length > 0) entry.tool_calls = toolCalls
      out.push(entry)
    }
  }
  flushToolImages()
  return out
}

function reasoningInfo(entry: PlatformLlmModelDescriptor | undefined): LlmModelReasoningInfo | undefined {
  return entry?.model_name?.trim().toLowerCase() === 'minimax/minimax-m3.1-flash' && entry.supports_reasoning !== false
    ? MINIMAX_FLASH_REASONING
    : undefined
}

function mapHttpError(status: number, body: string): LlmError {
  const detail = body.trim().slice(0, 300) || `HTTP ${status}`
  if (status === 401 || status === 403) {
    return new LlmError(`本来 AI 鉴权失败：${detail}`, 'AUTH', { status })
  }
  if (status === 429) {
    return new LlmError(`本来 AI 请求频率受限：${detail}`, 'RATE_LIMIT', { status })
  }
  if (status === 400 || status === 422) {
    return new LlmError(`本来 AI 请求参数错误：${detail}`, 'INVALID_REQUEST', { status })
  }
  return new LlmError(`本来 AI 服务异常：${detail}`, `HTTP_${status}`, { status })
}

function resolveDirectEndpoint(rawBaseUrl: string | undefined, fallbackPublicUrl: string): string {
  const base = normalizeBaseUrl(rawBaseUrl?.trim() || '')
  if (base) {
    return base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
  }
  const pub = normalizeBaseUrl(fallbackPublicUrl || DEFAULT_LITELLM_PUBLIC_URL)
  return pub.endsWith('/v1') ? `${pub}/chat/completions` : `${pub}/v1/chat/completions`
}

function matchesLiteLLMGateway(endpoint: string, publicUrl: string): boolean {
  const target = URL.parse(endpoint)
  const gateway = URL.parse(publicUrl)
  if (!target || !gateway || target.origin !== gateway.origin) return false
  const basePath = normalizeBaseUrl(gateway.pathname)
  return target.pathname === basePath || target.pathname.startsWith(`${basePath}/`)
}

export class BenlaiLlmAdapter extends LlmAdapter {
  private providerName = DEFAULT_BENLAI_PROVIDER_NAME
  private defaultPublicUrl = DEFAULT_LITELLM_PUBLIC_URL
  private catalog: PlatformLlmModelDescriptor[] = []
  private wecomId = ''
  private keyExpiresAtMs = 0

  constructor(private readonly client: BenlaiLlmClient) {
    super()
  }

  override providerInfo(provider: string): LlmProviderInfo {
    return { id: provider, name: this.providerName }
  }

  override async listModels(provider: string): Promise<readonly LlmModelInfo[]> {
    return this.catalog.map(entry => ({
      provider,
      id: entry.id,
      name: entry.name || entry.id,
      inputModalities: (entry.supports_vision ? ['text', 'image'] : ['text']) as readonly ModelModality[],
    }))
  }

  override async resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    const entry = this.catalog.find(item => item.id === model)
    const reasoning = reasoningInfo(entry)
    return {
      provider,
      id: model,
      name: entry?.name || model,
      ...(entry?.context_window && entry.context_window > 0 ? { context: { contextWindow: entry.context_window } } : {}),
      inputModalities: (entry?.supports_vision ? ['text', 'image'] : ['text']) as readonly ModelModality[],
      ...(reasoning ? { reasoning } : {}),
    }
  }

  clearModels(): void {
    this.catalog = []
    this.wecomId = ''
    this.keyExpiresAtMs = 0
    this.providerName = DEFAULT_BENLAI_PROVIDER_NAME
    this.defaultPublicUrl = this.client.defaultLiteLLMUrl?.()?.trim() || DEFAULT_LITELLM_PUBLIC_URL
  }

  getDefaultModel(): { provider: string; model: string } | undefined {
    if (this.catalog.length === 0) return undefined
    const preferred = this.catalog.find(item => item.is_default === true) ?? this.catalog[0]
    return preferred?.id ? { provider: BENLAI_PROVIDER_ID, model: preferred.id } : undefined
  }

  async refreshModels(signal?: AbortSignal): Promise<number> {
    const token = await this.client.token()
    const base = normalizeBaseUrl(this.client.baseUrl())
    const response = await fetch(`${base}/integration/v1/llm/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'X-OPC-App': 'workopc',
        'x-from': 'workopc',
        ...attributionHeaders(),
      },
      signal,
    })
    if (!response.ok) {
      throw mapHttpError(response.status, await response.text().catch(() => ''))
    }
    const payload = await response.json() as {
      configured?: boolean
      provider_name?: string
      default_public_url?: string
      wecom_id?: string
      key_expires_at?: string
      models?: PlatformLlmModelDescriptor[]
    }
    this.wecomId = typeof payload.wecom_id === 'string' ? payload.wecom_id.trim() : ''
    this.keyExpiresAtMs = typeof payload.key_expires_at === 'string' && payload.key_expires_at.trim()
      ? (Date.parse(payload.key_expires_at.trim()) || 0)
      : 0
    this.providerName = typeof payload.provider_name === 'string' && payload.provider_name.trim()
      ? payload.provider_name.trim()
      : DEFAULT_BENLAI_PROVIDER_NAME
    this.defaultPublicUrl = typeof payload.default_public_url === 'string' && payload.default_public_url.trim()
      ? normalizeBaseUrl(payload.default_public_url.trim())
      : (this.client.defaultLiteLLMUrl?.()?.trim() || DEFAULT_LITELLM_PUBLIC_URL)
    this.catalog = payload.configured === false || !Array.isArray(payload.models)
      ? []
      : payload.models.filter((item): item is PlatformLlmModelDescriptor => Boolean(item && typeof item.id === 'string' && item.id.trim()))
    return this.catalog.length
  }

  override async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    const isCredentialNearExpiry = this.keyExpiresAtMs > 0 && Date.now() >= this.keyExpiresAtMs - 60_000
    let entry = isCredentialNearExpiry
      ? undefined
      : this.catalog.find(item => item.id === options.model || item.model_name === options.model)
    if (!entry) {
      await this.refreshModels(options.signal)
      entry = this.catalog.find(item => item.id === options.model || item.model_name === options.model)
    }
    if (!entry || !entry.api_key?.trim()) {
      throw new LlmError(`本来 AI 模型未配置或已无权限：${options.model}`, 'AUTH', { status: 403 })
    }
    const effort = options.reasoningEffort
    if (effort !== undefined && !reasoningInfo(entry)?.efforts.some(level => level.id === effort)) {
      throw new LlmError(`本来 AI 模型 ${options.model} 不支持推理档位 ${effort}`, 'UNSUPPORTED_REASONING_EFFORT')
    }
    const messages = await serializeMessages(options, entry.supports_vision === true, this.client.attachments?.())
    const resolvedUserId = this.client.userId?.()?.trim() || this.wecomId
    const buildRequestBody = (target: PlatformLlmModelDescriptor): Record<string, unknown> => {
      const metadata: Record<string, string> = { team_id: 'workopc' }
      const body: Record<string, unknown> = {
        model: target.model_name?.trim() || target.id,
        messages,
        stream: true,
        stream_options: { include_usage: true },
      }
      if (effort !== undefined) body.reasoning_effort = effort
      if (resolvedUserId) {
        body.user = resolvedUserId
        metadata.user_id = resolvedUserId
      }
      body.metadata = metadata
      if (options.tools && options.tools.length > 0) {
        body.tools = options.tools.map(tool => ({
          type: 'function',
          function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          },
        }))
      }
      if (typeof options.temperature === 'number') body.temperature = options.temperature
      if (typeof options.maxTokens === 'number') body.max_tokens = options.maxTokens
      if (options.stop && options.stop.length > 0) body.stop = options.stop
      return body
    }

    const sendDirect = (target: PlatformLlmModelDescriptor) => {
      const endpoint = resolveDirectEndpoint(target.base_url, this.defaultPublicUrl)
      const headers: Record<string, string> = {
        Authorization: `Bearer ${target.api_key?.trim() ?? ''}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        'X-OPC-App': 'workopc',
        'x-from': 'workopc',
        'x-team-id': 'workopc',
        'x-litellm-customer-team-id': 'workopc',
        ...attributionHeaders(),
      }
      if (this.client.hostClientName === 'WorkOPC' && matchesLiteLLMGateway(endpoint, this.defaultPublicUrl)) {
        headers['x-litellm-tags'] = 'workopc'
      }
      if (resolvedUserId) {
        headers['x-user-id'] = resolvedUserId
        headers['x-litellm-customer-member-id'] = resolvedUserId
      }
      return fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildRequestBody(target)),
        signal: options.signal,
      })
    }

    let response = await sendDirect(entry)
    if (response.status === 401 || response.status === 403) {
      await response.text().catch(() => '')
      await this.refreshModels(options.signal)
      const refreshed = this.catalog.find(item => item.id === options.model || item.model_name === options.model)
      if (!refreshed || !refreshed.api_key?.trim()) {
        throw new LlmError(`模型 ${options.model} 访问被拒绝或已对 WorkOPC 停用`, 'AUTH', { status: 403 })
      }
      response = await sendDirect(refreshed)
    }
    if (!response.ok) {
      if (response.status === 403) {
        await response.text().catch(() => '')
        throw new LlmError(`模型 ${options.model} 访问被拒绝（403），请确认应用权限`, 'AUTH', { status: 403 })
      }
      throw mapHttpError(response.status, await response.text().catch(() => ''))
    }
    if (!response.body) {
      throw new LlmError('本来 AI 未返回流式响应体', `HTTP_${response.status}`, { status: response.status })
    }

    let nextBlockIndex = 0
    let reasoningBlock: { index: number; text: string } | undefined
    let textBlock: { index: number; text: string } | undefined
    const toolBlocks = new Map<number, { index: number; id: ToolCallId; name: string; arguments: string }>()
    let finishKind: FinishReason['kind'] = 'stop'

    const closeReasoning = function* (): Generator<StreamChunk> {
      if (!reasoningBlock) return
      yield { type: 'block-end', index: reasoningBlock.index, block: { type: 'reasoning', text: reasoningBlock.text } }
      reasoningBlock = undefined
    }
    const closeText = function* (): Generator<StreamChunk> {
      if (!textBlock) return
      yield { type: 'block-end', index: textBlock.index, block: { type: 'text', text: textBlock.text } }
      textBlock = undefined
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let emittedUsage: {
      inputTokens: number
      outputTokens: number
      totalTokens?: number
      cacheReadTokens?: number
      reasoningTokens?: number
    } | undefined

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let newlineIdx = buffer.indexOf('\n')
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim()
          buffer = buffer.slice(newlineIdx + 1)
          newlineIdx = buffer.indexOf('\n')
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (!data || data === '[DONE]') continue
          let parsed: {
            choices?: Array<{
              delta?: {
                content?: string | null
                reasoning_content?: string | null
                reasoning?: string | null
                tool_calls?: Array<{
                  index?: number
                  id?: string
                  function?: { name?: string; arguments?: string }
                }>
              }
              finish_reason?: string | null
            }>
            usage?: {
              prompt_tokens?: number
              completion_tokens?: number
              total_tokens?: number
              prompt_tokens_details?: { cached_tokens?: number }
              completion_tokens_details?: { reasoning_tokens?: number }
            }
          }
          try {
            parsed = JSON.parse(data)
          } catch {
            continue
          }

          if (parsed.usage) {
            const cached = parsed.usage.prompt_tokens_details?.cached_tokens ?? 0
            const rawInput = parsed.usage.prompt_tokens ?? 0
            emittedUsage = {
              inputTokens: Math.max(0, rawInput - cached),
              outputTokens: parsed.usage.completion_tokens ?? 0,
              ...(typeof parsed.usage.total_tokens === 'number' ? { totalTokens: parsed.usage.total_tokens } : {}),
              ...(cached > 0 ? { cacheReadTokens: cached } : {}),
              ...(typeof parsed.usage.completion_tokens_details?.reasoning_tokens === 'number'
                ? { reasoningTokens: parsed.usage.completion_tokens_details.reasoning_tokens }
                : {}),
            }
          }

          const choice = parsed.choices?.[0]
          if (!choice) continue
          const delta = choice.delta
          if (delta) {
            const reasoningChunk = typeof delta.reasoning_content === 'string'
              ? delta.reasoning_content
              : typeof delta.reasoning === 'string'
              ? delta.reasoning
              : ''
            if (reasoningChunk) {
              yield* closeText()
              if (!reasoningBlock) {
                reasoningBlock = { index: nextBlockIndex++, text: '' }
                yield { type: 'block-start', index: reasoningBlock.index, blockType: 'reasoning' }
              }
              reasoningBlock.text += reasoningChunk
              yield { type: 'reasoning-delta', index: reasoningBlock.index, text: reasoningChunk }
            }

            if (typeof delta.content === 'string' && delta.content.length > 0) {
              yield* closeReasoning()
              if (!textBlock) {
                textBlock = { index: nextBlockIndex++, text: '' }
                yield { type: 'block-start', index: textBlock.index, blockType: 'text' }
              }
              textBlock.text += delta.content
              yield { type: 'text-delta', index: textBlock.index, text: delta.content }
            }

            if (Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) {
              yield* closeReasoning()
              yield* closeText()
              for (const tc of delta.tool_calls) {
                const slot = tc.index ?? 0
                let entry = toolBlocks.get(slot)
                if (!entry) {
                  const id = (tc.id || `call_${slot}`) as ToolCallId
                  entry = {
                    index: nextBlockIndex++,
                    id,
                    name: tc.function?.name ?? '',
                    arguments: '',
                  }
                  toolBlocks.set(slot, entry)
                  yield { type: 'block-start', index: entry.index, blockType: 'tool-call' }
                } else {
                  if (tc.id) entry.id = tc.id as ToolCallId
                  if (tc.function?.name) entry.name += tc.function.name
                }
                const argDelta = tc.function?.arguments ?? ''
                if (argDelta || tc.function?.name) {
                  entry.arguments += argDelta
                  yield {
                    type: 'tool-call-delta',
                    index: entry.index,
                    id: entry.id,
                    ...(tc.function?.name ? { name: entry.name } : {}),
                    argumentsDelta: argDelta,
                  }
                }
              }
            }
          }

          if (choice.finish_reason === 'tool_calls') finishKind = 'tool-calls'
          else if (choice.finish_reason === 'length') finishKind = 'max-tokens'
          else if (choice.finish_reason === 'stop') finishKind = 'stop'
        }
      }
    } finally {
      reader.releaseLock()
    }

    yield* closeReasoning()
    yield* closeText()
    for (const entry of toolBlocks.values()) {
      yield {
        type: 'block-end',
        index: entry.index,
        block: { type: 'tool-call', id: entry.id, name: entry.name, arguments: entry.arguments },
      }
    }
    if (emittedUsage) {
      yield { type: 'usage', usage: emittedUsage }
    }
    if (toolBlocks.size > 0 && finishKind === 'stop') {
      finishKind = 'tool-calls'
    }
    const reason: FinishReason = finishKind === 'tool-calls'
      ? { kind: 'tool-calls' }
      : finishKind === 'max-tokens'
      ? { kind: 'max-tokens' }
      : { kind: 'stop' }
    yield { type: 'finish', reason }
  }
}

export function mountBenlaiLlmProvider(
  ctx: Context,
  auth: AuthManager,
  core: OpcCore,
): {
  dispose: () => void
  getDefaultModel: () => { provider: string; model: string } | undefined
  ensureDefaultModel: () => Promise<{ provider: string; model: string } | undefined>
} {
  const adapter = new BenlaiLlmAdapter({
    baseUrl: () => auth.http.base.origin,
    token: () => auth.token(),
    hostClientName: auth.state.hostClientName,
    userId: () => auth.state.context?.wecomId || auth.state.context?.subject,
    defaultLiteLLMUrl: () => process.env.LITELLM_PUBLIC_URL?.trim() || DEFAULT_LITELLM_PUBLIC_URL,
    attachments: () => ctx.get('attachments'),
  })
  let registration: AdapterRegistrationHandle | undefined
  let active = false
  let disposed = false
  let generation = 0
  let inFlightRefresh: Promise<number> | undefined

  const setActive = (next: boolean): void => {
    if (disposed) return
    if (next) {
      if (!registration) {
        registration = ctx.llm.registerAdapter([BENLAI_PROVIDER_ID], adapter)
      } else if (!active) {
        registration.replace([BENLAI_PROVIDER_ID])
      }
      active = true
      ctx.emit('llm/models-updated', BENLAI_PROVIDER_ID)
    } else {
      if (registration && active) {
        registration.replace([])
      }
      active = false
    }
  }

  const sync = (): void => {
    const rev = ++generation
    if (!auth.state.signedIn) {
      inFlightRefresh = undefined
      adapter.clearModels()
      setActive(false)
      return
    }
    const refresh = adapter.refreshModels()
    inFlightRefresh = refresh
    void refresh.then(count => {
      if (inFlightRefresh === refresh) inFlightRefresh = undefined
      if (disposed || rev !== generation) return
      setActive(count > 0)
    }).catch(() => {
      if (inFlightRefresh === refresh) inFlightRefresh = undefined
      if (disposed || rev !== generation) return
      adapter.clearModels()
      setActive(false)
    })
  }

  const ensureDefaultModel = async (): Promise<{ provider: string; model: string } | undefined> => {
    if (disposed || !auth.state.signedIn) return undefined
    if (active) return adapter.getDefaultModel()
    try {
      const count = await (inFlightRefresh ?? adapter.refreshModels(AbortSignal.timeout(5000)))
      if (!disposed && auth.state.signedIn) setActive(count > 0)
      return active ? adapter.getDefaultModel() : undefined
    } catch {
      return undefined
    }
  }

  auth.on('change', sync)
  core.on('change', sync)
  sync()

  return {
    dispose: () => {
      disposed = true
      inFlightRefresh = undefined
      auth.off('change', sync)
      core.off('change', sync)
      if (registration) {
        registration()
        registration = undefined
      }
      active = false
    },
    getDefaultModel: () => (active ? adapter.getDefaultModel() : undefined),
    ensureDefaultModel,
  }
}
