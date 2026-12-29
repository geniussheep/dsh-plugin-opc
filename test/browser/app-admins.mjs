import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'

test('app detail admins tab supports creator modal add, inline remove, read-only view, and legacy fallback', async t => {
  const bundle = await build({
    stdin: { resolveDir: fileURLToPath(new URL('../..', import.meta.url)), loader: 'jsx', contents: `
      import React from 'react'
      import { createRoot } from 'react-dom/client'
      import { AppsPanel } from './src/client/AppsPanel.tsx'

      window.calls = []
      const api = {
        appCatalog: async () => JSON.stringify({ apps: [window.detail] }),
        appList: async () => '[]',
        appResources: async () => '{"resources":[]}',
        appModels: async () => '[]',
        appDetails: async () => JSON.stringify(window.detail),
        appVersions: async () => '[]',
        appLogs: async () => '{"runtime_logs":"","build_log":""}',
        appStorage: async () => '{"mounts":[]}',
        appMetrics: async () => '{}',
        appSearchUsers: async (keyword, contextId) => {
          window.calls.push(['search', keyword, contextId])
          return JSON.stringify({ users: window.searchResults })
        },
        appUpdateAdmin: async (slug, payloadJson, contextId) => {
          window.calls.push(['update', slug, payloadJson, contextId])
          const payload = JSON.parse(payloadJson)
          if (payload.action === 'add') {
            const target = window.searchResults.find(u => u.id === payload.user_id)
            window.detail = {
              ...window.detail,
              admins: [...window.detail.admins, { user_id: target.id, username: target.username, email: target.email, is_creator: false }],
            }
          } else {
            window.detail = {
              ...window.detail,
              admins: window.detail.admins.filter(a => a.user_id !== payload.user_id),
            }
          }
          return JSON.stringify({ status: 'ok', admins: window.detail.admins })
        },
      }
      createRoot(document.getElementById('app')).render(<AppsPanel api={api} sessionId="chat" contextId="context" />)
    ` },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())

  const baseAdmins = [
    { user_id: 'u-gu', username: '谷龙飞', email: 'gu@example.test', owner_id: 'opc:gu', is_creator: true },
    { user_id: 'u-sun', username: '孙喜伟', email: 'sun@example.test', owner_id: 'opc:sun', is_creator: false },
  ]
  const searchResults = [
    { id: 'u-gu', username: '谷龙飞', email: 'gu@example.test', wecom_active: true },
    { id: 'u-yang', username: '杨杨', email: 'yang@example.test', wecom_active: true },
    { id: 'u-new', username: '王新', email: 'wang@example.test', wecom_active: false },
  ]

  const openDetail = async (detail) => {
    const page = await browser.newPage({ viewport: { width: 1080, height: 900 } })
    await page.setContent('<main id="app"></main>')
    await page.evaluate(({ detail, searchResults }) => {
      window.detail = detail
      window.searchResults = searchResults
    }, { detail, searchResults })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.getByRole('button', { name: '详情' }).click()
    await page.getByRole('tablist', { name: '应用详情' }).waitFor()
    return page
  }

  await t.test('creator opens add-admin modal, searches and adds a user, then removes a delegated admin via inline confirm', async () => {
    const page = await openDetail({
      id: 'app-1', name: 'giftfolio-dash', slug: 'giftfolio-dash', status: 'running',
      current_version: 5, app_url: 'https://giftfolio-dash.example.test',
      can_manage: true, can_delete: true, can_manage_admins: true,
      admins: baseAdmins,
    })
    try {
      const shortcut = page.getByRole('button', { name: /谷龙飞、孙喜伟/ })
      await shortcut.waitFor()
      await shortcut.click()
      await page.getByRole('tab', { name: '管理员 (2)', selected: true }).waitFor()
      await page.getByText('当前管理员 (2)', { exact: true }).waitFor()
      await page.getByText('不可移除', { exact: true }).waitFor()

      await page.getByRole('button', { name: '添加管理员' }).click()
      const dialog = page.getByRole('dialog', { name: '添加管理员' })
      await dialog.waitFor()
      await dialog.getByPlaceholder('输入员工姓名或邮箱搜索…').fill('杨')
      await dialog.getByRole('button', { name: '搜索', exact: true }).click()

      const creatorRow = dialog.locator('.oa-member-row').filter({ hasText: '谷龙飞' })
      await creatorRow.waitFor()
      assert.equal(await creatorRow.getByRole('button', { name: '创建者' }).isDisabled(), true)

      const inactiveRow = dialog.locator('.oa-member-row').filter({ hasText: '王新' })
      assert.equal(await inactiveRow.getByRole('button', { name: '未激活企微' }).isDisabled(), true)

      const yangRow = dialog.locator('.oa-member-row').filter({ hasText: '杨杨' })
      await yangRow.getByRole('button', { name: '设为管理员' }).click()

      await page.getByRole('tab', { name: '管理员 (3)', selected: true }).waitFor()
      assert.equal(await yangRow.getByRole('button', { name: '已是管理员' }).isDisabled(), true)
      await dialog.getByRole('button', { name: '完成', exact: true }).click()
      assert.equal(await dialog.count(), 0)

      const sunRow = page.locator('.oa-member-row').filter({ hasText: '孙喜伟' })
      await sunRow.getByRole('button', { name: '移除', exact: true }).click()
      await sunRow.getByText('确认移除？', { exact: true }).waitFor()
      await sunRow.getByRole('button', { name: '确认', exact: true }).click()

      await page.getByRole('tab', { name: '管理员 (2)', selected: true }).waitFor()
      assert.equal(await page.locator('.oa-member-row').filter({ hasText: '孙喜伟' }).count(), 0)

      const updates = await page.evaluate(() => window.calls.filter(c => c[0] === 'update'))
      assert.deepEqual(updates, [
        ['update', 'giftfolio-dash', JSON.stringify({ user_id: 'u-yang', action: 'add' }), 'context'],
        ['update', 'giftfolio-dash', JSON.stringify({ user_id: 'u-sun', action: 'remove' }), 'context'],
      ])
    } finally {
      await page.close()
    }
  })

  await t.test('delegated admin and read-only employee can view admins tab without add or remove controls', async () => {
    for (const flags of [
      { can_manage: true, can_delete: false, can_manage_admins: false },
      { can_manage: false, can_delete: false, can_manage_admins: false },
    ]) {
      const page = await openDetail({
        id: 'app-1', name: 'giftfolio-dash', slug: 'giftfolio-dash', status: 'running',
        current_version: 5, app_url: 'https://giftfolio-dash.example.test',
        ...flags,
        admins: baseAdmins,
      })
      try {
        await page.getByRole('tab', { name: '管理员 (2)' }).click()
        await page.getByText('谷龙飞', { exact: true }).waitFor()
        await page.getByText('孙喜伟', { exact: true }).waitFor()
        assert.equal(await page.getByRole('button', { name: '添加管理员' }).count(), 0)
        assert.equal(await page.getByRole('button', { name: '移除', exact: true }).count(), 0)
        await page.getByText('仅应用创建者可添加或移除管理员。').waitFor()
      } finally {
        await page.close()
      }
    }
  })

  await t.test('legacy platform without admins field hides the admins tab', async () => {
    const page = await openDetail({
      id: 'app-1', name: 'giftfolio-dash', slug: 'giftfolio-dash', status: 'running',
      current_version: 5, app_url: 'https://giftfolio-dash.example.test',
      can_manage: true, can_delete: true,
    })
    try {
      assert.equal(await page.getByRole('tab', { name: /管理员/ }).count(), 0)
    } finally {
      await page.close()
    }
  })
})
