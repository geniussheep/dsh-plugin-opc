import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type')
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type, Content-Disposition')
}

export class KnowledgePreviewServer {
  private server?: Server
  private port = 0
  private readonly secret = randomBytes(24).toString('hex')
  private startPromise?: Promise<void>

  constructor(
    private readonly getBaseUrl: () => string,
    private readonly getToken: () => Promise<string>,
  ) {}

  async ensureStarted(): Promise<number> {
    if (this.server && this.port > 0) return this.port
    if (!this.startPromise) {
      this.startPromise = new Promise<void>((resolve, reject) => {
        const srv = createServer((req, res) => {
          void this.handle(req, res)
        })
        srv.on('error', reject)
        srv.listen(0, '127.0.0.1', () => {
          const addr = srv.address()
          if (addr && typeof addr === 'object') {
            this.server = srv
            this.port = addr.port
            resolve()
          } else {
            reject(new Error('Failed to bind preview server'))
          }
        })
      }).catch(err => {
        this.startPromise = undefined
        throw err
      })
    }
    await this.startPromise
    return this.port
  }

  previewUrl(knowledgeId: string, tenantId: string): string {
    const q = new URLSearchParams({ token: this.secret, id: knowledgeId })
    if (tenantId) q.set('tenant', tenantId)
    return `http://127.0.0.1:${this.port}/preview?${q.toString()}`
  }

  fileProxyBaseUrl(knowledgeBaseId: string, tenantId: string): string {
    const q = new URLSearchParams({ token: this.secret, kb_id: knowledgeBaseId })
    if (tenantId) q.set('tenant', tenantId)
    return `http://127.0.0.1:${this.port}/kb-file?${q.toString()}`
  }

  private verifyToken(candidate: string | null): boolean {
    if (!candidate || candidate.length !== this.secret.length) return false
    return timingSafeEqual(Buffer.from(candidate), Buffer.from(this.secret))
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    setCorsHeaders(res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405)
      res.end()
      return
    }
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (!this.verifyToken(reqUrl.searchParams.get('token'))) {
      res.writeHead(401)
      res.end('Unauthorized')
      return
    }
    try {
      const base = this.getBaseUrl().replace(/\/+$/, '')
      const bearer = await this.getToken()
      const headers: Record<string, string> = { Authorization: `Bearer ${bearer}` }
      if (reqUrl.pathname === '/preview') {
        const id = reqUrl.searchParams.get('id')?.trim() ?? ''
        const tenant = reqUrl.searchParams.get('tenant')?.trim() ?? ''
        if (!id) {
          res.writeHead(400)
          res.end('Missing id')
          return
        }
        const range = typeof req.headers.range === 'string' ? req.headers.range : ''
        if (range) headers.Range = range
        const upstreamUrl = `${base}/integration/v1/knowledge/${encodeURIComponent(id)}/preview${tenant ? `?tenant=${encodeURIComponent(tenant)}` : ''}`
        await this.pipeUpstream(upstreamUrl, headers, res, req.method === 'HEAD')
        return
      }
      if (reqUrl.pathname === '/kb-file') {
        const kbId = reqUrl.searchParams.get('kb_id')?.trim() ?? ''
        const tenant = reqUrl.searchParams.get('tenant')?.trim() ?? ''
        const filePath = reqUrl.searchParams.get('file_path')?.trim() ?? ''
        if (!kbId || !filePath || filePath.includes('..')) {
          res.writeHead(400)
          res.end('Invalid file request')
          return
        }
        const q = new URLSearchParams({ file_path: filePath })
        if (tenant) q.set('tenant', tenant)
        const upstreamUrl = `${base}/integration/v1/knowledge-bases/${encodeURIComponent(kbId)}/files?${q.toString()}`
        await this.pipeUpstream(upstreamUrl, headers, res, req.method === 'HEAD')
        return
      }
      res.writeHead(404)
      res.end('Not found')
    } catch {
      if (!res.headersSent) res.writeHead(502)
      res.end('Upstream proxy error')
    }
  }

  private async pipeUpstream(url: string, headers: Record<string, string>, res: ServerResponse, headOnly: boolean): Promise<void> {
    const upstream = await fetch(url, { headers })
    const outHeaders: Record<string, string> = {}
    for (const key of ['content-type', 'content-disposition', 'content-length', 'accept-ranges', 'content-range', 'cache-control']) {
      const val = upstream.headers.get(key)
      if (val) outHeaders[key] = val
    }
    res.writeHead(upstream.status, outHeaders)
    if (headOnly || !upstream.body) {
      res.end()
      return
    }
    await pipeline(Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]), res)
  }

  async dispose(): Promise<void> {
    const srv = this.server
    this.server = undefined
    this.port = 0
    this.startPromise = undefined
    if (!srv) return
    await new Promise<void>(resolve => srv.close(() => resolve()))
  }
}
