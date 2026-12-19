import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { zipSync, strToU8 } from 'fflate'
import { KnowledgePreviewServer } from '../src/host/knowledge-preview-server.ts'
import {
  dedupeKnowledgeHits,
  detectViewerKind,
  extractMhtmlHtml,
  extractXmindOutline,
  formatKnowledgeSnippet,
  normalizeMarkdownForDisplay,
  rewriteKnowledgeImageUrl,
} from '../src/client/knowledge-viewer/format-router.ts'

test('detectViewerKind routes all supported knowledge formats and falls back on legacy ones', () => {
  const cases: Array<[string, string]> = [
    ['poster.png', 'image'],
    ['photo.JPG', 'image'],
    ['icon.webp', 'image'],
    ['scan.tiff', 'tiff'],
    ['scan.TIF', 'tiff'],
    ['manual.pdf', 'pdf'],
    ['meeting.mp3', 'audio'],
    ['voice.m4a', 'audio'],
    ['stores.xlsx', 'spreadsheet'],
    ['stores.csv', 'spreadsheet'],
    ['stores.ods', 'spreadsheet'],
    ['notice.docx', 'docx'],
    ['macro.docm', 'docx'],
    ['deck.pptx', 'pptx'],
    ['deck.pptm', 'pptx'],
    ['readme.md', 'markdown'],
    ['notes.txt', 'text'],
    ['schema.json', 'json'],
    ['page.html', 'html'],
    ['archive.mhtml', 'mhtml'],
    ['map.xmind', 'xmind'],
    ['book.epub', 'epub'],
    ['legacy.doc', 'fallback'],
    ['legacy.ppt', 'fallback'],
    ['legacy.rtf', 'fallback'],
    ['legacy.odt', 'fallback'],
    ['legacy.odp', 'fallback'],
  ]
  for (const [filename, expected] of cases) {
    assert.equal(detectViewerKind(filename), expected, `expected ${filename} -> ${expected}`)
  }
})

test('normalizeMarkdownForDisplay fixes Chinese punctuation adjacent to bold markers', () => {
  const input = '**配置要求：**充值/授信商城皆可使用。\n\n**特殊备注：**以 B 端页面为准'
  const out = normalizeMarkdownForDisplay(input)
  assert.ok(!out.includes('：**'), `unexpected :** in ${out}`)
  assert.match(out, /\*\*配置要求\*\*：充值/)
})

test('rewriteKnowledgeImageUrl proxies internal knowledge image URLs and preserves external/data URLs', () => {
  const base = 'http://127.0.0.1:43210/kb-file?token=tok&kb_id=kb-1&tenant=1001'
  assert.equal(
    rewriteKnowledgeImageUrl('/api/v1/files/local%3A%2F%2F1001%2Fa.png', base),
    `${base}&file_path=${encodeURIComponent('local://1001/a.png')}`,
  )
  assert.equal(
    rewriteKnowledgeImageUrl('/knowledge-bases/kb-1/files?file_path=local%3A%2F%2F1001%2Fb.png', base),
    `${base}&file_path=${encodeURIComponent('local://1001/b.png')}`,
  )
  assert.equal(
    rewriteKnowledgeImageUrl('local://1001/c.png', base),
    `${base}&file_path=${encodeURIComponent('local://1001/c.png')}`,
  )
  assert.equal(rewriteKnowledgeImageUrl('https://cdn.example.com/a.png', base), 'https://cdn.example.com/a.png')
  assert.equal(rewriteKnowledgeImageUrl('data:image/png;base64,AAA', base), 'data:image/png;base64,AAA')
})

test('extractXmindOutline parses zipped content.json tree', () => {
  const zipped = zipSync({
    'content.json': strToU8(JSON.stringify([{
      rootTopic: {
        title: '来福商城',
        children: {
          attached: [
            { title: '淘宝闪购', children: { attached: [{ title: '6% 服务费' }] } },
            { title: '权限流程' },
          ],
        },
      },
    }])),
  })
  const outline = extractXmindOutline(zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength))
  assert.equal(outline?.label, '来福商城')
  assert.equal(outline?.children.length, 2)
  assert.equal(outline?.children[0]?.children[0]?.label, '6% 服务费')
})

test('extractMhtmlHtml extracts text/html part from mhtml archive', () => {
  const mhtml = [
    'MIME-Version: 1.0',
    'Content-Type: multipart/related; boundary="----=_NextPart_1"',
    '',
    '------=_NextPart_1',
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    '<html><body><h1>Hello=20World</h1></body></html>',
    '------=_NextPart_1--',
  ].join('\r\n')
  const html = extractMhtmlHtml(mhtml)
  assert.match(html, /<h1>Hello World<\/h1>/)
})

test('KnowledgePreviewServer proxies /preview with Range and /kb-file with auth and traversal guard', async () => {
  const upstream = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    assert.equal(req.headers.authorization, 'Bearer test-platform-token')
    if (url.pathname === '/integration/v1/knowledge/kn-1/preview') {
      const range = req.headers.range
      res.writeHead(range ? 206 : 200, {
        'Content-Type': 'audio/mpeg',
        'Accept-Ranges': 'bytes',
        ...(range ? { 'Content-Range': 'bytes 0-3/8' } : {}),
      })
      res.end(range ? 'ABCD' : 'ABCDEFGH')
      return
    }
    if (url.pathname === '/integration/v1/knowledge-bases/kb-1/files') {
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.end('PNG')
      return
    }
    res.writeHead(404)
    res.end()
  })
  await new Promise<void>(resolve => upstream.listen(0, '127.0.0.1', () => resolve()))
  const addr = upstream.address() as { port: number }
  const previewServer = new KnowledgePreviewServer(
    () => `http://127.0.0.1:${addr.port}`,
    async () => 'test-platform-token',
  )
  try {
    await previewServer.ensureStarted()
    const previewUrl = previewServer.previewUrl('kn-1', '1001')
    const badRes = await fetch(previewUrl.replace(/token=[^&]+/, 'token=wrong'))
    assert.equal(badRes.status, 401)

    const rangeRes = await fetch(previewUrl, { headers: { Range: 'bytes=0-3' } })
    assert.equal(rangeRes.status, 206)
    assert.equal(await rangeRes.text(), 'ABCD')

    const proxyBase = previewServer.fileProxyBaseUrl('kb-1', '1001')
    const fileRes = await fetch(`${proxyBase}&file_path=${encodeURIComponent('local://1001/a.png')}`)
    assert.equal(fileRes.status, 200)
    assert.equal(await fileRes.text(), 'PNG')

    const badPathRes = await fetch(`${proxyBase}&file_path=${encodeURIComponent('../secret.png')}`)
    assert.equal(badPathRes.status, 400)
  } finally {
    await previewServer.dispose()
    await new Promise<void>(resolve => upstream.close(() => resolve()))
  }
})

test('dedupeKnowledgeHits keeps highest-score hit per document while preserving order and distinct tenants', () => {
  const hits = [
    { knowledge_id: 'doc-1', tenant_id: '1001', score: 0.88, snippet: 'low' },
    { knowledge_id: 'doc-2', tenant_id: '1001', score: 0.95, snippet: 'second' },
    { knowledge_id: 'doc-1', tenant_id: '1001', score: 0.99, snippet: 'high' },
    { knowledge_id: 'doc-1', tenant_id: '2002', score: 0.91, snippet: 'other-tenant' },
    { tenant_id: '1001', score: 0.5, snippet: 'missing-id-1' },
    { tenant_id: '1001', score: 0.6, snippet: 'missing-id-2' },
  ]
  const deduped = dedupeKnowledgeHits(hits)
  assert.equal(deduped.length, 5)
  assert.equal(deduped[0].snippet, 'high')
  assert.equal(deduped[0].score, 0.99)
  assert.equal(deduped[1].knowledge_id, 'doc-2')
  assert.equal(deduped[2].tenant_id, '2002')
  assert.equal(deduped[3].snippet, 'missing-id-1')
  assert.equal(deduped[4].snippet, 'missing-id-2')
})

test('formatKnowledgeSnippet strips markdown table pipes, divider rows, and formatting noise', () => {
  const raw = '| 客户合作与回款全周期 SOP 1.0 版 | | | |\n| --- | --- | --- | --- |\n| **预开发票策略** | 按照财务《开票指引》申请 |\n## 标题\n![图](a.png) [详情](https://x.test)'
  const out = formatKnowledgeSnippet(raw)
  assert.ok(!out.includes('|'))
  assert.ok(!out.includes('---'))
  assert.ok(!out.includes('**'))
  assert.ok(!out.includes('##'))
  assert.ok(!out.includes('\n'))
  assert.ok(out.includes('客户合作与回款全周期 SOP 1.0 版 预开发票策略 按照财务《开票指引》申请'))
  assert.ok(out.includes('标题 图 详情'))
  assert.equal(formatKnowledgeSnippet(''), '')
})

test('client-bundled viewer libraries stay in devDependencies to avoid pnpm build-script blocks', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const bundledViewerDeps = ['docx-preview', 'epubjs', 'pptx-preview', 'remark-gfm', 'utif', 'xlsx']
  for (const name of bundledViewerDeps) {
    assert.equal(pkg.dependencies?.[name], undefined, `${name} must not be in runtime dependencies`)
    assert.equal(typeof pkg.devDependencies?.[name], 'string', `${name} must be in devDependencies`)
  }
})
