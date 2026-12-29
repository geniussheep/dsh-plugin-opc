import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AuthState, OpcApi } from './api.ts'
import { getEmbeddedAuthWindow, startEnterpriseLogin } from './auth-window.ts'
import { OpcIcon } from './branding.tsx'
import { useI18n } from './i18n.tsx'

export interface OpcForceLoginGateProps {
  api: Pick<OpcApi, 'state' | 'watchState' | 'startLogin' | 'startLoginEmbedded' | 'cancelLogin' | 'retryRestore' | 'opcConfigUpdate' | 'opcConfigTest'>
  isWorkOpcHost: boolean
}

const forceLoginStyles = `
.opc-force-login-gate {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px 32px;
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #0f172a);
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
}
.opc-force-login-gate::before {
  content: '';
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at top, rgba(15, 23, 42, 0.04) 0%, transparent 62%);
}
body[data-ds-dark-theme] .opc-force-login-gate {
  background: var(--dsw-alias-bg-base, #111318);
  color: var(--dsw-alias-label-primary, #f8fafc);
}
body[data-ds-dark-theme] .opc-force-login-gate::before {
  background: radial-gradient(ellipse at top, rgba(255, 255, 255, 0.045) 0%, transparent 62%);
}
.opc-force-login-drag {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 44px;
  -webkit-app-region: drag;
}
.opc-force-login-card {
  position: relative;
  width: 100%;
  max-width: 384px;
  box-sizing: border-box;
  border-radius: 16px;
  padding: 36px 28px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.09);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05), 0 8px 24px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  -webkit-app-region: no-drag;
}
body[data-ds-dark-theme] .opc-force-login-card {
  background: #1a1d24;
  border-color: rgba(248, 250, 252, 0.1);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
}
.opc-force-login-badge {
  width: 56px;
  height: 56px;
  margin-bottom: 20px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.opc-force-login-badge img {
  display: block;
  border-radius: 8px;
}
body[data-ds-dark-theme] .opc-force-login-badge {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
}
.opc-force-login-title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.02em;
}
.opc-force-login-subtitle {
  margin: 6px 0 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary, #64748b);
}
body[data-ds-dark-theme] .opc-force-login-subtitle {
  color: var(--dsw-alias-label-secondary, #94a3b8);
}
.opc-force-login-alert {
  width: 100%;
  box-sizing: border-box;
  margin-top: 16px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  text-align: left;
  background: rgba(220, 38, 38, 0.08);
  border: 1px solid rgba(220, 38, 38, 0.24);
  color: #b91c1c;
}
body[data-ds-dark-theme] .opc-force-login-alert {
  color: #fca5a5;
}
.opc-force-login-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 28px;
}
.opc-force-login-btn-wecom {
  width: 100%;
  height: 44px;
  margin-top: 28px;
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  cursor: pointer;
  padding: 0 16px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: background-color 140ms ease, border-color 140ms ease;
}
.opc-force-login-btn-wecom:hover:not(:disabled) {
  background: #f8fafc;
  border-color: rgba(15, 23, 42, 0.22);
}
.opc-force-login-btn-wecom:disabled {
  opacity: 0.72;
  cursor: wait;
}
body[data-ds-dark-theme] .opc-force-login-btn-wecom {
  background: #232732;
  border-color: rgba(248, 250, 252, 0.14);
  color: #f8fafc;
}
body[data-ds-dark-theme] .opc-force-login-btn-wecom:hover:not(:disabled) {
  background: #2c313f;
  border-color: rgba(248, 250, 252, 0.22);
}
.opc-force-login-btn {
  width: 100%;
  height: 42px;
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: transparent;
  color: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  padding: 0 16px;
}
body[data-ds-dark-theme] .opc-force-login-btn {
  border-color: rgba(248, 250, 252, 0.16);
}
.opc-force-login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.opc-force-login-btn-primary {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
}
.opc-force-login-btn-primary:hover:not(:disabled) {
  background: #1e293b;
}
body[data-ds-dark-theme] .opc-force-login-btn-primary {
  background: #f8fafc;
  border-color: #f8fafc;
  color: #0f172a;
}
body[data-ds-dark-theme] .opc-force-login-btn-primary:hover:not(:disabled) {
  background: #e2e8f0;
}
.opc-force-login-footer {
  position: relative;
  width: 100%;
  max-width: 384px;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  -webkit-app-region: no-drag;
}
.opc-force-login-link {
  background: transparent;
  border: 0;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 140ms ease;
}
.opc-force-login-link:hover {
  color: #475569;
}
body[data-ds-dark-theme] .opc-force-login-link {
  color: #64748b;
}
body[data-ds-dark-theme] .opc-force-login-link:hover {
  color: #cbd5e1;
}
.opc-force-login-gateway {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.09);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
}
body[data-ds-dark-theme] .opc-force-login-gateway {
  background: #1a1d24;
  border-color: rgba(248, 250, 252, 0.1);
}
.opc-force-login-gateway input {
  height: 36px;
  border-radius: 8px;
  border: 1px solid rgba(15, 23, 42, 0.16);
  background: #ffffff;
  color: #0f172a;
  padding: 0 10px;
  font-size: 13px;
}
body[data-ds-dark-theme] .opc-force-login-gateway input {
  background: #111318;
  border-color: rgba(248, 250, 252, 0.16);
  color: #f8fafc;
}
.opc-force-login-meta {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, #64748b);
  text-align: center;
  word-break: break-all;
}
.opc-force-login-spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 3px solid rgba(15, 23, 42, 0.12);
  border-top-color: #0f172a;
  animation: opc-force-login-spin 0.8s linear infinite;
  margin: 0 auto 16px;
}
body[data-ds-dark-theme] .opc-force-login-spinner {
  border-color: rgba(248, 250, 252, 0.18);
  border-top-color: #f8fafc;
}
.opc-force-login-btn-spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(15, 23, 42, 0.18);
  border-top-color: #0f172a;
  animation: opc-force-login-spin 0.75s linear infinite;
  flex-shrink: 0;
}
body[data-ds-dark-theme] .opc-force-login-btn-spinner {
  border-color: rgba(248, 250, 252, 0.22);
  border-top-color: #f8fafc;
}
@keyframes opc-force-login-spin {
  to { transform: rotate(360deg); }
}
`

function WeComIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M18.3 10.2C18 6.8 14.9 4.2 11.1 4.2C6.9 4.2 3.5 7.1 3.5 10.7C3.5 12.2 4.1 13.6 5.1 14.7L4.1 17.6L7.4 16.4C8.5 16.8 9.8 17 11.1 17C11.7 17 12.3 16.95 12.9 16.85"
        stroke="#0077FF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.8" cy="12.1" r="1.55" fill="#2FB344" />
      <circle cx="19.8" cy="15.1" r="1.55" fill="#0077FF" />
      <circle cx="16.8" cy="18.1" r="1.55" fill="#FF6A1A" />
      <circle cx="13.8" cy="15.1" r="1.55" fill="#FFC300" />
    </svg>
  )
}

export function OpcForceLoginGate({ api, isWorkOpcHost }: OpcForceLoginGateProps) {
  void isWorkOpcHost
  const { t } = useI18n()
  const [loaded, setLoaded] = useState(false)
  const [auth, setAuth] = useState<AuthState>({ signedIn: false, authStatus: 'signed_out', loginInProgress: false, context: null })
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [gatewayOpen, setGatewayOpen] = useState(false)
  const [gatewayInput, setGatewayInput] = useState('')
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null)
  const [gatewaySaving, setGatewaySaving] = useState(false)
  const hasEmbeddedAuth = Boolean(getEmbeddedAuthWindow())

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const applyRaw = (raw: string) => {
      if (!active) return
      try {
        const next = JSON.parse(raw) as AuthState
        setAuth(next)
        setLoaded(true)
        if (next.opcConfig?.platformBaseUrl) {
          setGatewayInput(prev => prev || next.opcConfig?.platformBaseUrl || '')
        }
      } catch {
      }
    }
    const syncState = () => api.state().then(applyRaw).catch(() => {})
    void syncState()
    const loop = async () => {
      while (active && !controller.signal.aborted) {
        try {
          for await (const raw of api.watchState(controller.signal)) {
            if (!active || controller.signal.aborted) return
            applyRaw(raw)
          }
        } catch {
        }
        if (!active || controller.signal.aborted) return
        await new Promise(resolve => setTimeout(resolve, 1000))
        if (!active || controller.signal.aborted) return
        await syncState()
      }
    }
    void loop()
    return () => {
      active = false
      controller.abort()
    }
  }, [api])

  const shouldGate = loaded && auth.requireLogin === true && !auth.signedIn

  useEffect(() => {
    if (!shouldGate || auth.authStatus !== 'restore_failed' || !api.retryRestore) return
    const triggerRetry = () => {
      void api.retryRestore?.().catch(() => {})
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') triggerRetry()
    }
    window.addEventListener('online', triggerRetry)
    window.addEventListener('focus', triggerRetry)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('online', triggerRetry)
      window.removeEventListener('focus', triggerRetry)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [shouldGate, auth.authStatus, api])

  useLayoutEffect(() => {
    if (!shouldGate) return
    const appRoot = document.getElementById('root')
    if (!appRoot || appRoot.inert) return
    appRoot.inert = true
    return () => {
      appRoot.inert = false
    }
  }, [shouldGate])

  useEffect(() => {
    const bridge = getEmbeddedAuthWindow()
    if (!bridge) return
    return bridge.onClosed(() => {
      if (!auth.signedIn) {
        void api.cancelLogin().catch(() => {})
      }
    })
  }, [api, auth.signedIn])

  useEffect(() => {
    if (auth.signedIn) {
      void getEmbeddedAuthWindow()?.close().catch(() => {})
    }
  }, [auth.signedIn])

  const handleStartLogin = useCallback(async () => {
    setBusy(true)
    setLocalError(null)
    try {
      await startEnterpriseLogin(api)
    } catch (error) {
      void api.cancelLogin().catch(() => {})
      setLocalError(error instanceof Error ? error.message : t('panel.operationFailedPleaseRetry'))
    } finally {
      setBusy(false)
    }
  }, [api, t])

  const handleCancelLogin = useCallback(async () => {
    setBusy(true)
    try {
      await getEmbeddedAuthWindow()?.close().catch(() => {})
      await api.cancelLogin()
    } finally {
      setBusy(false)
    }
  }, [api])

  const handleRetryRestore = useCallback(async () => {
    if (!api.retryRestore) return
    setBusy(true)
    setLocalError(null)
    try {
      await api.retryRestore()
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : t('panel.operationFailedPleaseRetry'))
    } finally {
      setBusy(false)
    }
  }, [api, t])

  const handleSaveGateway = useCallback(async () => {
    const trimmed = gatewayInput.trim()
    let valid = false
    try {
      const parsed = new URL(trimmed)
      valid = parsed.protocol === 'https:' || parsed.protocol === 'http:'
    } catch {
      valid = false
    }
    if (!valid) {
      setGatewayNotice(t('panel.forceLogin.gatewayInvalid'))
      return
    }
    if (!api.opcConfigUpdate) return
    setGatewaySaving(true)
    setGatewayNotice(null)
    try {
      await api.opcConfigUpdate(JSON.stringify({ platform_base: trimmed }))
      setGatewayNotice(t('panel.forceLogin.gatewaySaved'))
    } catch (error) {
      setGatewayNotice(error instanceof Error ? error.message : t('panel.operationFailedPleaseRetry'))
    } finally {
      setGatewaySaving(false)
    }
  }, [api, gatewayInput, t])

  if (!shouldGate) return null

  const authStatus = loaded ? (auth.authStatus ?? 'signed_out') : 'restoring'
  const gatewayUrl = auth.opcConfig?.platformBaseUrl
  const errorText = localError || auth.loginError?.message || auth.restoreError?.message
  const openingEmbedded = hasEmbeddedAuth && (busy || auth.loginInProgress)
  const showBrowserWaiting = !hasEmbeddedAuth && authStatus === 'signed_out' && auth.loginInProgress

  const gate = (
    <div className="opc-force-login-gate" role="dialog" aria-modal="true" data-auth-status={authStatus}>
      <style>{forceLoginStyles}</style>
      <div className="opc-force-login-drag" data-window-drag aria-hidden="true" />
      <div className="opc-force-login-card" data-window-drag-controls>
        {authStatus === 'restoring' && (
          <>
            <div className="opc-force-login-spinner" aria-hidden="true" />
            <h2 className="opc-force-login-title">{t('panel.forceLogin.restoring')}</h2>
            <p className="opc-force-login-subtitle">{t('panel.forceLogin.subtitle')}</p>
          </>
        )}

        {authStatus === 'restore_failed' && (
          <>
            <div className="opc-force-login-badge" aria-hidden="true">
              <OpcIcon size={34} />
            </div>
            <h2 className="opc-force-login-title">{t('panel.forceLogin.restoreFailedTitle')}</h2>
            <p className="opc-force-login-subtitle">{t('panel.forceLogin.restoreFailedHint')}</p>
            {errorText && <div className="opc-force-login-alert">{errorText}</div>}
            <div className="opc-force-login-actions">
              <button type="button" className="opc-force-login-btn opc-force-login-btn-primary" disabled={busy} onClick={() => void handleRetryRestore()}>
                {t('panel.forceLogin.retryConnection')}
              </button>
              <button type="button" className="opc-force-login-btn" disabled={busy} onClick={() => void handleStartLogin()}>
                {t('panel.forceLogin.signInAgain')}
              </button>
            </div>
          </>
        )}

        {authStatus === 'signed_out' && (
          <>
            <div className="opc-force-login-badge" aria-hidden="true">
              <OpcIcon size={34} />
            </div>
            <h2 className="opc-force-login-title">{showBrowserWaiting ? t('panel.waitingBrowserAuth') : t('panel.forceLogin.title')}</h2>
            <p className="opc-force-login-subtitle">{showBrowserWaiting ? t('panel.waitingBrowserAuthHint') : t('panel.forceLogin.subtitle')}</p>
            {auth.lastSignOutReason && !showBrowserWaiting && (
              <div className="opc-force-login-alert">
                {t('panel.forceLogin.signOutReasonPrefix')}{auth.lastSignOutReason.message}
              </div>
            )}
            {errorText && !showBrowserWaiting && (
              <div className="opc-force-login-alert">{errorText}</div>
            )}
            {showBrowserWaiting ? (
              <div className="opc-force-login-actions">
                {auth.loginAuthorizeUrl && (
                  <button
                    type="button"
                    className="opc-force-login-btn opc-force-login-btn-primary"
                    onClick={() => {
                      window.open(auth.loginAuthorizeUrl, '_blank', 'noopener,noreferrer')
                    }}
                  >
                    {t('panel.reopenAuthPage')}
                  </button>
                )}
                <button type="button" className="opc-force-login-btn" disabled={busy} onClick={() => void handleCancelLogin()}>
                  {t('panel.cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="opc-force-login-btn-wecom"
                disabled={openingEmbedded || busy}
                onClick={() => void handleStartLogin()}
              >
                {openingEmbedded ? (
                  <>
                    <span className="opc-force-login-btn-spinner" aria-hidden="true" />
                    <span>{t('panel.forceLogin.openingWecom')}</span>
                  </>
                ) : (
                  <>
                    <WeComIcon />
                    <span>{t('panel.forceLogin.wecomButton')}</span>
                  </>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {authStatus !== 'restoring' && (
        <div className="opc-force-login-footer" data-window-drag-controls>
          <button
            type="button"
            className="opc-force-login-link"
            onClick={() => {
              setGatewayOpen(prev => !prev)
              setGatewayNotice(null)
              if (gatewayUrl && !gatewayInput) setGatewayInput(gatewayUrl)
            }}
          >
            {gatewayOpen ? t('panel.forceLogin.hideGateway') : t('panel.forceLogin.changeGateway')}
          </button>

          {gatewayOpen && (
            <div className="opc-force-login-gateway">
              <input
                type="url"
                value={gatewayInput}
                placeholder={t('panel.forceLogin.gatewayPlaceholder')}
                onChange={event => { setGatewayInput(event.target.value) }}
              />
              {gatewayNotice && <div className="opc-force-login-meta">{gatewayNotice}</div>}
              <button type="button" className="opc-force-login-btn" disabled={gatewaySaving} onClick={() => void handleSaveGateway()}>
                {gatewaySaving ? t('panel.forceLogin.savingGateway') : t('panel.forceLogin.saveGateway')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
  if (typeof document === 'undefined' || !document.body) return gate
  return createPortal(gate, document.body)
}
