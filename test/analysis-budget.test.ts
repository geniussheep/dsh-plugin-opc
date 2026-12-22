import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  ANALYSIS_MAX_TIMEOUT_MS,
  ANALYSIS_PROGRESS_EXTENSION_MS,
  ANALYSIS_SOFT_NUDGE_MS,
  ANALYSIS_SOFT_NUDGE_STEPS,
  ANALYSIS_TIMEOUT_MS,
  ANALYSIS_URGENT_NUDGE_MS,
  ANALYSIS_URGENT_NUDGE_STEPS,
  AnalysisBudget,
  createDeliveryToolGuard,
  hasUsableSessionCwd,
  needsFallbackRuntimeLogs,
  resolveDefaultDeliveryModel,
  resolveFreshAgentOptions,
  resolvePersistentSessionCwd,
  scheduleAnalysisInject,
} from '../src/host/analysis-budget.ts'
import { DELIVERY_DRAFT_RETENTION_MS } from '../src/delivery-conversation.ts'
import { buildDetailRepairFeedback, detectRuntimeLogFailure, resolveFallbackModelSelection } from '../src/client/detail-repair.ts'
import { attachAppAgent } from '../src/host/app-agent.ts'
import type { AppDelivery } from '../src/host/app-delivery.ts'

test('AnalysisBudget triggers soft and urgent convergence nudges at step and time thresholds', () => {
  const start = 1_000_000
  const budget = new AnalysisBudget({ startedAt: start })

  assert.equal(budget.initialTimeoutMs(), ANALYSIS_TIMEOUT_MS)
  assert.equal(budget.deadlineAt, start + ANALYSIS_TIMEOUT_MS)

  for (let i = 1; i < ANALYSIS_SOFT_NUDGE_STEPS; i++) {
    assert.equal(budget.onStep(start + i * 1000), undefined)
  }

  const soft = budget.onStep(start + ANALYSIS_SOFT_NUDGE_STEPS * 1000)
  assert.ok(soft)
  assert.equal(soft.level, 'soft')
  assert.match(soft.message, /opc_delivery_draft/)
  assert.equal(budget.onStep(start + (ANALYSIS_SOFT_NUDGE_STEPS + 1) * 1000), undefined)

  const urgent = budget.onStep(start + ANALYSIS_URGENT_NUDGE_MS)
  assert.ok(urgent)
  assert.equal(urgent.level, 'urgent')
  assert.match(urgent.message, /opc_delivery_submit_draft/)
  assert.equal(budget.onStep(start + ANALYSIS_URGENT_NUDGE_MS + 1000), undefined)
})

test('AnalysisBudget triggers soft nudge by elapsed time and suppresses nudges after draft or submit', () => {
  const start = 2_000_000
  const byTime = new AnalysisBudget({ startedAt: start })
  const soft = byTime.onStep(start + ANALYSIS_SOFT_NUDGE_MS)
  assert.equal(soft?.level, 'soft')

  const withDraft = new AnalysisBudget({ startedAt: start })
  withDraft.markDraftSaved()
  assert.equal(withDraft.onStep(start + ANALYSIS_SOFT_NUDGE_MS), undefined)
  for (let i = 0; i < ANALYSIS_URGENT_NUDGE_STEPS; i++) {
    const res = withDraft.onStep(start + 1000)
    if (i === ANALYSIS_URGENT_NUDGE_STEPS - 2) {
      assert.equal(res?.level, 'urgent')
    }
  }

  const submitted = new AnalysisBudget({ startedAt: start })
  submitted.markSubmitted()
  assert.equal(submitted.onStep(start + ANALYSIS_URGENT_NUDGE_MS + 60_000), undefined)

  const assessment = new AnalysisBudget({ startedAt: start, assessment: true })
  assert.equal(assessment.onStep(start + ANALYSIS_URGENT_NUDGE_MS + 60_000), undefined)
})

test('AnalysisBudget extends deadline on valid progress up to hard ceiling without shrinking', () => {
  const start = 3_000_000
  const budget = new AnalysisBudget({ startedAt: start })

  const earlyExt = budget.extendOnProgress(start + 2 * 60_000)
  assert.equal(earlyExt, undefined)
  assert.equal(budget.deadlineAt, start + ANALYSIS_TIMEOUT_MS)

  const t1 = start + 12 * 60_000
  const ext1 = budget.extendOnProgress(t1)
  assert.equal(ext1, ANALYSIS_PROGRESS_EXTENSION_MS)
  assert.equal(budget.deadlineAt, t1 + ANALYSIS_PROGRESS_EXTENSION_MS)

  const t2 = start + 25 * 60_000
  const ext2 = budget.extendOnProgress(t2)
  assert.equal(budget.deadlineAt, start + ANALYSIS_MAX_TIMEOUT_MS)
  assert.equal(ext2, start + ANALYSIS_MAX_TIMEOUT_MS - t2)

  const t3 = start + ANALYSIS_MAX_TIMEOUT_MS + 1000
  assert.equal(budget.extendOnProgress(t3), undefined)
})

test('SKILL.md and UPDATE.md discourage repeated code-runner scans and require early draft staging', () => {
  const skill = readFileSync(fileURLToPath(new URL('../runtime/app_delivery/SKILL.md', import.meta.url)), 'utf8')
  const update = readFileSync(fileURLToPath(new URL('../runtime/app_delivery/UPDATE.md', import.meta.url)), 'utf8')
  for (const doc of [skill, update]) {
    assert.match(doc, /opc_delivery_draft/)
    assert.match(doc, /脚本|代码执行/)
  }
})

test('deployment prompts send startup credentials to runtime configuration, without requiring a login account in chat', () => {
  const firstDeploy = readFileSync(fileURLToPath(new URL('../runtime/app_delivery/SKILL.md', import.meta.url)), 'utf8')
  const common = readFileSync(fileURLToPath(new URL('../runtime/app_delivery/references/delivery-files.md', import.meta.url)), 'utf8')
  assert.match(firstDeploy, /使用应用原有的登录和开户流程/)
  assert.match(common, /第 3 步运行配置.*填写/)
  assert.doesNotMatch(common, /请设置一个首次登录后台用的管理员密码/)
})

test('AnalysisBudget emits tool-guard nudges on unexpected non-delivery tools like cua_run_code', () => {
  const budget = new AnalysisBudget({ startedAt: 4_000_000 })
  assert.equal(budget.onUnexpectedToolCall('opc_delivery_inspect'), undefined)
  assert.equal(budget.onUnexpectedToolCall('opc_delivery_draft'), undefined)
  assert.equal(budget.onUnexpectedToolCall('run_code'), undefined)

  const first = budget.onUnexpectedToolCall('cua_run_code')
  assert.equal(first?.level, 'soft')
  assert.match(first?.message ?? '', /cua_run_code/)
  assert.match(first?.message ?? '', /opc_delivery_inspect/)

  assert.equal(budget.onUnexpectedToolCall('cua_run_code'), undefined)

  const third = budget.onUnexpectedToolCall('cua_run_code')
  assert.equal(third?.level, 'urgent')
  assert.match(third?.message ?? '', /opc_delivery_draft/)

  assert.equal(budget.onUnexpectedToolCall('cua_run_code'), undefined)

  const assessmentBudget = new AnalysisBudget({ startedAt: 4_000_000, assessment: true })
  assert.equal(assessmentBudget.onUnexpectedToolCall('cua_run_code'), undefined)

  const submittedBudget = new AnalysisBudget({ startedAt: 4_000_000 })
  submittedBudget.markSubmitted()
  assert.equal(submittedBudget.onUnexpectedToolCall('cua_run_code'), undefined)
})

test('scheduleAnalysisInject defers injection past synchronous session append to avoid reentrancy errors', async () => {
  let appending = true
  const injected: string[] = []
  scheduleAnalysisInject(
    () => true,
    () => {
      if (appending) throw new Error('session append cannot reenter while another append is being published')
      injected.push('nudge-1')
    },
  )
  assert.deepEqual(injected, [])
  appending = false
  await Promise.resolve()
  assert.deepEqual(injected, ['nudge-1'])

  let active = true
  scheduleAnalysisInject(
    () => active,
    () => { injected.push('should-skip') },
  )
  active = false
  await Promise.resolve()
  assert.deepEqual(injected, ['nudge-1'])
})

test('opc_delivery_inspect schema does not expose include_ignored bypass to the model', () => {
  const src = readFileSync(fileURLToPath(new URL('../src/host/app-agent.ts', import.meta.url)), 'utf8')
  assert.equal(src.includes('include_ignored'), false)
})

test('createDeliveryToolGuard blocks cua_run_code during active delivery rounds and allows all tools outside', () => {
  let allowed: ReadonlySet<string> | undefined = undefined
  const guard = createDeliveryToolGuard(() => allowed)
  assert.equal(guard({ name: 'cua_run_code' }), undefined)

  allowed = new Set(['opc_delivery_inspect', 'opc_delivery_draft', 'opc_delivery_submit'])
  assert.equal(guard({ name: 'opc_delivery_inspect' }), undefined)
  assert.equal(guard({ name: 'run_code' }), undefined)

  const cuaDenial = guard({ name: 'cua_run_code' })
  assert.equal(typeof cuaDenial, 'string')
  assert.match(cuaDenial ?? '', /cua_run_code/)
  assert.match(cuaDenial ?? '', /opc_delivery_inspect/)

  const bashDenial = guard({ name: 'bash' })
  assert.equal(typeof bashDenial, 'string')
  assert.match(bashDenial ?? '', /bash/)

  allowed = undefined
  assert.equal(guard({ name: 'cua_run_code' }), undefined)
})

test('app-agent registers tools.guard only on scoped session child context', () => {
  const src = readFileSync(fileURLToPath(new URL('../src/host/app-agent.ts', import.meta.url)), 'utf8')
  assert.equal(src.includes('child.tools.guard'), true)
  assert.equal(src.includes('ctx.tools.guard'), false)
})

test('DELIVERY_DRAFT_RETENTION_MS retains local drafts for 7 days', () => {
  assert.equal(DELIVERY_DRAFT_RETENTION_MS, 7 * 24 * 3_600_000)
})

test('hasUsableSessionCwd and resolvePersistentSessionCwd prevent missing working-directory errors', () => {
  assert.equal(hasUsableSessionCwd(undefined, () => false), true)
  assert.equal(hasUsableSessionCwd({ session: { header: {} } }, () => false), true)
  assert.equal(hasUsableSessionCwd({ session: { header: { cwd: '/missing/job-dir' } } }, () => false), false)
  assert.equal(hasUsableSessionCwd({ session: { header: { cwd: '/existing/dir' } } }, p => p === '/existing/dir'), true)
  assert.equal(resolvePersistentSessionCwd('/home/.workopc/opc/apps/scope1/job-uuid'), '/home/.workopc/opc/apps/scope1')
  assert.equal(resolvePersistentSessionCwd(undefined), undefined)
})

test('buildDetailRepairFeedback includes failure summary and runtime/build log excerpts', () => {
  const feedback = buildDetailRepairFeedback({
    failure: 'BeanCreationException: Error creating bean',
    runtimeLog: 'line-a\n' + 'x'.repeat(3500) + '\nTAIL_RUNTIME_ERR',
    buildLog: 'step 1\nBUILD_ERR_LINE',
  })
  assert.match(feedback, /BeanCreationException/)
  assert.match(feedback, /TAIL_RUNTIME_ERR/)
  assert.match(feedback, /BUILD_ERR_LINE/)
  assert.match(feedback, /定位根因/)
})

test('resolveFreshAgentOptions preserves model selection when auto-creating a replacement session', () => {
  assert.deepEqual(
    resolveFreshAgentOptions({ provider: 'p1', model: 'm1' }, { provider: 'p2', model: 'm2' }),
    { provider: 'p1', model: 'm1' },
  )
  assert.deepEqual(
    resolveFreshAgentOptions(undefined, { provider: 'benlai', model: 'glm-5.4' }),
    { provider: 'benlai', model: 'glm-5.4' },
  )
  assert.deepEqual(
    resolveFreshAgentOptions(undefined, undefined, { provider: 'workbuddy', model: 'hy4flash-free', reasoningEffort: 'low' }),
    { provider: 'workbuddy', model: 'hy4flash-free', reasoningEffort: 'low' },
  )
  assert.equal(resolveFreshAgentOptions(undefined, undefined, undefined), undefined)
})

test('resolveFallbackModelSelection picks previous job model or first available group model', () => {
  assert.deepEqual(
    resolveFallbackModelSelection(
      { provider: 'benlai', model: 'glm-5.4', reasoningEffort: 'medium' },
      [{ id: 'other', models: [{ id: 'm1' }] }],
    ),
    { provider: 'benlai', model: 'glm-5.4', reasoningEffort: 'medium' },
  )
  assert.deepEqual(
    resolveFallbackModelSelection(undefined, [{ id: 'benlai', models: [{ id: 'auto' }, { id: 'glm' }] }]),
    { provider: 'benlai', model: 'auto' },
  )
  assert.deepEqual(
    resolveFallbackModelSelection(undefined, [
      { id: 'custom', models: [{ id: 'm1' }] },
      { id: 'opc-benlai-ai', models: [{ id: 'glm' }, { id: 'benlai-auto', is_default: true }] },
    ]),
    { provider: 'opc-benlai-ai', model: 'benlai-auto' },
  )
  assert.equal(resolveFallbackModelSelection(undefined, []), undefined)
})

test('resolveDefaultDeliveryModel follows enterprise default, enterprise first, host default, other provider, or undefined', () => {
  assert.deepEqual(
    resolveDefaultDeliveryModel({
      enterpriseDefault: { provider: 'opc-benlai-ai', model: 'benlai-auto' },
      hostDefault: { provider: 'openai', model: 'gpt-5' },
      availableGroups: [{ id: 'openai', models: [{ id: 'gpt-5' }] }],
    }),
    { provider: 'opc-benlai-ai', model: 'benlai-auto' },
  )
  assert.deepEqual(
    resolveDefaultDeliveryModel({
      availableGroups: [
        { id: 'openai', models: [{ id: 'gpt-5' }] },
        { id: 'opc-benlai-ai', models: [{ id: 'company-first' }, { id: 'company-default', isDefault: true }] },
      ],
    }),
    { provider: 'opc-benlai-ai', model: 'company-default' },
  )
  assert.deepEqual(
    resolveDefaultDeliveryModel({
      availableGroups: [
        { id: 'openai', models: [{ id: 'gpt-5' }] },
        { id: 'opc-benlai-ai', models: [{ id: 'company-first' }] },
      ],
    }),
    { provider: 'opc-benlai-ai', model: 'company-first' },
  )
  assert.deepEqual(
    resolveDefaultDeliveryModel({
      hostDefault: { provider: 'anthropic', model: 'claude-sonnet' },
      availableGroups: [{ id: 'openai', models: [{ id: 'gpt-5' }] }],
    }),
    { provider: 'anthropic', model: 'claude-sonnet' },
  )
  assert.deepEqual(
    resolveDefaultDeliveryModel({
      availableGroups: [{ id: 'openai', models: [{ id: 'gpt-5' }] }],
    }),
    { provider: 'openai', model: 'gpt-5' },
  )
  assert.equal(resolveDefaultDeliveryModel({ availableGroups: [] }), undefined)
})

test('detectRuntimeLogFailure detects Spring Boot, Node, Python, and Go startup crashes in runtime logs', () => {
  assert.equal(detectRuntimeLogFailure('Tomcat started on port 8080\nStarted HrApplication in 5.4 seconds'), undefined)
  assert.match(
    detectRuntimeLogFailure('o.s.b.w.e.tomcat.GracefulShutdown : Commencing graceful shutdown\norg.springframework.boot.loader.launch.JarLauncher.main\nShutdown completed') ?? '',
    /运行日志检测到启动或运行异常/,
  )
  assert.match(
    detectRuntimeLogFailure('org.springframework.boot.SpringApplication.lambda$callRunners\nBeanCreationException: Error creating bean') ?? '',
    /运行日志检测到启动或运行异常/,
  )
  assert.match(
    detectRuntimeLogFailure('Traceback (most recent call last):\nModuleNotFoundError: No module named "foo"') ?? '',
    /运行日志检测到启动或运行异常/,
  )
  assert.match(
    detectRuntimeLogFailure("Error: Cannot find module 'jszip'") ?? '',
    /运行日志检测到启动或运行异常/,
  )
  assert.equal(
    detectRuntimeLogFailure([
      'o.s.b.w.e.tomcat.GracefulShutdown : Commencing graceful shutdown',
      'o.s.b.w.e.tomcat.GracefulShutdown : Graceful shutdown complete',
      'Shutdown completed',
      'Standard Commons Logging discovery in action with spring-jcl',
      '  .   ____          _            __ _ _',
      ' :: Spring Boot ::                (v3.2.0)',
      'Tomcat started on port 8080',
      'Started HrApplication in 5.4 seconds',
    ].join('\n')),
    undefined,
  )
  assert.match(
    detectRuntimeLogFailure([
      ' :: Spring Boot ::                (v3.2.0)',
      'BeanCreationException: Error creating bean',
    ].join('\n')) ?? '',
    /运行日志检测到启动或运行异常/,
  )
})

test('attachAppAgent handles missing/busy session reuse and awaits enterprise default model on cold start', async () => {
  let selected: { provider: string; model: string } | undefined
  let agentState: { status: string; cwd: string } | undefined
  const delivery = {
    core: { auth: { contexts: { applicationContextId: 'ctx-1' } }, emit: () => {} },
    recordAnalysisReply: async () => '',
  } as unknown as AppDelivery
  const fakeCtx = {
    on: () => () => {},
    effect: () => () => {},
    get: () => undefined,
    agents: {
      get: () => agentState
        ? {
            status: agentState.status,
            ctx: {},
            session: { requestHeader: () => ({ meta: { cwd: agentState.cwd }, config: undefined }) },
            model: { current: () => selected, select: (next: { provider: string; model: string }) => { selected = next } },
          }
        : undefined,
    },
    llm: {
      listProviders: () => [],
      listModels: async () => [],
    },
  }
  let coldStartReady = false
  attachAppAgent(fakeCtx as any, delivery, {
    getEnterpriseDefaultModel: () => (coldStartReady ? { provider: 'opc-benlai-ai', model: 'benlai-auto' } : undefined),
    ensureEnterpriseDefaultModel: async () => {
      coldStartReady = true
      return { provider: 'opc-benlai-ai', model: 'benlai-auto' }
    },
  })

  assert.equal(delivery.validateSessionReuse?.('missing-session'), false)

  agentState = { status: 'running', cwd: '/tmp' }
  assert.throws(
    () => delivery.validateSessionReuse?.('busy-session'),
    /\[SESSION_BUSY\]/,
  )

  agentState = { status: 'idle', cwd: '/tmp' }
  await delivery.validateModelAvailability?.('empty-session', true, undefined)
  assert.equal(coldStartReady, true)
})

test('needsFallbackRuntimeLogs detects missing or failed [Container logs] sections', () => {
  assert.equal(needsFallbackRuntimeLogs(undefined), true)
  assert.equal(needsFallbackRuntimeLogs('[Deployment]\n502\n[Container logs] invalid character \'I\''), true)
  assert.equal(needsFallbackRuntimeLogs('[Deployment]\n502\n[Container logs] runtime log request failed: HTTP 500'), true)
  assert.equal(needsFallbackRuntimeLogs('[Deployment]\n502\n[Container logs]\n   \n'), true)
  assert.equal(needsFallbackRuntimeLogs('[Deployment]\n502\n[Container logs]\n2026-12-22 INFO Spring Boot started'), false)
})
