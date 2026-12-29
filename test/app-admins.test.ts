import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { AppDelivery } from '../src/host/app-delivery.ts'
import { ContextStore } from '../src/host/context.ts'
import type { OpcCore } from '../src/host/core.ts'
import { OpcRemoteService } from '../src/host/remote-service.ts'

test('AppDelivery searchAppUsers and updateAppAdmin validate inputs and call platform routes', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-app-admins-'))
  const contexts = new ContextStore()
  contexts.replace({ issuer: 'https://example.test', subject: 'alice', tenant: 'one', spaces: ['one'], generation: 1 })
  const expected = contexts.applicationContextId!
  const calls: Array<{ method: string; url: string; body: string }> = []
  let rejectForbidden = false

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    const body = Buffer.concat(chunks).toString('utf8')
    const url = req.url || ''
    calls.push({ method: req.method || '', url, body })
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET' && url.startsWith('/integration/v1/apps/users?')) {
      res.end(JSON.stringify({
        users: [
          { id: 'u-yang', username: '杨杨', email: 'yangyang@example.test', wecom_active: true },
        ],
      }))
      return
    }
    if (req.method === 'POST' && url === '/integration/v1/apps/giftfolio-dash/admins') {
      if (rejectForbidden) {
        res.statusCode = 403
        res.end(JSON.stringify({ error: { code: 'APP_FORBIDDEN', message: '只有应用创建者可以管理应用管理员' } }))
        return
      }
      const parsed = JSON.parse(body) as { user_id: string; action: string }
      res.end(JSON.stringify({
        status: 'ok',
        admins: parsed.action === 'add'
          ? [
              { user_id: 'u-gu', username: '谷龙飞', email: 'gu@example.test', is_creator: true },
              { user_id: 'u-yang', username: '杨杨', email: 'yangyang@example.test', is_creator: false },
            ]
          : [
              { user_id: 'u-gu', username: '谷龙飞', email: 'gu@example.test', is_creator: true },
            ],
      }))
      return
    }
    res.statusCode = 404
    res.end('{}')
  })

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}`
  const core = Object.assign(new EventEmitter(), {
    auth: {
      contexts,
      http: { base: new URL(baseUrl) },
      async token() { return 'test-token' },
    },
  }) as unknown as OpcCore
  const delivery = new AppDelivery(core, home, { async read() { return {} }, async write() {} })

  try {
    const empty = await delivery.searchAppUsers('   ', expected)
    assert.deepEqual(empty, { users: [] })
    assert.equal(calls.length, 0)

    const searched = await delivery.searchAppUsers('  杨  ', expected, 50)
    assert.equal(searched.users.length, 1)
    assert.equal(searched.users[0].username, '杨杨')
    assert.equal(calls[0].method, 'GET')
    assert.equal(calls[0].url, '/integration/v1/apps/users?keyword=%E6%9D%A8&limit=20')

    await assert.rejects(() => delivery.updateAppAdmin('Invalid_Slug', { user_id: 'u-1', action: 'add' }, expected), /无效应用标识/)
    await assert.rejects(() => delivery.updateAppAdmin('giftfolio-dash', { user_id: '', action: 'add' }, expected), /无效管理员参数/)
    await assert.rejects(() => delivery.updateAppAdmin('giftfolio-dash', { user_id: 'u-1', action: 'promote' }, expected), /无效管理员参数/)

    const added = await delivery.updateAppAdmin('giftfolio-dash', { user_id: 'u-yang', action: 'add' }, expected)
    assert.equal(added.status, 'ok')
    assert.equal(added.admins.length, 2)
    assert.equal(calls[1].method, 'POST')
    assert.equal(calls[1].url, '/integration/v1/apps/giftfolio-dash/admins')
    assert.deepEqual(JSON.parse(calls[1].body), { user_id: 'u-yang', action: 'add' })

    const removed = await delivery.updateAppAdmin('giftfolio-dash', { user_id: 'u-sun', action: 'remove' }, expected)
    assert.equal(removed.admins.length, 1)
    assert.deepEqual(JSON.parse(calls[2].body), { user_id: 'u-sun', action: 'remove' })

    rejectForbidden = true
    await assert.rejects(
      () => delivery.updateAppAdmin('giftfolio-dash', { user_id: 'u-yang', action: 'add' }, expected),
      /只有应用创建者可以管理应用管理员/,
    )
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
    await rm(home, { recursive: true, force: true })
  }
})

test('OpcRemoteService exposes admins metadata on appDetails and forwards admin RPC methods', async () => {
  const home = await mkdtemp(join(tmpdir(), 'opc-remote-admins-'))
  try {
    const admins = [
      { user_id: 'u-gu', username: '谷龙飞', email: 'gu@example.test', is_creator: true },
      { user_id: 'u-sun', username: '孙喜伟', email: 'sun@example.test', is_creator: false },
    ]
    const recorded: Array<{ fn: string; args: unknown[] }> = []
    const delivery = {
      home,
      getOptions: () => ({}),
      async platform(path: string, expected: string) {
        recorded.push({ fn: 'platform', args: [path, expected] })
        return {
          id: 'app-1',
          name: 'giftfolio-dash',
          slug: 'giftfolio-dash',
          app_url: 'http://giftfolio-dash.example.test',
          status: 'running',
          can_manage: true,
          can_delete: true,
          can_manage_admins: true,
          admins,
        }
      },
      async searchAppUsers(keyword: string, expected: string) {
        recorded.push({ fn: 'searchAppUsers', args: [keyword, expected] })
        return { users: [{ id: 'u-yang', username: '杨杨', email: 'yang@example.test', wecom_active: true }] }
      },
      async updateAppAdmin(slug: string, payload: Record<string, unknown>, expected: string) {
        recorded.push({ fn: 'updateAppAdmin', args: [slug, payload, expected] })
        return { status: 'ok', admins }
      },
    } as unknown as AppDelivery
    const core = Object.assign(new EventEmitter(), {
      auth: {
        http: { base: new URL('http://platform.example.test') },
        async token() { return 'tok' },
      },
    }) as unknown as OpcCore
    const ctx = new Context()
    const service = new OpcRemoteService(ctx, { core, delivery })

    const detail = JSON.parse(await service.appDetails('giftfolio-dash', 'ctx-1'))
    assert.equal(detail.can_delete, true)
    assert.equal(detail.can_manage_admins, true)
    assert.deepEqual(detail.admins, admins)

    const users = JSON.parse(await service.appSearchUsers('杨', 'ctx-1'))
    assert.equal(users.users[0].id, 'u-yang')

    const updated = JSON.parse(await service.appUpdateAdmin('giftfolio-dash', JSON.stringify({ user_id: 'u-sun', action: 'add' }), 'ctx-1'))
    assert.equal(updated.status, 'ok')
    assert.deepEqual(recorded, [
      { fn: 'platform', args: ['/giftfolio-dash', 'ctx-1'] },
      { fn: 'searchAppUsers', args: ['杨', 'ctx-1'] },
      { fn: 'updateAppAdmin', args: ['giftfolio-dash', { user_id: 'u-sun', action: 'add' }, 'ctx-1'] },
    ])
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
