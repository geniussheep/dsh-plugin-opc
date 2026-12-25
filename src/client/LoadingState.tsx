import React from 'react'

export const loadingStateStyles = `
.opc-loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(2px);
  text-align: center;
}
.opc-loading-center {
  flex: 1;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
}
.opc-loading-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #64748b;
}
.opc-loading-spinner {
  width: 24px;
  height: 24px;
  border: 2.5px solid #e2e8f0;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: opc-loading-spin 0.75s linear infinite;
  flex-shrink: 0;
}
.opc-loading-spinner-sm {
  width: 14px;
  height: 14px;
  border-width: 2px;
}
.opc-loading-text {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
}
.opc-loading-detail {
  font-size: 12px;
  color: #64748b;
}
.opc-loading-inline .opc-loading-text {
  font-size: 12px;
  font-weight: 400;
  color: #64748b;
}
@keyframes opc-loading-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .opc-loading-spinner { animation: none; }
}
`

export type LoadingStateVariant = 'overlay' | 'center' | 'inline'

export function LoadingState({
  message,
  detail,
  variant = 'center',
  className = '',
}: {
  message: string
  detail?: string
  variant?: LoadingStateVariant
  className?: string
}) {
  const isInline = variant === 'inline'
  const rootClass = variant === 'overlay'
    ? 'opc-loading-overlay'
    : isInline
      ? 'opc-loading-inline'
      : 'opc-loading-center'

  return (
    <div
      className={`${rootClass}${className ? ` ${className}` : ''}`}
      role="status"
      aria-live="polite"
    >
      <div
        className={`opc-loading-spinner${isInline ? ' opc-loading-spinner-sm' : ''}`}
        aria-hidden="true"
      />
      <span className="opc-loading-text">{message}</span>
      {!isInline && detail && <span className="opc-loading-detail">{detail}</span>}
    </div>
  )
}
