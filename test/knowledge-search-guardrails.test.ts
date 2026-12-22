import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ContextStore, contextId, OpcError } from '../src/host/context.ts'
import { KnowledgeScopes } from '../src/host/knowledge-scope.ts'
import { KnowledgeToolFailures } from '../src/host/knowledge-tool-failures.ts'
import { formatKnowledgeSearchOutput } from '../src/host/tools.ts'

test('KnowledgeScopes resolves Chinese space name and gives actionable SCOPE_MISMATCH guidance', () => {
  const contexts = new ContextStore()
  contexts.replace({
    issuer: 'https://aiwork.benlai.com',
    subject: 'u1',
    tenant: '10001',
    spaces: ['10001', '220676'],
    spacesDetail: [
      { id: '10001', name: '销售中台' },
      { id: '220676', name: '本来生活' },
    ],
    generation: 1,
  })
  const cid = contextId(contexts.current!)
  const scopes = new KnowledgeScopes(contexts)
  const kbId = '59bebc27-8f0d-439d-bf1b-537ef2f965e6'
  scopes.begin('s1', 't1', `[OPC 知识库](opc-kb:${cid}/10001/${kbId}) 沃尔玛上海有多少门店`)

  assert.deepEqual(
    scopes.searchTargets('s1', 't1', '销售中台', kbId),
    [{ tenant_id: '10001', knowledge_base_id: kbId }],
  )

  assert.throws(
    () => scopes.searchTargets('s1', 't1', '本来生活', kbId),
    (err: unknown) => {
      assert.equal((err as { code?: string }).code, 'SCOPE_MISMATCH')
      assert.match((err as Error).message, /省略 space 和 knowledge_base_id/)
      return true
    },
  )
})

test('formatKnowledgeSearchOutput adds total, reference_url, and keeps oversized payloads valid JSON within limit', () => {
  const payload = {
    knowledge_base_id: '59bebc27-8f0d-439d-bf1b-537ef2f965e6',
    tenant_id: '10001',
    results: Array.from({ length: 10 }, (_, idx) => ({
      knowledge_id: `doc-${idx}`,
      tenant_id: '10001',
      knowledge_base_id: '59bebc27-8f0d-439d-bf1b-537ef2f965e6',
      title: `门店清单 ${idx}`,
      content: '沃尔玛门店'.repeat(1200),
      score: 0.9 - idx * 0.01,
    })),
  }

  const formatted = formatKnowledgeSearchOutput(payload, 500, 6000)
  assert.ok(formatted.length <= 6000)
  const parsed = JSON.parse(formatted) as {
    total: number
    results: Array<{ knowledge_id: string; reference_url?: string; content?: string }>
  }
  assert.equal(parsed.total, 10)
  assert.ok(parsed.results.length >= 1)
  assert.ok(parsed.results[0].reference_url?.startsWith('workopc://knowledge?'))
  assert.ok((parsed.results[0].content?.length ?? 0) <= 501)
})

test('KnowledgeToolFailures returns cached duplicate results with hint, caps per-turn searches, and escalates repeated SCOPE_MISMATCH without killing answer step', async () => {
  const failures = new KnowledgeToolFailures()
  const agent = {}
  const signal = new AbortController().signal

  failures.guardSearch(agent, 'turn-1', '沃尔玛 门店', undefined, undefined, 3)
  failures.recordSearchResult(
    agent,
    'turn-1',
    '沃尔玛 门店',
    undefined,
    undefined,
    '{"results":[{"knowledge_id":"d1"}],"total":1}',
  )
  const cachedRaw = failures.cachedSearch(agent, 'turn-1', ' 沃尔玛 门店 ', '', '')
  assert.ok(cachedRaw)
  const cached = JSON.parse(cachedRaw) as {
    duplicate?: boolean
    hint?: string
    total?: number
    results?: Array<{ knowledge_id?: string }>
  }
  assert.equal(cached.duplicate, true)
  assert.equal(cached.total, 1)
  assert.equal(cached.results?.[0]?.knowledge_id, 'd1')
  assert.match(cached.hint ?? '', /缓存结果|更换不同关键词/)

  failures.guardSearch(agent, 'turn-1', '沃尔玛 上海', undefined, undefined, 3)
  failures.guardSearch(agent, 'turn-1', '沃尔玛 合同', undefined, undefined, 3)
  assert.throws(
    () => failures.guardSearch(agent, 'turn-1', '沃尔玛 电话', undefined, undefined, 3),
    (err: unknown) => (err as { code?: string }).code === 'SEARCH_LIMIT_EXCEEDED',
  )

  for (let i = 1; i <= 3; i++) {
    await assert.rejects(
      failures.run(agent, 'turn-1', '知识库搜索', signal, async () => {
        throw new OpcError('SCOPE_MISMATCH', '本轮已通过 @ 锁定知识库范围')
      }),
      (err: unknown) => {
        if (i === 3) {
          assert.match((err as Error).message, /已多次超出范围/)
        }
        return true
      },
    )
  }

  assert.doesNotThrow(() => failures.assertActive(agent, 'turn-1'))
})

test('KnowledgeScopes.searchTargets normalizes composite @ knowledge-base references in locked and unlocked modes', () => {
  const contexts = new ContextStore()
  contexts.replace({
    issuer: 'https://aiwork.benlai.com',
    subject: 'u1',
    tenant: '10001',
    spaces: ['10001', '220676'],
    spacesDetail: [
      { id: '10001', name: '人力行政中心' },
      { id: '220676', name: '本来生活' },
    ],
    generation: 1,
  })
  const cid = contextId(contexts.current!)
  const scopes = new KnowledgeScopes(contexts)
  const kbId = '47e48066-4d4c-482a-a3d5-065221c981b3'
  scopes.begin('s1', 't1', `[OPC 知识库](opc-kb:${cid}/10001/${kbId}) 考勤规则是什么`)

  assert.deepEqual(
    scopes.searchTargets('s1', 't1', undefined, `${cid}/10001/${kbId}`),
    [{ tenant_id: '10001', knowledge_base_id: kbId }],
  )
  assert.deepEqual(
    scopes.searchTargets('s1', 't1', undefined, `opc-kb:${cid}/10001/${kbId}`),
    [{ tenant_id: '10001', knowledge_base_id: kbId }],
  )
  assert.deepEqual(
    scopes.searchTargets('s1', 't1', undefined, `${cid}/${kbId}`),
    [{ tenant_id: '10001', knowledge_base_id: kbId }],
  )
  assert.deepEqual(
    scopes.searchTargets('s1', 't1', '人力行政中心', `${cid}/10001/${kbId}`),
    [{ tenant_id: '10001', knowledge_base_id: kbId }],
  )

  for (const [spaceArg, kbArg] of [
    [undefined, `${cid}/220676/${kbId}`],
    ['本来生活', `${cid}/10001/${kbId}`],
    [undefined, `${cid}/10001/other-kb`],
  ] as const) {
    assert.throws(
      () => scopes.searchTargets('s1', 't1', spaceArg, kbArg),
      (err: unknown) => (err as { code?: string }).code === 'SCOPE_MISMATCH',
    )
  }

  assert.deepEqual(
    scopes.searchTargets('s1', 't2', undefined, `${cid}/220676/${kbId}`),
    [{ tenant_id: '220676', knowledge_base_id: kbId }],
  )
})
