import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'

async function renderAppsPanel(page, sessionId, failMode = '') {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { AppsPanel } from './src/client/AppsPanel.tsx'
        window.__createdPayloads = []
        const api = {
          appOpcConfig: async () => JSON.stringify({ app_domain_root: 'apps.example.test', default_port: 8080 }),
          appCatalog: async () => JSON.stringify({ apps: [] }),
          appList: async () => '[]',
          appResources: async () => JSON.stringify({ resources: [] }),
          appModels: async () => '[]',
          appCheckSlug: async () => JSON.stringify({ available: true }),
          appPickSourceFolder: async () => JSON.stringify({ path: '/tmp/my-app' }),
          appCreate: async (inputJson) => {
            const payload = JSON.parse(inputJson)
            window.__createdPayloads.push(payload)
            if (${JSON.stringify(failMode)} === 'no-model') {
              throw new Error('当前没有可用的 AI 分析模型：企业平台未配置默认模型，且 WorkOPC 未设置可用模型。')
            }
            if (${JSON.stringify(failMode)} === 'session-busy' && payload.keepCurrentSession) {
              throw new Error('此会话正在处理消息，请等待完成或在新会话部署 [SESSION_BUSY]')
            }
            return JSON.stringify({
              id: 'job-1',
              name: payload.name,
              slug: payload.slug,
              url: 'http://' + payload.slug + '.apps.example.test',
              status: 'analyzing',
              events: [],
            })
          },
          appAnalyzeWithMode: async () => JSON.stringify({
            id: 'job-1',
            name: '测试应用',
            slug: 'auto-model-app',
            url: 'http://auto-model-app.apps.example.test',
            status: 'analyzing',
            events: [],
          }),
        }
        createRoot(document.getElementById('app')).render(<AppsPanel api={api} sessionId=${JSON.stringify(sessionId)} contextId="context" />)
      `,
    },
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  await page.setContent('<main id="app"></main>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
}

async function fillStep1AndSubmit(page) {
  await page.getByRole('button', { name: '新建应用', exact: true }).click()
  assert.equal(await page.getByText('AI 分析模型设置', { exact: true }).count(), 0)
  assert.equal(await page.getByLabel('会话与模型提供商').count(), 0)
  assert.equal(await page.getByLabel('分析模型').count(), 0)
  assert.equal(await page.getByLabel('推理深度').count(), 0)
  await page.getByLabel(/应用名称/).fill('测试应用')
  await page.getByLabel(/应用访问子域名/).fill('auto-model-app')
  await page.getByRole('button', { name: '选择源码文件夹', exact: true }).click()
  const submit = page.getByRole('button', { name: '创建并开始 AI 分析', exact: true })
  assert.equal(await submit.isDisabled(), false)
  await submit.click()
}

test('step 1 hides AI model settings card and auto-selects session reuse or new session', async t => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } })

  await renderAppsPanel(page, 'session-11111111-1111-1111-1111-111111111111', '')
  await fillStep1AndSubmit(page)
  await page.waitForFunction(() => window.__createdPayloads.length === 1)
  const reusePayload = await page.evaluate(() => window.__createdPayloads[0])
  assert.equal(reusePayload.keepCurrentSession, true)
  assert.equal(reusePayload.modelSelection, undefined)

  await renderAppsPanel(page, 'workbench', '')
  await fillStep1AndSubmit(page)
  await page.waitForFunction(() => window.__createdPayloads.length === 1)
  const standalonePayload = await page.evaluate(() => window.__createdPayloads[0])
  assert.equal(standalonePayload.keepCurrentSession, false)
  assert.equal(standalonePayload.modelSelection, undefined)

  await renderAppsPanel(page, 'workbench', 'no-model')
  await fillStep1AndSubmit(page)
  await page.getByText(/当前没有可用的 AI 分析模型/).waitFor()
  assert.equal(await page.getByRole('button', { name: '创建并开始 AI 分析', exact: true }).count(), 1)

  await renderAppsPanel(page, 'session-11111111-1111-1111-1111-111111111111', 'session-busy')
  await fillStep1AndSubmit(page)
  const busyDialog = page.getByRole('dialog', { name: '当前会话正在处理消息' })
  await busyDialog.waitFor()
  await busyDialog.getByRole('button', { name: '在新会话部署', exact: true }).click()
  await page.waitForFunction(() => window.__createdPayloads.length === 2)
  const fallbackPayload = await page.evaluate(() => window.__createdPayloads[1])
  assert.equal(fallbackPayload.keepCurrentSession, false)
})
