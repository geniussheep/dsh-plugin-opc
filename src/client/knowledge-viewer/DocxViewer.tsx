import React, { useEffect, useRef, useState } from 'react'

export function DocxViewer({
  previewUrl,
  onFallback,
}: {
  previewUrl: string
  onFallback: (reason: string) => void
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch(previewUrl)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.arrayBuffer()
      })
      .then(async buf => {
        const { renderAsync } = await import('docx-preview')
        if (cancelled || !hostRef.current) return
        hostRef.current.innerHTML = ''
        await renderAsync(buf, hostRef.current, undefined, {
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
        })
        if (!cancelled) setLoading(false)
      })
      .catch(err => {
        if (!cancelled) onFallback(err instanceof Error ? err.message : String(err))
      })
    return () => { cancelled = true }
  }, [previewUrl, onFallback])

  return (
    <div className="kb-docx-stage">
      {loading && <div className="kb-loading-hint">正在渲染 Word 文档…</div>}
      <div ref={hostRef} />
    </div>
  )
}
