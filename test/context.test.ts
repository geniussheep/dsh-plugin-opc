import { test } from 'node:test'
import assert from 'node:assert/strict'
import { knowledgeDraftReference, knowledgeReferenceRule, knowledgeReferenceTarget, serializeKnowledgeReference } from '../src/client/knowledge-reference.ts'
import { ContextStore, contextId } from '../src/host/context.ts'
import { KnowledgeScopes } from '../src/host/knowledge-scope.ts'
import { PlatformHttp, TokenRefresh } from '../src/host/http.ts'

const context = { issuer: 'https://platform.example', subject: 'alice', tenant: 'A', spaces: ['A', 'B'], generation: 1 }
test('old work stays invalid after switching A -> B -> A', () => {
  const store = new ContextStore()
  store.replace(context)
  const pending = store.capture()
  store.switchTenant('B')
  store.switchTenant('A')
  assert.equal(pending.signal.aborted, true)
  assert.throws(pending.assertCurrent, { code: 'CONTEXT_CHANGED' })
  assert.throws(() => store.switchTenant('C'), { code: 'SPACE_FORBIDDEN' })
})
test('pins and search hits stay scoped to the session and allow cross-turn reads', () => {
  const store = new ContextStore(); store.replace(context)
  const scopes = new KnowledgeScopes(store)
  scopes.pin('s1', { tenantId: 'A', knowledgeBaseId: 'kb1', contextId: contextId(context) })
  scopes.begin('s1', 't1'); scopes.begin('s1', 't2')
  scopes.recordHits('s1', 't1', [{ id: 'doc1', tenantId: 'A' }])
  assert.throws(() => scopes.searchParams('s1', 't1', 'B'), { code: 'SCOPE_MISMATCH' })
  scopes.assertReadable('s1', 't2', 'doc1')
  assert.equal(scopes.hitTenant('s1', 't2', 'doc1'), 'A')
  assert.throws(() => scopes.assertReadable('s1', 't2', 'other'), { code: 'SCOPE_MISMATCH' })
  assert.equal(scopes.scope('s2', 't1'), undefined)
  scopes.pin('s2', { tenantId: 'A', knowledgeBaseId: 'kb1', contextId: contextId(context) })
  scopes.begin('s2', 't1')
  assert.throws(() => scopes.assertReadable('s2', 't1', 'doc1'), { code: 'SCOPE_MISMATCH' })
  scopes.assertReadable('s1', 't1', 'doc1')
  assert.throws(() => scopes.verifyDocument('s1', 't1', 'A', 'kb2'), { code: 'SCOPE_MISMATCH' })
})
test('unauthenticated access fails before platform calls', () => {
  assert.throws(() => new ContextStore().capture(), { code: 'ENTERPRISE_NOT_AUTHENTICATED' })
})
test('five concurrent refreshes consume one refresh token', async () => {
  let calls = 0
  const refresh = new TokenRefresh(async () => { calls++; await new Promise(resolve => setImmediate(resolve)); return 'access' })
  assert.deepEqual(await Promise.all(Array.from({ length: 5 }, () => refresh.run())), Array(5).fill('access'))
  assert.equal(calls, 1)
})
test('platform client rejects insecure origins and arbitrary paths', async () => {
  assert.throws(() => new PlatformHttp('http://remote.example'), { code: 'INSECURE_PLATFORM_URL' })
  await assert.rejects(new PlatformHttp('https://platform.example').request('//attacker.example'), { code: 'INVALID_PLATFORM_PATH' })
})

test('changing a pin cannot erase the scope or hit guard of an active turn', () => {
  const store = new ContextStore(); store.replace(context)
  const scopes = new KnowledgeScopes(store)
  scopes.pin('s', { tenantId: 'A', knowledgeBaseId: 'kb1', contextId: contextId(context) })
  scopes.begin('s', 't1'); scopes.recordHits('s', 't1', ['doc'])
  scopes.pin('s', null)
  assert.throws(() => scopes.searchParams('s', 't1', 'A', 'kb2'), { code: 'SCOPE_MISMATCH' })
  assert.throws(() => scopes.assertReadable('s', 't1', 'other'), { code: 'SCOPE_MISMATCH' })
  scopes.begin('s', 't2')
  assert.equal(scopes.scope('s', 't2'), undefined)
})
test('submitted knowledge references override a pin for one turn and reject stale or ambiguous selections', () => {
  const store = new ContextStore(); store.replace(context)
  const scopes = new KnowledgeScopes(store)
  const id = contextId(context)
  scopes.pin('s', { tenantId: 'A', knowledgeBaseId: 'pinned', contextId: id })
  const ref = (kb: string) => '[OPC 知识库](opc-kb:' + id + '/' + kb + ')'
  scopes.begin('s', '1', ref('selected'))
  assert.equal(scopes.searchParams('s', '1').knowledge_base_id, 'selected')
  assert.throws(() => scopes.assertReadable('s', '1', 'not-a-hit'), { code: 'SCOPE_MISMATCH' })
  scopes.begin('s', '2', 'next question')
  assert.equal(scopes.searchParams('s', '2').knowledge_base_id, 'pinned')
  scopes.begin('s', '3', ref('a') + ref('b'))
  assert.deepEqual(scopes.searchTargets('s', '3'), [
    { tenant_id: 'A', knowledge_base_id: 'a' },
    { tenant_id: 'A', knowledge_base_id: 'b' },
  ])
  store.switchTenant('B')
  assert.throws(() => scopes.begin('s', '4', ref('selected')), { code: 'CONTEXT_CHANGED' })
})

test('sent knowledge references display a name and keep the selected space and library', async () => {
  const store = new ContextStore(); store.replace(context)
  const scopes = new KnowledgeScopes(store)
  const target = `opc-kb:${contextId(context)}/B/selected`
  const label = '售后 [FAQ]」\\'
  const draft = knowledgeDraftReference(target, label)
  const sent = await serializeKnowledgeReference(draft)
  const text = '问题 ' + sent + ' 怎么处理'
  const node = knowledgeReferenceRule.match(text, 0, { read: () => undefined })

  assert.equal(knowledgeReferenceTarget(draft), target)
  assert.deepEqual(node, { id: 'text', start: 3, end: 3 + sent.length, data: { text: sent, display: '@' + label } })
  scopes.begin('s', '1', text)
  assert.deepEqual(scopes.searchParams('s', '1'), { tenant_id: 'B', knowledge_base_id: 'selected' })
})

test('legacy links display a generic label without a lookup', async () => {
  const target = `opc-kb:${contextId(context)}/selected`
  const sent = await serializeKnowledgeReference(target)
  assert.equal(knowledgeReferenceRule.match(sent, 0, { read: () => undefined })?.data.display, '@OPC 知识库')
})

test('triple knowledge references stay valid across tenant switches when the space is permitted', () => {
  const store = new ContextStore(); store.replace(context)
  const scopes = new KnowledgeScopes(store)
  const oldId = contextId(context)
  const triple = (tenant: string, kb: string) => `[OPC 知识库](opc-kb:${oldId}/${tenant}/${kb})`
  store.switchTenant('B')
  scopes.begin('s', '1', triple('A', 'selected'))
  assert.deepEqual(scopes.searchTargets('s', '1'), [{ tenant_id: 'A', knowledge_base_id: 'selected' }])
  assert.throws(() => scopes.begin('s', '2', triple('C', 'selected')), { code: 'SPACE_FORBIDDEN' })
  assert.deepEqual(scopes.searchTargets('s', '3', undefined, `opc-kb:${oldId}/A/selected`), [{ tenant_id: 'A', knowledge_base_id: 'selected' }])
})
