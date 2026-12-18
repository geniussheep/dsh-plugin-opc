import React, { useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { normalizeMarkdownForDisplay, rewriteKnowledgeImageUrl } from './format-router.ts'

function KnowledgeMarkdownImage({ src, alt, fileProxyBaseUrl }: { src?: string; alt?: string; fileProxyBaseUrl?: string }) {
  const [failed, setFailed] = useState(false)
  const resolved = src ? rewriteKnowledgeImageUrl(src, fileProxyBaseUrl) : ''
  if (!resolved || failed) {
    return (
      <span className="kb-img-fallback">
        🖼 {alt || '图片加载失败'}
      </span>
    )
  }
  return (
    <img
      src={resolved}
      alt={alt || ''}
      loading="lazy"
      className="kb-md-img"
      onError={() => setFailed(true)}
    />
  )
}

export function MarkdownViewer({ content, fileProxyBaseUrl }: { content: string; fileProxyBaseUrl?: string }) {
  const normalized = useMemo(() => normalizeMarkdownForDisplay(content), [content])
  return (
    <div className="kb-markdown-body">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ src, alt }) => (
            <KnowledgeMarkdownImage
              src={typeof src === 'string' ? src : ''}
              alt={typeof alt === 'string' ? alt : ''}
              fileProxyBaseUrl={fileProxyBaseUrl}
            />
          ),
          table: ({ children }) => (
            <div className="kb-table-wrap">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {normalized}
      </Markdown>
    </div>
  )
}
