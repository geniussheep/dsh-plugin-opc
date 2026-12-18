import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { AudioViewer } from './AudioViewer.tsx'
import { DocxViewer } from './DocxViewer.tsx'
import { detectViewerKind, extractExt } from './format-router.ts'
import { ImageViewer } from './ImageViewer.tsx'
import { MarkdownViewer } from './MarkdownViewer.tsx'
import { PdfViewer } from './PdfViewer.tsx'
import { PptxViewer } from './PptxViewer.tsx'
import { SpreadsheetViewer } from './SpreadsheetViewer.tsx'
import { StructuredViewer } from './StructuredViewer.tsx'

export interface ActiveKnowledgeDoc {
  knowledgeId: string
  knowledgeBaseId?: string
  tenantId: string
  title: string
  filename: string
  ext: string
  content: string
  previewUrl?: string
  fileProxyBaseUrl?: string
  spaceLabel?: string
  loading?: boolean
  loadError?: string
}

export function KnowledgeDocumentViewer({
  doc,
  onClose,
  onOpenNative,
  onRetry,
}: {
  doc: ActiveKnowledgeDoc
  onClose: () => void
  onOpenNative?: () => Promise<void> | void
  onRetry?: () => void
}) {
  const ext = useMemo(() => extractExt(doc.filename, doc.ext), [doc.filename, doc.ext])
  const kind = useMemo(() => detectViewerKind(doc.filename, doc.ext), [doc.filename, doc.ext])
  const canPreviewOriginal = !doc.loading && !doc.loadError && Boolean(doc.previewUrl) && kind !== 'fallback' && kind !== 'markdown'
  const [mode, setMode] = useState<'preview' | 'parsed'>(canPreviewOriginal ? 'preview' : 'parsed')
  const [fallbackReason, setFallbackReason] = useState('')
  const [nativeError, setNativeError] = useState('')
  const [copied, setCopied] = useState(false)
  const [openingNative, setOpeningNative] = useState(false)

  useEffect(() => {
    setMode(canPreviewOriginal ? 'preview' : 'parsed')
    setFallbackReason('')
    setNativeError('')
    setCopied(false)
  }, [doc.knowledgeId, canPreviewOriginal])

  const handleFallback = useCallback((reason: string) => {
    setFallbackReason(reason)
    setMode('parsed')
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(doc.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  const handleOpenNative = async () => {
    if (!onOpenNative || openingNative) return
    setOpeningNative(true)
    setNativeError('')
    try {
      await onOpenNative()
    } catch (err) {
      setNativeError(err instanceof Error ? err.message : String(err))
    } finally {
      setOpeningNative(false)
    }
  }

  const showPreview = mode === 'preview' && canPreviewOriginal && Boolean(doc.previewUrl)

  return (
    <div className="kb-reader-root">
      <div className="kb-reader-toolbar">
        <div className="kb-reader-header-row">
          <button type="button" className="btn-sm" onClick={onClose}>← 返回</button>
          {ext && <span className="kb-reader-ext">{ext.toUpperCase()}</span>}
          <span className="kb-reader-title" title={doc.title || doc.filename}>{doc.title || doc.filename}</span>
          {doc.spaceLabel && <span className="badge kb-reader-space" title={doc.spaceLabel}>{doc.spaceLabel}</span>}
        </div>
        <div className="kb-reader-action-row">
          <div className="kb-reader-actions-left">
            {canPreviewOriginal && (
              <div className="kb-mode-switch">
                <button
                  type="button"
                  className={`kb-mode-btn ${mode === 'preview' ? 'kb-mode-btn-active' : ''}`}
                  onClick={() => { setFallbackReason(''); setMode('preview') }}
                >
                  原文件预览
                </button>
                <button
                  type="button"
                  className={`kb-mode-btn ${mode === 'parsed' ? 'kb-mode-btn-active' : ''}`}
                  onClick={() => setMode('parsed')}
                >
                  解析正文
                </button>
              </div>
            )}
          </div>
          <div className="kb-reader-actions-right">
            <button type="button" className="btn-sm" disabled={Boolean(doc.loading || doc.loadError)} onClick={() => void handleCopy()}>
              {copied ? '已复制' : '复制'}
            </button>
            {onOpenNative && (
              <button type="button" className="btn-sm" disabled={Boolean(doc.loading || doc.loadError || openingNative)} onClick={() => void handleOpenNative()}>
                {openingNative ? '打开中…' : '本机打开'}
              </button>
            )}
          </div>
        </div>
      </div>

      {nativeError && (
        <div className="kb-fallback-banner">
          本机打开失败：{nativeError}
        </div>
      )}

      {fallbackReason && (
        <div className="kb-fallback-banner">
          原文件预览已降级为解析正文（{fallbackReason}），可点击右上角「本机打开」查看原稿。
        </div>
      )}

      <div className="kb-reader-viewport">
        {doc.loading ? (
          <div className="kb-loading-center">
            <div className="kb-spinner" aria-hidden="true" />
            <div className="kb-loading-text">正在加载文档…</div>
          </div>
        ) : doc.loadError ? (
          <div className="kb-loading-center">
            <div className="kb-error-text">{doc.loadError}</div>
            {onRetry && (
              <button type="button" className="btn-sm kb-btn-active" onClick={onRetry}>
                重试
              </button>
            )}
          </div>
        ) : !showPreview ? (
          <div className="kb-reader-scroll">
            <MarkdownViewer content={doc.content} fileProxyBaseUrl={doc.fileProxyBaseUrl} />
          </div>
        ) : kind === 'image' || kind === 'tiff' ? (
          <ImageViewer
            previewUrl={doc.previewUrl!}
            title={doc.title || doc.filename}
            isTiff={kind === 'tiff'}
            onFallback={handleFallback}
          />
        ) : kind === 'pdf' ? (
          <PdfViewer previewUrl={doc.previewUrl!} title={doc.title || doc.filename} />
        ) : kind === 'audio' ? (
          <AudioViewer
            previewUrl={doc.previewUrl!}
            title={doc.title || doc.filename}
            transcript={doc.content}
            fileProxyBaseUrl={doc.fileProxyBaseUrl}
          />
        ) : kind === 'spreadsheet' ? (
          <SpreadsheetViewer previewUrl={doc.previewUrl!} onFallback={handleFallback} />
        ) : kind === 'docx' ? (
          <DocxViewer previewUrl={doc.previewUrl!} onFallback={handleFallback} />
        ) : kind === 'pptx' ? (
          <PptxViewer previewUrl={doc.previewUrl!} onFallback={handleFallback} />
        ) : (kind === 'text' || kind === 'json' || kind === 'html' || kind === 'mhtml' || kind === 'xmind' || kind === 'epub') ? (
          <StructuredViewer
            kind={kind}
            previewUrl={doc.previewUrl!}
            title={doc.title || doc.filename}
            onFallback={handleFallback}
          />
        ) : (
          <div className="kb-reader-scroll">
            <MarkdownViewer content={doc.content} fileProxyBaseUrl={doc.fileProxyBaseUrl} />
          </div>
        )}
      </div>
    </div>
  )
}
