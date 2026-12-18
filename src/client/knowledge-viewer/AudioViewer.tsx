import React from 'react'
import { MarkdownViewer } from './MarkdownViewer.tsx'

export function AudioViewer({
  previewUrl,
  title,
  transcript,
  fileProxyBaseUrl,
}: {
  previewUrl: string
  title: string
  transcript: string
  fileProxyBaseUrl?: string
}) {
  return (
    <div className="kb-audio-stage">
      <div className="kb-audio-card">
        <div className="kb-audio-title">{title}</div>
        <audio controls preload="metadata" src={previewUrl} className="kb-audio-player" />
      </div>
      {transcript.trim() && (
        <div className="kb-audio-transcript">
          <div className="kb-section-label">语音转写与解析文本</div>
          <MarkdownViewer content={transcript} fileProxyBaseUrl={fileProxyBaseUrl} />
        </div>
      )}
    </div>
  )
}
