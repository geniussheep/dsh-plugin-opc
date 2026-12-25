import React, { useEffect, useRef, useState } from 'react'
import { LoadingState } from '../LoadingState.tsx'
import { extractMhtmlHtml, extractXmindOutline, type ViewerKind, type XmindNode } from './format-router.ts'

function XmindTreeNode({ node, path, collapsed, onToggle }: {
  node: XmindNode
  path: string
  collapsed: Set<string>
  onToggle: (path: string) => void
}) {
  const hasChildren = node.children.length > 0
  const isCollapsed = collapsed.has(path)
  return (
    <div className="kb-xmind-branch">
      <div className="kb-xmind-row">
        {hasChildren ? (
          <button type="button" className="btn-sm kb-xmind-toggle" onClick={() => onToggle(path)}>
            {isCollapsed ? '+' : '−'}
          </button>
        ) : (
          <span className="kb-xmind-dot">•</span>
        )}
        <span className="kb-xmind-label">{node.label}</span>
      </div>
      {hasChildren && !isCollapsed && (
        <div className="kb-xmind-children">
          {node.children.map((ch, idx) => (
            <XmindTreeNode
              key={`${path}.${idx}`}
              node={ch}
              path={`${path}.${idx}`}
              collapsed={collapsed}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function StructuredViewer({
  kind,
  previewUrl,
  title,
  onFallback,
}: {
  kind: Extract<ViewerKind, 'text' | 'json' | 'html' | 'mhtml' | 'xmind' | 'epub'>
  previewUrl: string
  title: string
  onFallback: (reason: string) => void
}) {
  const [textContent, setTextContent] = useState('')
  const [xmindRoot, setXmindRoot] = useState<XmindNode | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(true)
  const epubHostRef = useRef<HTMLDivElement | null>(null)
  const epubRenditionRef = useRef<{ prev: () => Promise<void>; next: () => Promise<void>; destroy: () => void } | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch(previewUrl)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return kind === 'xmind' || kind === 'epub' ? r.arrayBuffer() : r.text()
      })
      .then(async data => {
        if (cancelled) return
        if (kind === 'xmind') {
          const outline = extractXmindOutline(data as ArrayBuffer)
          if (!outline) throw new Error('无法解析 XMind 结构')
          setXmindRoot(outline)
          setLoading(false)
          return
        }
        if (kind === 'epub') {
          const epubMod = await import('epubjs')
          const ePub = epubMod.default ?? epubMod
          if (cancelled || !epubHostRef.current) return
          epubHostRef.current.innerHTML = ''
          const book = ePub(data as ArrayBuffer)
          const rendition = book.renderTo(epubHostRef.current, { width: '100%', height: '100%' })
          epubRenditionRef.current = rendition as unknown as typeof epubRenditionRef.current
          void rendition.display().then(() => {
            if (!cancelled) setLoading(false)
          })
          return
        }
        const raw = String(data)
        if (kind === 'json') {
          try {
            setTextContent(JSON.stringify(JSON.parse(raw), null, 2))
          } catch {
            setTextContent(raw)
          }
        } else if (kind === 'mhtml') {
          setTextContent(extractMhtmlHtml(raw))
        } else {
          setTextContent(raw)
        }
        setLoading(false)
      })
      .catch(err => {
        if (!cancelled) onFallback(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
      try {
        epubRenditionRef.current?.destroy()
      } catch {}
      epubRenditionRef.current = null
    }
  }, [kind, previewUrl, onFallback])

  if (kind === 'epub') {
    return (
      <div className="kb-subviewer">
        <div className="kb-subtoolbar">
          <div className="kb-subtoolbar-group">
            <button type="button" className="btn-sm" onClick={() => void epubRenditionRef.current?.prev()}>上一页</button>
            <button type="button" className="btn-sm" onClick={() => void epubRenditionRef.current?.next()}>下一页</button>
          </div>
        </div>
        <div className="kb-epub-stage">
          {loading && <LoadingState variant="overlay" message="正在加载 EPUB…" />}
          <div ref={epubHostRef} className="kb-epub-host" />
        </div>
      </div>
    )
  }

  if (loading) return <LoadingState message="正在加载内容…" />

  if (kind === 'html' || kind === 'mhtml') {
    return (
      <div className="kb-pdf-stage">
        <iframe
          sandbox=""
          srcDoc={textContent}
          title={title}
          className="kb-pdf-frame"
        />
      </div>
    )
  }

  if (kind === 'xmind' && xmindRoot) {
    return (
      <div className="kb-xmind-stage">
        <XmindTreeNode
          node={xmindRoot}
          path="root"
          collapsed={collapsed}
          onToggle={path => setCollapsed(prev => {
            const next = new Set(prev)
            if (next.has(path)) next.delete(path)
            else next.add(path)
            return next
          })}
        />
      </div>
    )
  }

  return (
    <div className="kb-text-stage">
      <pre className="kb-pre-code">{textContent}</pre>
    </div>
  )
}
