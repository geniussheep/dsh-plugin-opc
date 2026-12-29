import React, { useEffect, useId, useRef, useState } from 'react'
import { AppIcon } from './AppIcon.tsx'
import { useI18n } from './i18n.tsx'
import type { AppAdminSummary, AppDirectoryUser, DeployedApp, OpcApi } from './api.ts'

function parseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readErrorMessage(error: unknown, fallback: string): string {
  if (!error) return fallback
  const raw = error instanceof Error ? error.message : String(error)
  const cleaned = raw.replace(/^Error:\s*/i, '').trim()
  if (!cleaned) return fallback
  const jsonStart = cleaned.indexOf('{')
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(cleaned.slice(jsonStart)) as {
        error?: { message?: unknown } | unknown
        message?: unknown
      }
      if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message.trim()
      if (parsed.error && typeof parsed.error === 'object' && typeof (parsed.error as { message?: unknown }).message === 'string') {
        return String((parsed.error as { message: string }).message).trim()
      }
      if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error.trim()
    } catch {
      return cleaned
    }
  }
  return cleaned
}

function extractUsers(raw: string): AppDirectoryUser[] {
  const parsed = parseJson<{ users?: unknown; data?: unknown } | AppDirectoryUser[] | null>(raw, null)
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.users)
      ? parsed.users
      : Array.isArray(parsed?.data)
        ? parsed.data
        : []
  return list.filter((item): item is AppDirectoryUser =>
    Boolean(item && typeof item === 'object' && typeof (item as AppDirectoryUser).id === 'string' && typeof (item as AppDirectoryUser).username === 'string'))
}

function extractAdmins(raw: string): AppAdminSummary[] | null {
  const parsed = parseJson<{ admins?: unknown } | null>(raw, null)
  if (!parsed || !Array.isArray(parsed.admins)) return null
  return parsed.admins as AppAdminSummary[]
}

export function AppAdminsTab({
  api,
  contextId,
  app,
  onAdminsUpdated,
}: {
  api: OpcApi
  contextId: string
  app: DeployedApp
  onAdminsUpdated: (admins: AppAdminSummary[]) => void
}) {
  const { t } = useI18n()
  const titleId = useId()
  const admins = app.admins ?? []
  const canManageAdmins = app.can_manage_admins === true && Boolean(api.appSearchUsers) && Boolean(api.appUpdateAdmin)

  const [modalOpen, setModalOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [searching, setSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [results, setResults] = useState<AppDirectoryUser[]>([])
  const [searchError, setSearchError] = useState('')
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [modalFeedback, setModalFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const searchSeq = useRef(0)

  useEffect(() => {
    setModalOpen(false)
    setConfirmRemoveId(null)
    setFeedback(null)
    setModalFeedback(null)
    setKeyword('')
    setResults([])
    setHasSearched(false)
    setSearchError('')
  }, [app.slug])

  useEffect(() => {
    if (!canManageAdmins) setModalOpen(false)
  }, [canManageAdmins])

  useEffect(() => {
    if (!modalOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen])

  const runSearch = async (rawKeyword: string) => {
    const trimmed = rawKeyword.trim()
    const seq = ++searchSeq.current
    setSearchError('')
    setModalFeedback(null)
    if (!trimmed) {
      setHasSearched(false)
      setResults([])
      setSearching(false)
      return
    }
    if (!api.appSearchUsers) return
    setSearching(true)
    try {
      const raw = await api.appSearchUsers(trimmed, contextId)
      if (searchSeq.current !== seq) return
      setResults(extractUsers(raw))
      setHasSearched(true)
    } catch (error) {
      if (searchSeq.current !== seq) return
      setSearchError(readErrorMessage(error, t("apps.admins.searchFailed")))
      setResults([])
      setHasSearched(true)
    } finally {
      if (searchSeq.current === seq) setSearching(false)
    }
  }

  const handleUpdateAdmin = async (userId: string, username: string, action: 'add' | 'remove') => {
    if (!api.appUpdateAdmin || busyUserId) return
    setBusyUserId(userId)
    setFeedback(null)
    if (action === 'add') setModalFeedback(null)
    try {
      const raw = await api.appUpdateAdmin(app.slug, JSON.stringify({ user_id: userId, action }), contextId)
      const next = extractAdmins(raw)
      if (next) onAdminsUpdated(next)
      const notice = action === 'add'
        ? t("apps.admins.addedNotice", { name: username })
        : t("apps.admins.removedNotice", { name: username })
      if (action === 'add') {
        setModalFeedback({ kind: 'ok', text: notice })
      } else {
        setConfirmRemoveId(null)
      }
      setFeedback({ kind: 'ok', text: notice })
    } catch (error) {
      const message = readErrorMessage(error, t("apps.admins.updateFailed"))
      if (action === 'add') setModalFeedback({ kind: 'error', text: message })
      else setFeedback({ kind: 'error', text: message })
    } finally {
      setBusyUserId(null)
    }
  }

  return (
    <div className="oa-form-card">
      <div className="oa-admins-head">
        <div>
          <strong>{t("apps.admins.currentAdmins", { n: admins.length })}</strong>
          <div className="oa-hint">{t("apps.admins.scopeHint")}</div>
        </div>
        {canManageAdmins && (
          <button
            type="button"
            className="oa-btn oa-btn-primary"
            onClick={() => {
              setModalFeedback(null)
              setSearchError('')
              setModalOpen(true)
            }}
          >
            <AppIcon name="plus" size={13} />
            <span>{t("apps.admins.addAdmin")}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`oa-alert ${feedback.kind === 'error' ? 'oa-alert-danger' : 'oa-alert-ok'}`}
          role="status"
          style={{ marginBottom: 12 }}
        >
          <span>{feedback.text}</span>
        </div>
      )}

      {admins.length === 0 ? (
        <div className="oa-member-list">
          <div className="oa-admins-empty">{t("apps.admins.empty")}</div>
        </div>
      ) : (
        <div className="oa-member-list">
          {admins.map(adm => {
            const initial = adm.username.slice(0, 1) || '?'
            const scopeText = adm.is_creator ? t("apps.admins.creatorScope") : t("apps.admins.adminScope")
            const key = adm.owner_id || adm.user_id || adm.username
            const isRemoving = busyUserId === adm.user_id
            return (
              <div key={key} className="oa-member-row">
                <div className="oa-member-main">
                  <div className={`oa-avatar ${adm.is_creator ? 'oa-avatar-creator' : 'oa-avatar-admin'}`}>
                    {initial}
                  </div>
                  <div className="oa-member-info">
                    <div className="oa-member-name-line">
                      <span className="oa-member-name">{adm.username}</span>
                      <span className={`oa-pill ${adm.is_creator ? 'oa-pill-warn' : 'oa-pill-accent'}`}>
                        {adm.is_creator ? `👑 ${t("apps.admins.creatorBadge")}` : t("apps.admins.adminBadge")}
                      </span>
                    </div>
                    <div className="oa-member-sub">
                      {adm.email && <span>{adm.email}</span>}
                      {adm.email && <span>·</span>}
                      <span>{scopeText}</span>
                    </div>
                  </div>
                </div>
                <div className="oa-member-actions">
                  {adm.is_creator ? (
                    <span className="oa-hint">{t("apps.admins.cannotRemove")}</span>
                  ) : canManageAdmins && adm.user_id ? (
                    confirmRemoveId === adm.user_id ? (
                      <div className="oa-confirm-inline">
                        <span>{t("apps.admins.confirmRemove")}</span>
                        <button
                          type="button"
                          className="oa-btn oa-btn-xs oa-btn-danger"
                          disabled={isRemoving}
                          onClick={() => void handleUpdateAdmin(adm.user_id, adm.username, 'remove')}
                        >
                          {t("apps.admins.confirm")}
                        </button>
                        <button
                          type="button"
                          className="oa-btn oa-btn-xs"
                          disabled={isRemoving}
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          {t("common.cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="oa-btn oa-btn-xs oa-btn-ghost-danger"
                        disabled={Boolean(busyUserId)}
                        onClick={() => setConfirmRemoveId(adm.user_id)}
                      >
                        {t("apps.admins.remove")}
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!canManageAdmins && (
        <div className="oa-admins-readonly">
          <span>{t("apps.admins.readOnlyNotice")}</span>
        </div>
      )}

      {modalOpen && canManageAdmins && (
        <div
          className="oa-modal-backdrop"
          onClick={event => {
            if (event.target === event.currentTarget) setModalOpen(false)
          }}
        >
          <div className="oa-modal-card" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <div className="oa-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong id={titleId} style={{ fontSize: 14, color: '#0f172a' }}>{t("apps.admins.addAdmin")}</strong>
                <span className="oa-code">{app.slug}</span>
              </div>
              <button
                type="button"
                className="oa-btn oa-btn-xs"
                aria-label={t("common.close")}
                onClick={() => setModalOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="oa-modal-body">
              <form
                className="oa-admins-search-bar"
                onSubmit={event => {
                  event.preventDefault()
                  void runSearch(keyword)
                }}
              >
                <input
                  type="text"
                  autoFocus
                  className="oa-input"
                  value={keyword}
                  placeholder={t("apps.admins.searchPlaceholder")}
                  onChange={event => setKeyword(event.target.value)}
                />
                <button type="submit" className="oa-btn oa-btn-primary" disabled={searching}>
                  {searching ? t("apps.admins.searching") : t("apps.admins.search")}
                </button>
              </form>

              {modalFeedback && (
                <div
                  className={`oa-alert ${modalFeedback.kind === 'error' ? 'oa-alert-danger' : 'oa-alert-ok'}`}
                  role="status"
                >
                  <span>{modalFeedback.text}</span>
                </div>
              )}

              {searchError && (
                <div className="oa-alert oa-alert-danger" role="alert">
                  <span>{searchError}</span>
                </div>
              )}

              <div className="oa-member-list oa-member-list-scroll">
                {!hasSearched ? (
                  <div className="oa-admins-empty">{t("apps.admins.enterKeyword")}</div>
                ) : results.length === 0 ? (
                  <div className="oa-admins-empty">{t("apps.admins.noMatches")}</div>
                ) : (
                  results.map(user => {
                    const existing = admins.find(a => a.user_id === user.id)
                    const inactive = user.wecom_active === false
                    const adding = busyUserId === user.id
                    return (
                      <div key={user.id} className="oa-member-row">
                        <div className="oa-member-main">
                          <div className="oa-avatar oa-avatar-candidate">{user.username.slice(0, 1) || '?'}</div>
                          <div className="oa-member-info">
                            <div className="oa-member-name-line">
                              <span className="oa-member-name">{user.username}</span>
                            </div>
                            {user.email && (
                              <div className="oa-member-sub">
                                <span>{user.email}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="oa-member-actions">
                          {existing ? (
                            <button type="button" className="oa-btn oa-btn-xs" disabled>
                              {existing.is_creator ? t("apps.admins.creatorBadge") : t("apps.admins.alreadyAdmin")}
                            </button>
                          ) : inactive ? (
                            <button type="button" className="oa-btn oa-btn-xs" disabled>
                              {t("apps.admins.wecomInactive")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="oa-btn oa-btn-xs oa-btn-primary"
                              disabled={Boolean(busyUserId)}
                              onClick={() => void handleUpdateAdmin(user.id, user.username, 'add')}
                            >
                              {t("apps.admins.setAsAdmin")}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
            <div className="oa-modal-foot">
              <span className="oa-hint">{t("apps.admins.modalFooterHint")}</span>
              <button type="button" className="oa-btn" onClick={() => setModalOpen(false)}>
                {t("apps.admins.done")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
