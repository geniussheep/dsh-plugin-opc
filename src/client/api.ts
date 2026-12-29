import type { DeploymentAttemptProgress } from '../deployment-attempt.ts'

/** JSON business payloads use the same public methods as the Host Remote service. */
export interface AppModelGroup {
  id: string
  name: string
  models: readonly { id: string; name: string; is_default?: boolean; reasoning?: { efforts: readonly { id: string; name: string }[] } }[]
}
export interface AppConfigItem {
  key: string
  value: string
  effective_value?: string
  app_default?: string
  original_value?: string
  description?: string
  required?: boolean
  secret?: boolean
  has_value?: boolean
  has_original_value?: boolean
  needs_user_input?: boolean
  is_example_source?: boolean
  is_custom?: boolean
  local_connection_confirmed?: boolean
  value_source?: string
  source_label?: string
  resource_id?: string
  resource_key?: string
}

export interface ResourceSummary {
  id: string
  name: string
  type: string
  description: string
  is_default?: boolean
  env_keys: string[]
  env_preview?: Record<string, string>
}

export interface AppStorageMountDetail {
  name: string
  container_path: string
  relative_path?: string
  purpose?: string
  kind?: string
  volume_name?: string
  host_path?: string
  storage_backend?: string
  storage_location?: string
  resource_id?: string
  seed_files_count?: number
  size_bytes?: number
  size_human?: string
  file_count?: number
  sample_files?: string[]
  status?: string
  seed_protected?: boolean
}

export interface AppStorageOverview {
  source?: 'local' | 'swarm'
  object_storage?: { resource_id: string; bucket: string }
  app_slug: string
  app_name: string
  app_status: string
  mounts_count: number
  total_bytes: number
  total_human: string
  total_files: number
  mounts: AppStorageMountDetail[]
}

export interface AppResourceOverview {
  app_slug: string
  app_name: string
  app_status: string
  available: boolean
  message?: string
  replicas_running: number
  replicas_desired: number
  cpu_percent: number
  online_cpus: number
  cpu_limit_cores: number
  memory_usage_bytes: number
  memory_limit_bytes: number
  host_memory_bytes: number
  memory_percent: number
  container_rw_bytes: number
  container_rootfs_bytes: number
  persistent_bytes: number
  persistent_mounts: number
  persistent_files: number
  server_total_bytes: number
  server_used_bytes: number
  server_available_bytes: number
  network_rx_bytes: number
  network_tx_bytes: number
  block_read_bytes: number
  block_write_bytes: number
  pids: number
  restart_count: number
  started_at?: string
  node_hostname?: string
  collected_at: string
}

export interface AppVolumeBackupMount {
  container_path: string
  archive_path: string
  file_count: number
  size_bytes: number
  size_human: string
}

export interface AppVolumeBackupItem {
  id: string
  app_slug: string
  app_name: string
  app_version: number
  owner_id: string
  filename: string
  size_bytes: number
  size_human: string
  file_count: number
  sha256: string
  status: string
  app_deleted: boolean
  downloaded: boolean
  downloaded_at?: string
  expires_at: string
  remain_days: number
  created_at: string
  mounts: AppVolumeBackupMount[]
}

export interface AppVersionItem {
  config_revision?: string
  id: string
  app_id: string
  slug: string
  version: number
  version_note?: string
  source_job_id?: string
  artifact_hash?: string
  caprover_version?: number
  caprover_image_name?: string
  container_port: number
  app_config?: AppConfigItem[]
  resource_ids?: string[]
  apis_summary?: { id: string; method: string; path: string; purpose?: string; effect?: string }[]
  pages_summary?: { path: string; purpose?: string }[]
  artifact_bucket?: string
  artifact_prefix?: string
  has_app_tar?: boolean
  app_tar_key?: string
  app_tar_size?: number
  dockerfile_key?: string
  manifest_key?: string
  download_urls?: Record<string, string>
  status: string
  is_active: boolean
  deployed_by?: string
  created_at: string
}

export interface AppAdminSummary {
  user_id: string
  username: string
  email?: string
  owner_id?: string
  is_creator: boolean
}

export interface AppDirectoryUser {
  id: string
  username: string
  email?: string
  wecom_active?: boolean
}

export interface DeployedApp {
  resource_recovery?: boolean
  recoverable_databases?: string[]
  can_manage?: boolean
  can_delete?: boolean
  can_manage_admins?: boolean
  admins?: AppAdminSummary[]
  id?: string
  name: string
  slug: string
  description?: string
  language?: string
  runtime_version?: string
  dockerfile_content?: string
  app_url: string
  container_port?: number
  status: 'building' | 'running' | 'failed' | 'unhealthy' | string
  current_version?: number
  app_config?: AppConfigItem[]
  resource_ids?: string[]
  storage_mounts?: AppStorageMountDetail[]
  config_fingerprint?: string
  build_log?: string
  error_message?: string
  created_by?: string
  created_at?: string
  updated_at?: string
}

export interface AppDeploymentStartupCheck {
  target_running: boolean
  domain_reachable: boolean
  active_version: number
  active_version_running: boolean
}

export interface SourceDriftReport {
  status: 'clean' | 'drifted' | 'missing' | 'not_applicable'
  changed: boolean
  sourceExists: boolean
  sourceRoot: string
  added: string[]
  modified: string[]
  removed: string[]
  totalChanges: number
}

export interface AppDeliveryJob {
  activityAt?: number
  retryAppId?: string
  deploymentProgress?: DeploymentAttemptProgress
  deploymentCheck?: 'domain'
  archivedRevision?: string
  assessmentPending?: boolean
  assessment?: { phase: 'build' | 'runtime'; outcome: 'passed' | 'failed'; report: string; evidence: string[] }
  id: string
  sourcePath?: string
  pendingSourceSync?: boolean
  sourceSync?: {
    revision: string
    sourceRoot: string
    files: string[]
    syncedAt: number
    proposalHash?: string
    undone?: boolean
    undoneAt?: number
  }
  sourceSyncConflicts?: string[]
  sourceSyncDisabled?: boolean
  sourceDrift?: SourceDriftReport
  requestId?: string
  startupCheck?: AppDeploymentStartupCheck
  analysisSessionId?: string
  analysisChatActive?: boolean
  analysisChatStarting?: boolean
  deploymentReviewPending?: boolean
  slug: string
  name: string
  description?: string
  port?: number
  portAuto?: boolean
  status: string
  url: string
  events: string[]
  error?: string
  superseded?: boolean
  upgrade?: boolean
  versionNote?: string
  model?: string
  reasoning_effort?: string
  revision_count?: number
  revisionCount?: number
  analysis_mode?: 'analysis' | 'repair' | string
  analysisMode?: 'analysis' | 'repair'
  analysis_failure?: string
  failureStage?: 'import' | 'analysis' | 'preparation' | 'deployment' | 'verification'
  failedRevision?: string
  conversation?: { role: string; text: string; revision?: number }[]
  proposalHash?: string
  artifactHash?: string
  version?: number
  published?: boolean
  pagesVerified?: boolean
  pages_verified?: boolean
  resources?: ResourceSummary[]
  artifacts?: Record<string, string>
  runtime_configs?: AppConfigItem[]
  preparationChecks?: { label: string; status: string; detail: string }[]
  configuration_problems?: { key: string; reason: string }[]
  discoveryReport?: NonNullable<AppDeliveryJob['proposal']>['discovery_report']
  transformationReport?: NonNullable<AppDeliveryJob['proposal']>['transformation_report']
  verification?: { status: string; checks: { operation: string; status?: number; passed: boolean }[]; pages_verified: boolean; detail?: string; skill_enabled?: boolean }
  proposal?: {
    readiness?: { outcome: 'ready' | 'blocked'; reason: string }
    delivery_format?: number
    summary: string
    issues?: { id?: string; evidence?: unknown; impact?: string; recommendation?: string; severity?: string; title?: string; detail?: string; resolution?: string }[]
    unresolved?: unknown[]
    decisions?: { id: string; question: string; impact?: string; options: (string | { id: string; label: string; recommended?: boolean })[]; default?: string }[]
    changes?: { id?: string; path: string; reason: string; group?: string; diff?: string }[]
    discovery_report?: Record<string, any>
    transformation_report?: Record<string, any>
    four_step_report?: Record<string, any>
    contract?: {
      data_plan?: {
        strategy: 'initialize' | 'reuse' | 'postgres_copy'
        summary: string
        recovery: string
        source_resource_id?: string
        rehearsal_resource_id?: string
        target_resource_id?: string
        migration_files?: string[]
      }
      description?: string
      runtime?: { language?: string; version?: string; port?: number }
      build_inputs?: { arg: string; key: string; evidence: string[] }[]
      health?: { path?: string; status?: number; json_contains?: Record<string, unknown> }
      configs?: { key: string; default?: string; app_default?: string; value_plan?: { kind: string }; description?: string; secret?: boolean; required?: boolean; has_original_value?: boolean; source?: { path: string; keys: (string | number)[] } }[]
      resources?: { id?: string; type?: string; purpose?: string; env?: string[]; current_hint?: string }[]
      storage_mounts?: AppStorageMountDetail[]
      verification_credential_fields?: { key: string; kind: 'username' | 'password' | 'session' }[]
      verification?: { cases?: { operation: string; status?: number; params?: Record<string, unknown>; body?: unknown; json_contains?: unknown }[] }
      apis?: { id: string; purpose: string; method: string; path: string; effect?: string; auth?: { type?: string; env?: string; header?: string } }[]
      pages?: { path: string; purpose: string; actions?: string[] }[]
    }
  }
}

export interface OpcPlatformConfig {
  platform_base: string
  app_domain_root: string
  app_default_port: number
  workbench_name?: string
  default_platform_base: string
  default_app_domain_root: string
  default_app_default_port?: number
  default_workbench_name?: string
  effective_app_domain_root: string
  platform_base_changed?: boolean
}

export interface OpcConnectionTestResult {
  ok: boolean
  status_code?: number
  latency_ms?: number
  error?: string
}

export interface OpcApi {
  opcConfigGet?(): Promise<string>
  opcConfigUpdate?(payloadJson: string): Promise<string>
  opcConfigReset?(): Promise<string>
  opcConfigTest?(url: string): Promise<string>
  appCatalog(context: string): Promise<string>
  appList(context: string): Promise<string>
  appJob?(id: string, context: string): Promise<string>
  appJobByAnalysisSession?(sessionId: string, context: string): Promise<string>
  appCheckSlug?(slug: string, context: string): Promise<string>
  appOpcConfig?(context: string): Promise<string>
  appPickSourceFolder?(context: string): Promise<string>
  appModels(context: string): Promise<string>
  appCreate(input: string, session: string, context: string): Promise<string>
  appAnalyze(id: string, feedback: string, session: string, context: string): Promise<string>
  appAnalyzeWithMode?(id: string, feedback: string, session: string, mode: string, context: string): Promise<string>
  appCheckSourceDrift?(id: string, context: string): Promise<string>
  appAnalyzeWithOptions?(id: string, feedback: string, session: string, optionsJson: string, context: string): Promise<string>
  appPrepare(id: string, hash: string, context: string): Promise<string>
  appPrepareWithOptions?(id: string, hash: string, optionsJson: string, context: string): Promise<string>
  appUndoSourceSync?(id: string, optionsJson: string, context: string): Promise<string>
  appReopenReview?(id: string, context: string): Promise<string>
  appReopenDeployment(id: string, context: string): Promise<string>
  appCancelDeployment?(id: string, requestId: string, context: string): Promise<string>
  appCancelAnalysis?(id: string, context: string): Promise<void>
  appConfigDraft?(id: string, context: string): Promise<string>
  appSaveConfigDraft?(id: string, body: string, context: string): Promise<void>
  appLocalArtifact?(id: string, filename: string, context: string): Promise<string>
  appSaveLocalArtifact?(id: string, filename: string, context: string): Promise<string>
  appHandoff?(id: string, context: string): Promise<string>
  appConfirmDeployment(id: string, input: string, context: string): Promise<string>
  appPublish(id: string, confirmation: string, context: string): Promise<string>
  appVerify(id: string, context: string): Promise<string>
  appVerifyWithOptions?(id: string, optionsJson: string, context: string): Promise<string>
  appResources(context: string): Promise<string>
  appDetails(slug: string, context: string): Promise<string>
  appVersions?(slug: string, context: string): Promise<string>
  appLogs?(slug: string, context: string): Promise<string>
  appDeploymentLogs?(id: string, context: string): Promise<string>
  appDownload?(slug: string, selection: string, context: string): Promise<string>
  appSaveDownload(slug: string, selection: string, context: string): Promise<string>
  appClearLocalCache?(): Promise<string>
  appStorage?(slug: string, context: string): Promise<string>
  appMetrics?(slug: string, context: string): Promise<string>
  appRecheck?(slug: string, context: string): Promise<string>
  appRuntimeStatus?(slug: string, context: string): Promise<string>
  appRuntimeChange?(slug: string, commandJson: string, context: string): Promise<string>
  appUpdateConfig?(slug: string, bodyJson: string, context: string): Promise<string>
  appRollback?(slug: string, payloadJson: string, context: string): Promise<string>
  appDeleteWithOptions?(slug: string, optionsJson: string, context: string): Promise<string>
  appSearchUsers?(keyword: string, context: string): Promise<string>
  appUpdateAdmin?(slug: string, payloadJson: string, context: string): Promise<string>
  appCreateVolumeBackup?(slug: string, context: string): Promise<string>
  appVolumeBackupsList?(context: string): Promise<string>
  appSaveVolumeBackupDownload?(id: string, filename: string, context: string): Promise<string>
  appDeleteVolumeBackup?(id: string, context: string): Promise<string>
  state(): Promise<string>
  watchState(signal: AbortSignal): AsyncIterable<string>
  startLogin(): Promise<string>
  startLoginEmbedded?(): Promise<string>
  cancelLogin(): Promise<void>
  retryRestore?(): Promise<void>
  logout(): Promise<void>
  syncSession(): Promise<void>
  switchTenant(tenant: string): Promise<void>
  listKnowledgeBases(q: string): Promise<string>
  listSkillsCatalog(q: string): Promise<string>
  installSkill(id: string, sha: string, contextId: string, tenantId: string): Promise<void>
  setSkillEnabled(id: string, enabled: boolean, contextId: string, tenantId: string): Promise<void>
  uninstallSkill(id: string, contextId: string, tenantId: string): Promise<void>
  setPinnedKnowledgeScope(session: string, kb: string | null, context: string, tenantId: string): Promise<void>
  searchKnowledge(session: string, query: string, kb: string, context: string, tenantId: string): Promise<string>
  readKnowledgeDocument(session: string, id: string, context: string, tenantId: string): Promise<string>
  getKnowledgePreviewInfo?(session: string, id: string, context: string, tenantId: string): Promise<string>
  openKnowledgeNative?(session: string, id: string, context: string, tenantId: string): Promise<string>
  invokeMcpTool(service: string, tool: string, argumentsJson: string, contextId: string, tenantId: string): Promise<string>
  decideDebugInvocation(id: string, allowed: boolean, contextId: string): Promise<void>
  mountMcpService(service: string, context: string, tenantId: string): Promise<void>
  unmountMcpService(service: string, context: string): Promise<void>
  listMcpServices(): Promise<string>
  getGuideImage?(imageName: string): Promise<string>
  checkPluginUpdate?(): Promise<string>
}
export interface AuthState {
  pinnedScopes?: Record<string, string>
  pinnedScopeDetails?: Record<string, { tenantId: string; knowledgeBaseId: string }>
  mcpConnections?: Record<string, { state: string; toolCount: number }>
  knowledgeMentionScopeVersion?: number
  mountAvailable?: boolean
  mountedServices?: string[]
  approvals?: { id: string; contextId: string; serviceId: string; toolName: string; arguments: Record<string, unknown> }[]
  signedIn: boolean
  authStatus?: 'restoring' | 'signed_in' | 'signed_out' | 'restore_failed'
  requireLogin?: boolean
  loginInProgress: boolean
  loginAuthorizeUrl?: string
  loginError?: { code: string; message: string }
  restoreError?: { code: string; message: string }
  lastSignOutReason?: { code: string; message: string; at: string }
  hostClientName?: 'WorkOPC' | 'DeepSeek Harness'
  opcConfig?: { platformBaseUrl: string; appDomainRoot: string; rawAppDomainRoot?: string; defaultPort: number; workbenchName?: string }
  context: null | { subject: string; tenant: string; spaces: string[]; contextId: string; applicationContextId?: string; displayName?: string; email?: string; spacesDetail?: { id: string; name: string }[] }
}
export interface Resource { name: string; description?: string; tenant_id: string; tenant_name?: string; source_tenant_id?: string; source_tenant_name?: string; permission?: string; knowledge_base_id?: string; catalog_id?: string; version?: string; bundle_sha256?: string; availability: string; installed?: { enabled: boolean; active_sha256: string } }
