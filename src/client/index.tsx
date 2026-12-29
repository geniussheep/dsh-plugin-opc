import { registerMentions } from './mentions.ts'
import { knowledgeReferenceRule } from './knowledge-reference.ts'
import { mcpReferenceRule } from './mcp-reference.ts'
import { getModuleLabel, OpcIcon } from './branding.tsx'
import React, { useEffect } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { contribution } from '../remote-contract.ts'
import { Panel } from './Panel.tsx'
import { LoadingState, loadingStateStyles } from './LoadingState.tsx'
import { OpcAccountLauncher, type OpcAccountLauncherProps } from './OpcAccountLauncher.tsx'
import { OpcForceLoginGate } from './OpcForceLoginGate.tsx'
import type { OpcApi } from './api.ts'
import { registerAnalysisNavigation } from './app-analysis-navigation.tsx'
import { OPC_MAIN_PANEL_SESSION_ID } from '../delivery-conversation.ts'
import { bindDshLocaleRuntime, getActiveClientLocale, LocaleProvider, translate, type DshLocaleRuntime } from './i18n.tsx'
import { parseWorkopcKnowledgeLink } from '../knowledge-link.ts'
import { modules, readWorkbenchKnowledgeTarget, readWorkbenchPage, workbenchKind, type ModuleKind } from './Workbench.tsx'
import { getWorkbenchName, setWorkbenchName, subscribeWorkbenchName, useWorkbenchName } from './workbench-name.ts'
import { createWatchState } from './watch-state.ts'

function WorkbenchTabTitle() {
  const title = useWorkbenchName()
  return <><OpcIcon /> {title}</>
}

type WorkbenchBodyProps = Pick<React.ComponentProps<typeof Panel>, 'api' | 'sessionId' | 'prepareAnalysisNavigation' | 'onOpenPluginDetail'> &
  PropsRuntime<'sidebar.right.pane.tab'>

function WorkbenchBody({ useTabInfo, ...props }: WorkbenchBodyProps) {
  const { tab } = useTabInfo()
  return (
    <LocaleProvider>
      <Panel
        {...props}
        requestedPage={readWorkbenchPage(tab.navigation.params)}
        requestedKnowledge={readWorkbenchKnowledgeTarget(tab.navigation.params)}
        navigationRevision={tab.navigation.revision}
        visible={tab.visible}
      />
    </LocaleProvider>
  )
}

function LegacyModule({ useTabInfo, legacyPage }: PropsRuntime<'sidebar.right.pane.tab'> & { legacyPage: ModuleKind }) {
  const { tab } = useTabInfo()
  useEffect(() => {
    if (!tab.visible) return
    tab.actions.openTab(workbenchKind, { replaceTab: true, params: { opcPage: legacyPage } })
    tab.actions.close()
  }, [tab.actions, tab.visible, legacyPage])
  return <>
    <style>{loadingStateStyles}</style>
    <LoadingState message={translate(getActiveClientLocale(), "workbench.openingOpcWorkbench")} />
  </>
}

type WireApi = { [K in keyof OpcApi]: NonNullable<OpcApi[K]> extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<RemoteResult<R>> : OpcApi[K] }
declare module '@deepseek-ai/dsh-typert-protocol' { interface TypertRemoteNamespaceMap { opc: WireApi } }
export const inject = ['remote']
export async function apply(ctx: Context): Promise<void> {
  const dispose = await ctx.remote.$mount(contribution)
  ctx.effect(() => dispose)
  ctx.plugin({ name: 'opc-enterprise-panels', inject: ['remote.opc', 'slots', 'sidebarRightTabs'], apply: registerPanels })
}
function registerPanels(ctx: Context): void {
  const localeRuntime = ctx.get('locale' as never) as DshLocaleRuntime | undefined
  if (localeRuntime) bindDshLocaleRuntime(localeRuntime)
  ctx.inject(['locale'] as never, (child: Context) => {
    const loc = child.get('locale' as never) as DshLocaleRuntime | undefined
    if (loc) bindDshLocaleRuntime(loc)
  })
  const wire = ctx.remote.opc
  const unwrap = async <T,>(result: Promise<RemoteResult<T>>): Promise<T> => {
    const value = await result
    if (!value.ok) throw value.error
    return value.value
  }
  const api: OpcApi = {
    appCatalog: (...args) => unwrap(wire.appCatalog(...args)),
    appList: (...args) => unwrap(wire.appList(...args)),
    appJob: (...args) => unwrap(wire.appJob!(...args)),
    appJobByAnalysisSession: (...args) => unwrap(wire.appJobByAnalysisSession!(...args)),
    appCheckSlug: (...args) => unwrap(wire.appCheckSlug!(...args)),
    opcConfigGet: () => unwrap(wire.opcConfigGet!()),
    opcConfigUpdate: (payloadJson: string) => unwrap(wire.opcConfigUpdate!(payloadJson)),
    opcConfigReset: () => unwrap(wire.opcConfigReset!()),
    opcConfigTest: (url: string) => unwrap(wire.opcConfigTest!(url)),
    appOpcConfig: (...args) => unwrap(wire.appOpcConfig!(...args)),
    appPickSourceFolder: (...args) => unwrap(wire.appPickSourceFolder!(...args)),
    appModels: (...args) => unwrap(wire.appModels(...args)),
    appCreate: (...args) => unwrap(wire.appCreate(...args)),
    appAnalyze: (...args) => unwrap(wire.appAnalyze(...args)),
    appAnalyzeWithMode: (...args) => unwrap(wire.appAnalyzeWithMode!(...args)),
    appCheckSourceDrift: (...args) => unwrap(wire.appCheckSourceDrift!(...args)),
    appAnalyzeWithOptions: (...args) => unwrap(wire.appAnalyzeWithOptions!(...args)),
    appPrepare: (...args) => unwrap(wire.appPrepare(...args)),
    appCancelAnalysis: (...args) => unwrap(wire.appCancelAnalysis!(...args)),
    appConfigDraft: (...args) => unwrap(wire.appConfigDraft!(...args)),
    appSaveConfigDraft: (...args) => unwrap(wire.appSaveConfigDraft!(...args)),
    appLocalArtifact: (...args) => unwrap(wire.appLocalArtifact!(...args)),
    appSaveLocalArtifact: (...args) => unwrap(wire.appSaveLocalArtifact!(...args)),
    appHandoff: (...args) => unwrap(wire.appHandoff!(...args)),
    appConfirmDeployment: (...args) => unwrap(wire.appConfirmDeployment(...args)),
    appPublish: (...args) => unwrap(wire.appPublish(...args)),
    appVerify: (...args) => unwrap(wire.appVerify(...args)),
    appResources: (...args) => unwrap(wire.appResources(...args)),
    appDetails: (...args) => unwrap(wire.appDetails(...args)),
    appReopenReview: (...args) => unwrap(wire.appReopenReview!(...args)),
    appReopenDeployment: (...args) => unwrap(wire.appReopenDeployment(...args)),
    appCancelDeployment: (...args) => unwrap(wire.appCancelDeployment!(...args)),
    appVerifyWithOptions: (...args) => unwrap(wire.appVerifyWithOptions!(...args)),
    appVersions: (...args) => unwrap(wire.appVersions!(...args)),
    appLogs: (...args) => unwrap(wire.appLogs!(...args)),
    appDeploymentLogs: (...args) => unwrap(wire.appDeploymentLogs!(...args)),
    appStorage: (...args) => unwrap(wire.appStorage!(...args)),
    appMetrics: (...args) => unwrap(wire.appMetrics!(...args)),
    appRecheck: (...args) => unwrap(wire.appRecheck!(...args)),
    appRuntimeStatus: (...args) => unwrap(wire.appRuntimeStatus!(...args)),
    appRuntimeChange: (...args) => unwrap(wire.appRuntimeChange!(...args)),
    appUpdateConfig: (...args) => unwrap(wire.appUpdateConfig!(...args)),
    appRollback: (...args) => unwrap(wire.appRollback!(...args)),
    appDeleteWithOptions: (...args) => unwrap(wire.appDeleteWithOptions!(...args)),
    appSearchUsers: (...args) => unwrap(wire.appSearchUsers!(...args)),
    appUpdateAdmin: (...args) => unwrap(wire.appUpdateAdmin!(...args)),
    appCreateVolumeBackup: (...args) => unwrap(wire.appCreateVolumeBackup!(...args)),
    appVolumeBackupsList: (...args) => unwrap(wire.appVolumeBackupsList!(...args)),
    appSaveVolumeBackupDownload: (...args) => unwrap(wire.appSaveVolumeBackupDownload!(...args)),
    appDeleteVolumeBackup: (...args) => unwrap(wire.appDeleteVolumeBackup!(...args)),
    appDownload: (...args) => unwrap(wire.appDownload!(...args)),
    appSaveDownload: (...args) => unwrap(wire.appSaveDownload(...args)),
    appClearLocalCache: () => unwrap(wire.appClearLocalCache!()),
    state: () => unwrap(wire.state()),
    watchState: createWatchState(ctx.remote, signal => wire.watchState(signal)),
    startLogin: () => unwrap(wire.startLogin()),
    startLoginEmbedded: () => unwrap(wire.startLoginEmbedded!()),
    cancelLogin: () => unwrap(wire.cancelLogin()),
    retryRestore: () => unwrap(wire.retryRestore!()),
    logout: () => unwrap(wire.logout()),
    syncSession: () => unwrap(wire.syncSession()),
    switchTenant: tenant => unwrap(wire.switchTenant(tenant)),
    listKnowledgeBases: q => unwrap(wire.listKnowledgeBases(q)),
    listSkillsCatalog: q => unwrap(wire.listSkillsCatalog(q)),
    installSkill: (...args) => unwrap(wire.installSkill(...args)),
    setSkillEnabled: (...args) => unwrap(wire.setSkillEnabled(...args)),
    uninstallSkill: (...args) => unwrap(wire.uninstallSkill(...args)),
    setPinnedKnowledgeScope: (...args) => unwrap(wire.setPinnedKnowledgeScope(...args)),
    searchKnowledge: (...args) => unwrap(wire.searchKnowledge(...args)),
    readKnowledgeDocument: (...args) => unwrap(wire.readKnowledgeDocument(...args)),
    getKnowledgePreviewInfo: (...args) => unwrap(wire.getKnowledgePreviewInfo!(...args)),
    openKnowledgeNative: (...args) => unwrap(wire.openKnowledgeNative!(...args)),
    mountMcpService: (...args) => unwrap(wire.mountMcpService(...args)),
    unmountMcpService: (...args) => unwrap(wire.unmountMcpService(...args)),
    listMcpServices: () => unwrap(wire.listMcpServices()),
    invokeMcpTool: (...args) => unwrap(wire.invokeMcpTool(...args)),
    decideDebugInvocation: (...args) => unwrap(wire.decideDebugInvocation(...args)),
    getGuideImage: (...args) => unwrap(wire.getGuideImage!(...args)),
    checkPluginUpdate: () => unwrap(wire.checkPluginUpdate!()),
  }
  ctx.inject(['inputTriggers'], child => registerMentions(child, api))
  ctx.inject(['uiConversation'], child => {
    child.uiConversation.userText.register(knowledgeReferenceRule)
    child.uiConversation.userText.register(mcpReferenceRule)
  })
  let openPluginDetail: (() => void) | undefined
  ctx.inject(['pluginNavigation'], child => {
    openPluginDetail = () => child.pluginNavigation.openBundle('dsh-plugin-opc')
    return () => { openPluginDetail = undefined }
  })
  const onOpenPluginDetail = () => {
    if (!openPluginDetail) return false
    openPluginDetail()
    return true
  }
  const isWorkOpcHost = Boolean((globalThis as { __WORKOPC_OWNED_LAUNCHER__?: boolean }).__WORKOPC_OWNED_LAUNCHER__)
  ctx.effect(() => ctx.slots.inject('shell.overlay' as never, () => ctx.slots.register({
    name: 'shell.overlay' as never,
    id: 'opc-force-login-gate',
  }, (() => (
    <LocaleProvider>
      <OpcForceLoginGate api={api} isWorkOpcHost={isWorkOpcHost} />
    </LocaleProvider>
  )) as never)))
  if (isWorkOpcHost) {
    ctx.effect(() => ctx.slots.inject('settings.launcher' as never, () => ctx.slots.register({
      name: 'settings.launcher' as never,
      inject: () => ({ api }),
    }, ((props: OpcAccountLauncherProps) => (
      <LocaleProvider>
        <OpcAccountLauncher {...props} />
      </LocaleProvider>
    )) as never)))
  }
  const prepareAnalysisNavigation = registerAnalysisNavigation(ctx, api)
  ctx.effect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {}
    const onOpenLink = (event: Event) => {
      const detail = (event as CustomEvent<{ url?: unknown; sessionId?: unknown }>).detail
      if (!detail || typeof detail.url !== 'string') return
      const target = parseWorkopcKnowledgeLink(detail.url)
      if (!target) return
      const sidebar = ctx.get('sidebarRight')
      if (!sidebar) return
      sidebar.openTab(workbenchKind, {
        params: {
          opcPage: 'knowledge',
          knowledgeId: target.knowledgeId,
          ...(target.tenantId ? { tenantId: target.tenantId } : {}),
          ...(target.knowledgeBaseId ? { knowledgeBaseId: target.knowledgeBaseId } : {}),
        },
      })
    }
    window.addEventListener('workopc:open-link', onOpenLink)
    return () => { window.removeEventListener('workopc:open-link', onOpenLink) }
  }, 'opc: knowledge reference link listener')
  void api.opcConfigGet?.().then(raw => {
    const cfg = JSON.parse(raw) as { workbench_name?: string }
    if (cfg.workbench_name) setWorkbenchName(cfg.workbench_name)
  }).catch(() => {})
  const id = 'dsh-plugin-opc/workbench'
  const mainPanelId = 'opc-workbench' as MainPanelId
  const getTitle = () => getWorkbenchName()
  const getDesc = () => translate(getActiveClientLocale(), "workbench.knowledgeBasesSkillsMcpAndApps")
  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: mainPanelId,
  }, () => (
    <LocaleProvider>
      <Panel
        api={api}
        sessionId={OPC_MAIN_PANEL_SESSION_ID}
        prepareAnalysisNavigation={prepareAnalysisNavigation}
        onOpenPluginDetail={onOpenPluginDetail}
      />
    </LocaleProvider>
  ))))
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => {
    const register = () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: mainPanelId,
      order: 5,
      label: getTitle(),
    }, () => <OpcIcon />)
    let unregister = register()
    const unsubscribe = subscribeWorkbenchName(() => {
      unregister()
      unregister = register()
    })
    return () => {
      unsubscribe()
      unregister()
    }
  }))
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id, kind: workbenchKind, priority: 'extension', title: getTitle,
    guide: [{ id: workbenchKind, order: 10, icon: OpcIcon, title: getTitle, description: getDesc }],
  }))
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: id }, WorkbenchTabTitle,
  )))
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab', key: id,
    inject: sessionId => ({ api, sessionId: String(sessionId), prepareAnalysisNavigation, onOpenPluginDetail }),
  }, WorkbenchBody)))
  for (const { kind } of modules) {
    const legacyId = `dsh-plugin-opc/${kind}`
    ctx.effect(() => ctx.sidebarRightTabs.register({
      id: legacyId, kind: `opc-${kind}`, priority: 'extension', title: () => getModuleLabel(kind, getActiveClientLocale()),
    }))
    ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
      name: 'sidebar.right.pane.tab', key: legacyId, inject: () => ({ legacyPage: kind }),
    }, LegacyModule)))
  }
}
