import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AuthState, OpcApi } from './api.ts'
import { getEmbeddedAuthWindow, startEnterpriseLogin } from './auth-window.ts'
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
  padding: 36px 24px 28px;
  background: var(--dsw-alias-bg-base, #f4f6fa);
  color: var(--dsw-alias-label-primary, #0f172a);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
}
body[data-ds-dark-theme] .opc-force-login-gate {
  background: var(--dsw-alias-bg-base, #0f172a);
  color: var(--dsw-alias-label-primary, #f8fafc);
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
  width: 100%;
  max-width: 420px;
  border-radius: 18px;
  padding: 32px 28px 26px;
  background: var(--dsw-alias-bg-layer-1, #ffffff);
  border: 1px solid var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.1));
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.12);
  display: flex;
  flex-direction: column;
  gap: 16px;
  -webkit-app-region: no-drag;
}
body[data-ds-dark-theme] .opc-force-login-card {
  background: var(--dsw-alias-bg-layer-1, #1e293b);
  border-color: var(--dsw-alias-border-l2, rgba(248, 250, 252, 0.12));
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
}
.opc-force-login-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
}
.opc-force-login-subtitle {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
  text-align: center;
  color: var(--dsw-alias-label-secondary, #64748b);
}
body[data-ds-dark-theme] .opc-force-login-subtitle {
  color: var(--dsw-alias-label-secondary, #94a3b8);
}
.opc-force-login-alert {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  background: rgba(220, 38, 38, 0.08);
  border: 1px solid rgba(220, 38, 38, 0.24);
  color: #b91c1c;
}
body[data-ds-dark-theme] .opc-force-login-alert {
  color: #fca5a5;
}
.opc-force-login-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.opc-force-login-btn {
  height: 40px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.16));
  background: transparent;
  color: inherit;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 0 16px;
}
.opc-force-login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.opc-force-login-btn-primary {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
.opc-force-login-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}
.opc-force-login-meta {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #64748b);
  text-align: center;
  word-break: break-all;
}
.opc-force-login-link {
  background: transparent;
  border: 0;
  color: #2563eb;
  font-size: 12.5px;
  cursor: pointer;
  padding: 4px 0;
  align-self: center;
}
body[data-ds-dark-theme] .opc-force-login-link {
  color: #60a5fa;
}
.opc-force-login-gateway {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.1));
}
.opc-force-login-gateway input {
  height: 36px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.18));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: inherit;
  padding: 0 10px;
  font-size: 13px;
}
body[data-ds-dark-theme] .opc-force-login-gateway input {
  background: var(--dsw-alias-bg-base, #0f172a);
}
.opc-force-login-spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 3px solid rgba(37, 99, 235, 0.2);
  border-top-color: #2563eb;
  animation: opc-force-login-spin 0.8s linear infinite;
  margin: 0 auto;
}
@keyframes opc-force-login-spin {
  to { transform: rotate(360deg); }
}
`

export function OpcForceLoginGate({ api, isWorkOpcHost }: OpcForceLoginGateProps) {
  const { t } = useI18n()
  const [loaded, setLoaded] = useState(false)
  const [auth, setAuth] = useState<AuthState>({ signedIn: false, authStatus: 'signed_out', loginInProgress: false, context: null })
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [gatewayOpen, setGatewayOpen] = useState(false)
  const [gatewayInput, setGatewayInput] = useState('')
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null)
  const [gatewaySaving, setGatewaySaving] = useState(false)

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
      if (auth.loginInProgress && !auth.signedIn) {
        void api.cancelLogin().catch(() => {})
      }
    })
  }, [api, auth.loginInProgress, auth.signedIn])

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
            <h2 className="opc-force-login-title">{auth.loginInProgress ? t('panel.waitingBrowserAuth') : t('panel.forceLogin.title')}</h2>
            <p className="opc-force-login-subtitle">{auth.loginInProgress ? t('panel.waitingBrowserAuthHint') : t('panel.forceLogin.subtitle')}</p>
            {auth.lastSignOutReason && !auth.loginInProgress && (
              <div className="opc-force-login-alert">
                {t('panel.forceLogin.signOutReasonPrefix')}{auth.lastSignOutReason.message}
              </div>
            )}
            {errorText && !auth.loginInProgress && (
              <div className="opc-force-login-alert">{errorText}</div>
            )}
            <div className="opc-force-login-actions">
              {auth.loginInProgress ? (
                <>
                  {auth.loginAuthorizeUrl && (
                    <button
                      type="button"
                      className="opc-force-login-btn opc-force-login-btn-primary"
                      onClick={() => {
                        const bridge = getEmbeddedAuthWindow()
                        if (bridge) {
                          void bridge.open(auth.loginAuthorizeUrl!)
                        } else {
                          window.open(auth.loginAuthorizeUrl, '_blank', 'noopener,noreferrer')
                        }
                      }}
                    >
                      {t('panel.reopenAuthPage')}
                    </button>
                  )}
                  <button type="button" className="opc-force-login-btn" disabled={busy} onClick={() => void handleCancelLogin()}>
                    {t('panel.cancel')}
                  </button>
                </>
              ) : (
                <button type="button" className="opc-force-login-btn opc-force-login-btn-primary" disabled={busy} onClick={() => void handleStartLogin()}>
                  {t('panel.wecomSsoLogin')}
                </button>
              )}
            </div>
          </>
        )}

        {gatewayUrl && (
          <div className="opc-force-login-meta">
            {t('panel.platformGateway')}{gatewayUrl}
          </div>
        )}

        {authStatus !== 'restoring' && (
          <>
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
          </>
        )}
      </div>
    </div>
  )
  if (typeof document === 'undefined' || !document.body) return gate
  return createPortal(gate, document.body)
}
