import React, { useEffect, useState } from 'react'
import { LoadingState } from '../LoadingState.tsx'

export function ImageViewer({
  previewUrl,
  title,
  isTiff,
  onFallback,
}: {
  previewUrl: string
  title: string
  isTiff?: boolean
  onFallback: (reason: string) => void
}) {
  const [zoom, setZoom] = useState(100)
  const [rotate, setRotate] = useState(0)
  const [tiffSrc, setTiffSrc] = useState('')
  const [loading, setLoading] = useState(Boolean(isTiff))

  useEffect(() => {
    if (!isTiff) return
    let cancelled = false
    setLoading(true)
    fetch(previewUrl)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.arrayBuffer()
      })
      .then(async buf => {
        const utifMod = await import('utif')
        const UTIF = utifMod.default ?? utifMod
        if (cancelled) return
        const ifds = UTIF.decode(buf)
        if (!ifds.length) throw new Error('Invalid TIFF')
        UTIF.decodeImage(buf, ifds[0])
        const rgba = UTIF.toRGBA8(ifds[0])
        const canvas = document.createElement('canvas')
        canvas.width = ifds[0].width
        canvas.height = ifds[0].height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas unavailable')
        const imgData = ctx.createImageData(canvas.width, canvas.height)
        imgData.data.set(rgba)
        ctx.putImageData(imgData, 0, 0)
        setTiffSrc(canvas.toDataURL('image/png'))
        setLoading(false)
      })
      .catch(err => {
        if (!cancelled) onFallback(err instanceof Error ? err.message : String(err))
      })
    return () => { cancelled = true }
  }, [previewUrl, isTiff, onFallback])

  const src = isTiff ? tiffSrc : previewUrl

  return (
    <div className="kb-subviewer">
      <div className="kb-subtoolbar">
        <div className="kb-subtoolbar-group">
          <button type="button" className="btn-sm" onClick={() => setZoom(z => Math.max(50, z - 25))}>−</button>
          <span className="kb-mono-readout">{zoom}%</span>
          <button type="button" className="btn-sm" onClick={() => setZoom(z => Math.min(300, z + 25))}>+</button>
          <button type="button" className="btn-sm" onClick={() => { setZoom(100); setRotate(0) }}>适应宽度</button>
          <button type="button" className="btn-sm" onClick={() => setRotate(r => (r + 90) % 360)}>旋转 90°</button>
        </div>
      </div>
      <div className="kb-canvas-stage">
        {loading && <LoadingState variant="overlay" message="正在解码图片…" />}
        {!loading && src && (
          <img
            src={src}
            alt={title}
            style={{
              maxWidth: zoom === 100 ? '100%' : 'none',
              transform: `scale(${zoom / 100}) rotate(${rotate}deg)`,
              transformOrigin: 'center center',
              transition: 'transform 140ms ease',
            }}
            className="kb-stage-img"
            onError={() => onFallback('图片加载失败')}
          />
        )}
      </div>
    </div>
  )
}
