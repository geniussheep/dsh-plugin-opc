export function buildDetailRepairFeedback(input: {
  failure?: string
  runtimeLog?: string
  buildLog?: string
}): string {
  const parts: string[] = []
  const summary = input.failure?.trim() || '应用容器未持续运行，启动或部署异常。'
  parts.push(summary)
  const runtimeTail = input.runtimeLog?.trim().slice(-3000)
  if (runtimeTail) {
    parts.push(`最近容器运行日志：\n${runtimeTail}`)
  }
  const buildTail = input.buildLog?.trim().slice(-2000)
  if (buildTail && (!runtimeTail || buildTail !== runtimeTail)) {
    parts.push(`最近构建/部署日志：\n${buildTail}`)
  }
  parts.push('请根据以上报错与日志定位根因，最小化修复启动、依赖或配置问题，保留已确认的数据库、挂载和凭据，提交修正方案后等待用户核对发布。')
  return parts.join('\n\n')
}

export function resolveFallbackModelSelection(
  jobModel?: { provider?: string; model?: string; reasoningEffort?: string },
  modelGroups: readonly { id: string; models: readonly { id: string; is_default?: boolean }[] }[] = [],
): { provider: string; model: string; reasoningEffort?: string } | undefined {
  if (jobModel?.provider && jobModel?.model) {
    return {
      provider: jobModel.provider,
      model: jobModel.model,
      ...(jobModel.reasoningEffort ? { reasoningEffort: jobModel.reasoningEffort } : {}),
    }
  }
  const enterpriseGroup = modelGroups.find(item => item.id === 'opc-benlai-ai' && item.models.length > 0)
  const targetGroup = enterpriseGroup ?? modelGroups.find(item => item.models.length > 0)
  if (!targetGroup) return undefined
  const preferred = targetGroup.models.find(item => item.is_default === true) ?? targetGroup.models[0]
  return preferred ? { provider: targetGroup.id, model: preferred.id } : undefined
}

export { detectRuntimeLogFailure } from '../runtime-log-failure.ts'
