import React from 'react'

export function PdfViewer({ previewUrl, title }: { previewUrl: string; title: string }) {
  return (
    <div className="kb-pdf-stage">
      <iframe
        src={previewUrl}
        title={title}
        className="kb-pdf-frame"
      />
    </div>
  )
}
