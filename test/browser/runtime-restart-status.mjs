import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'

test('restart shows inline restarting status without blocking modal and returns to running after verification', async t => {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { AppsPanel } from './src/client/AppsPanel.tsx'
        window.__state = {
          appStatus: 'running',
          operation: null,
          statusCalls: 0,
          completeAfterChecks: 1,
        }
        const baseApp = {
          slug: 'alpha-app',
          name: '行政系统',
          status: 'running',
          current_version: 19,
          can_manage: true,
          container_port: 8080,
          app_url: 'https://alpha.example.test',
          app_config: [],
        }
        const restartingCardApp = {
          slug: 'beta-app',
          name: '协同平台',
          status: 'restarting',
          current_version: 3,
          can_manage: true,
          container_port: 8080,
          app_url: 'https://beta.example.test',
          app_config: [],
        }
        const api = {
          appCatalog: async () => JSON.stringify({
            apps: [
              { ...baseApp, status: window.__state.appStatus },
              restartingCardApp,
            ],
          }),
          appDetails: async slug => JSON.stringify(
            slug === baseApp.slug
              ? { ...baseApp, status: window.__state.appStatus }
              : restartingCardApp,
          ),
          appVersions: async () => JSON.stringify({
            versions: [{ is_active: true, version: 19, status: 'running', config_revision: 'baseline' }],
          }),
          appList: async () => '[]',
          appResources: async () => JSON.stringify({ resources: [] }),
          appModels: async () => '[]',
          appRuntimeStatus: async slug => {
            if (slug !== baseApp.slug) {
              return JSON.stringify({ operation: null, revisions: [], editable_keys: [], config_revision: 'baseline', config_number: 1 })
            }
            window.__state.statusCalls += 1
            if (window.__state.operation && window.__state.operation.state === 'checking' && window.__state.statusCalls > window.__state.completeAfterChecks) {
              window.__state.appStatus = 'running'
              window.__state.operation = { id: 'op-1', kind: 'restart', state: 'succeeded', message: '应用已恢复访问' }
            }
            return JSON.stringify({
              operation: window.__state.operation,
              revisions: [],
              editable_keys: [],
              config_revision: 'baseline',
              config_number: 1,
            })
          },
          appRuntimeChange: async (_slug, raw) => {
            const command = JSON.parse(raw)
            if (command.kind === 'restart') {
              window.__state.statusCalls = 0
              window.__state.completeAfterChecks = 2
              window.__state.appStatus = 'restarting'
              window.__state.operation = { id: 'op-1', kind: 'restart', state: 'checking', message: '正在等待新实例启动并检查应用地址' }
            } else if (command.kind === 'recheck') {
              window.__state.appStatus = 'running'
              window.__state.operation = { id: 'op-2', kind: 'restart', state: 'succeeded', message: '应用已恢复访问' }
            }
            return JSON.stringify(window.__state.operation)
          },
        }
        createRoot(document.getElementById('app')).render(<AppsPanel api={api} sessionId="chat" contextId="context" />)
      `,
    },
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })

  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } })
  await page.setContent('<main id="app"></main>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })

  const betaCard = page.locator('article').filter({ has: page.getByRole('heading', { name: '协同平台', exact: true }) })
  await betaCard.getByText('重启中', { exact: true }).waitFor()
  assert.ok(await betaCard.getByRole('button', { name: '重启应用', exact: true }).isDisabled())

  const alphaCard = page.locator('article').filter({ has: page.getByRole('heading', { name: '行政系统', exact: true }) })
  await alphaCard.getByRole('button', { name: '详情', exact: true }).click()
  await page.getByText('运行中', { exact: true }).waitFor()

  await page.getByRole('button', { name: '重启应用', exact: true }).click()
  await page.getByRole('button', { name: '取消', exact: true }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'common.cancel', exact: true }).count(), 0)
  await page.getByRole('button', { name: '确认重启', exact: true }).click()

  assert.equal(await page.getByRole('button', { name: '关闭状态', exact: true }).count(), 0)
  assert.equal(await page.getByRole('dialog').count(), 0)

  const restartingBadge = page.locator('.oa-pill', { hasText: '重启中' })
  await restartingBadge.waitFor()
  assert.equal(await restartingBadge.getAttribute('title'), '正在等待新实例启动并检查应用地址')
  assert.ok(await page.getByRole('button', { name: '重启应用', exact: true }).isDisabled())

  await page.locator('.oa-pill', { hasText: '运行中' }).waitFor({ timeout: 5000 })
  assert.equal(await page.getByRole('button', { name: '重启应用', exact: true }).isDisabled(), false)

  await page.evaluate(() => {
    window.__state.operation = { id: 'op-2', kind: 'restart', state: 'failed', message: '新实例启动超时' }
  })
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  await page.getByText('新实例启动超时').waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
  await page.getByRole('button', { name: '重新检查', exact: true }).waitFor()
  await page.getByRole('button', { name: '查看日志', exact: true }).waitFor()
})
