import { unzipSync, strFromU8 } from 'fflate'

export type ViewerKind =
  | 'image'
  | 'tiff'
  | 'pdf'
  | 'audio'
  | 'spreadsheet'
  | 'docx'
  | 'pptx'
  | 'markdown'
  | 'text'
  | 'json'
  | 'html'
  | 'mhtml'
  | 'xmind'
  | 'epub'
  | 'fallback'

export interface XmindNode {
  label: string
  children: XmindNode[]
}

export function extractExt(filename?: string, explicitExt?: string): string {
  const cleanExplicit = (explicitExt ?? '').trim().replace(/^\./, '').toLowerCase()
  if (cleanExplicit) return cleanExplicit
  const cleanName = (filename ?? '').trim().split(/[?#]/, 1)[0]
  const idx = cleanName.lastIndexOf('.')
  if (idx <= 0 || idx === cleanName.length - 1) return ''
  return cleanName.slice(idx + 1).toLowerCase()
}

export function detectViewerKind(filename?: string, explicitExt?: string): ViewerKind {
  const ext = extractExt(filename, explicitExt)
  switch (ext) {
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'webp':
    case 'bmp':
      return 'image'
    case 'tiff':
    case 'tif':
      return 'tiff'
    case 'pdf':
      return 'pdf'
    case 'mp3':
    case 'wav':
    case 'm4a':
    case 'flac':
    case 'ogg':
      return 'audio'
    case 'xlsx':
    case 'xlsm':
    case 'xls':
    case 'ods':
    case 'csv':
      return 'spreadsheet'
    case 'docx':
    case 'docm':
      return 'docx'
    case 'pptx':
    case 'pptm':
      return 'pptx'
    case 'md':
    case 'markdown':
      return 'markdown'
    case 'txt':
      return 'text'
    case 'json':
      return 'json'
    case 'html':
    case 'htm':
      return 'html'
    case 'mhtml':
      return 'mhtml'
    case 'xmind':
      return 'xmind'
    case 'epub':
      return 'epub'
    default:
      return 'fallback'
  }
}

export function normalizeMarkdownForDisplay(input: string): string {
  if (!input) return ''
  return input
    .replace(/\*\*([^\n*]+?)([：:，,。.;；！!？?、）】」》])\*\*(?=\S)/gu, '**$1**$2')
    .replace(/(?<=\S)\*\*([（(【「《][^\n*]+?)\*\*/gu, ' **$1**')
}

export function rewriteKnowledgeImageUrl(src: string, fileProxyBaseUrl?: string): string {
  const raw = src.trim()
  if (!raw || !fileProxyBaseUrl) return raw
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  if (/^(local|minio|cos|s3|oss):\/\//i.test(raw)) {
    return `${fileProxyBaseUrl}&file_path=${encodeURIComponent(raw)}`
  }
  const filesQueryMatch = /[?&]file_path=([^&]+)/i.exec(raw)
  if (filesQueryMatch) {
    return `${fileProxyBaseUrl}&file_path=${encodeURIComponent(decodeURIComponent(filesQueryMatch[1]))}`
  }
  const apiFilesMatch = /^\/api\/v1\/files\/(.+)$/i.exec(raw)
  if (apiFilesMatch) {
    return `${fileProxyBaseUrl}&file_path=${encodeURIComponent(decodeURIComponent(apiFilesMatch[1]))}`
  }
  return `${fileProxyBaseUrl}&file_path=${encodeURIComponent(raw)}`
}

interface RawXmindTopic {
  title?: unknown
  children?: {
    attached?: RawXmindTopic[]
    detached?: RawXmindTopic[]
  }
}

function mapXmindTopic(topic: RawXmindTopic | undefined): XmindNode {
  const label = typeof topic?.title === 'string' && topic.title.trim() ? topic.title.trim() : '未命名主题'
  const attached = Array.isArray(topic?.children?.attached) ? topic.children.attached : []
  const detached = Array.isArray(topic?.children?.detached) ? topic.children.detached : []
  return {
    label,
    children: [...attached, ...detached].map(mapXmindTopic),
  }
}

export function extractXmindOutline(buffer: ArrayBuffer): XmindNode | null {
  try {
    const entries = unzipSync(new Uint8Array(buffer))
    const rawJson = entries['content.json']
    if (rawJson) {
      const parsed = JSON.parse(strFromU8(rawJson)) as Array<{ rootTopic?: RawXmindTopic }> | { rootTopic?: RawXmindTopic }
      const firstSheet = Array.isArray(parsed) ? parsed[0] : parsed
      if (firstSheet?.rootTopic) return mapXmindTopic(firstSheet.rootTopic)
    }
    return null
  } catch {
    return null
  }
}

function decodeQuotedPrintable(input: string): string {
  const joined = input.replace(/=\r?\n/g, '')
  const bytes: number[] = []
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && i + 2 < joined.length && /^[0-9a-fA-F]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(joined.slice(i + 1, i + 3), 16))
      i += 2
    } else {
      bytes.push(joined.charCodeAt(i))
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes))
}

export function extractMhtmlHtml(raw: string): string {
  const boundaryMatch = /boundary="?([^"\r\n;]+)"?/i.exec(raw)
  if (!boundaryMatch) return raw
  const parts = raw.split(`--${boundaryMatch[1]}`)
  for (const part of parts) {
    if (!/content-type:\s*text\/html/i.test(part)) continue
    const sepIndex = part.search(/\r?\n\r?\n/)
    if (sepIndex === -1) continue
    const headerBlock = part.slice(0, sepIndex)
    const body = part.slice(sepIndex).replace(/^\r?\n\r?\n/, '').replace(/\r?\n--$/, '')
    if (/content-transfer-encoding:\s*quoted-printable/i.test(headerBlock)) {
      return decodeQuotedPrintable(body)
    }
    if (/content-transfer-encoding:\s*base64/i.test(headerBlock)) {
      try {
        return atob(body.replace(/\s+/g, ''))
      } catch {
        return body
      }
    }
    return body
  }
  return raw
}

export function dedupeKnowledgeHits<T extends Record<string, unknown>>(hits: T[]): T[] {
  const out: T[] = []
  const indexByKey = new Map<string, number>()
  for (const hit of hits) {
    const id = String(hit.knowledge_id ?? '').trim()
    if (!id) {
      out.push(hit)
      continue
    }
    const tenant = String(hit.tenant_id ?? hit.source_tenant ?? '').trim()
    const key = `${tenant}:${id}`
    const existingIdx = indexByKey.get(key)
    if (existingIdx === undefined) {
      indexByKey.set(key, out.length)
      out.push(hit)
      continue
    }
    const prevScore = typeof out[existingIdx].score === 'number' ? (out[existingIdx].score as number) : -Infinity
    const nextScore = typeof hit.score === 'number' ? (hit.score as number) : -Infinity
    if (nextScore > prevScore) {
      out[existingIdx] = hit
    }
  }
  return out
}

export function formatKnowledgeSnippet(raw: string): string {
  if (!raw) return ''
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, ' $1 ')
    .replace(/(?:\|\s*:?-{2,}:?\s*)+\|?/g, ' ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\|/g, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
