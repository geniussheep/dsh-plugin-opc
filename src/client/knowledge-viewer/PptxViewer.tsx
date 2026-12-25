import React, { useEffect, useRef, useState } from 'react'
import { LoadingState } from '../LoadingState.tsx'

export function PptxViewer({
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
    let previewer: { destroy?: () => void } | undefined
    setLoading(true)
    fetch(previewUrl)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.arrayBuffer()
      })
      .then(async buf => {
        const { init } = await import('pptx-preview')
        if (cancelled || !hostRef.current) return
        const el = hostRef.current
        el.innerHTML = ''
        const width = Math.max(480, el.clientWidth - 32)
        const height = Math.round((width * 9) / 16)
        const instance = init(el, { width, height })
        previewer = instance as unknown as { destroy?: () => void }
        await instance.preview(buf)
        if (!cancelled) setLoading(false)
      })
      .catch(err => {
        if (!cancelled) onFallback(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
      try {
        previewer?.destroy?.()
      } catch {}
    }
  }, [previewUrl, onFallback])

  return (
    <div className="kb-pptx-stage">
      {loading && <LoadingState variant="overlay" message="正在渲染幻灯片…" />}
      <div ref={hostRef} className="kb-pptx-host" />
    </div>
  )
}
