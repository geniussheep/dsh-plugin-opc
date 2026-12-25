import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'

test('application task reminders follow the deployed upgrade targets', async t => {
  const bundle = await build({
    stdin: { resolveDir: fileURLToPath(new URL('../..', import.meta.url)), loader: 'jsx', contents: `
      import React from 'react'
      import { createRoot } from 'react-dom/client'
      import { AppsPanel } from './src/client/AppsPanel.tsx'

      const jobs = [
        { id: 'other', slug: 'other-app', name: '其他升级', upgrade: true, status: 'review' },
        { id: 'linked', slug: 'linked-app', name: '当前升级', upgrade: true, published: true, status: 'review' },
        { id: 'draft', slug: 'first-app', name: '首次部署草稿', status: 'draft' },
        { id: 'old-initial', slug: 'linked-app', name: '第一次发布', status: 'failed', failureStage: 'analysis', error: '分析已中止' },
        { id: 'published', slug: 'linked-app', name: '成功发布', status: 'verified', published: true, version: 1 },
        { id: 'old-published', slug: 'linked-app', name: '过期的成功提示', status: 'verified', published: true, activityAt: Date.now() - 3_700_000 },
      ].map(job => ({ ...job, url: 'https://' + job.slug + '.example.test', events: [] }))
      const api = {
        appJobByAnalysisSession: async () => JSON.stringify(jobs.find(job => job.id === window.linkedId)),
        appJob: async id => JSON.stringify(jobs.find(job => job.id === id)),
        appCatalog: async () => {
          if (window.catalog === null) throw new Error('应用目录暂时不可用')
          return JSON.stringify(window.catalog)
        },
        appList: async () => JSON.stringify(jobs),
        appResources: async () => '{"resources":[]}',
        appModels: async () => JSON.stringify([
          { id: 'workbuddy', name: 'WorkBuddy', models: [{ id: 'auto', name: 'Auto' }] },
          { id: 'benlai', name: '本来 AI', models: [{
            id: 'minimax', name: 'MiniMax', reasoning: { efforts: [{ id: 'high', name: 'High' }] },
          }] },
        ]),
        appCreate: async (raw, session) => {
          window.submitted = { ...JSON.parse(raw), session }
          if (window.conflict && window.submitted.keepCurrentSession && !window.submitted.pauseSessionJobId) throw new Error(
            '此会话已有未完成的交付任务 [SESSION_CONFLICT:44444444-4444-4444-8444-444444444444:idle]')
          return '{"id":"fixture","status":"failed","error":"fixture import stopped"}'
        },
      }
      createRoot(document.getElementById('app')).render(<AppsPanel api={api} sessionId={window.sessionId ?? "aadc3eaa-feeb-4e52-993d-8c172a95d019"} contextId="context" />)
    ` },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())

  const openPanel = async (catalog, linkedId = 'linked', sessionId = null) => {
    const page = await browser.newPage({ viewport: { width: 920, height: 900 } })
    await page.setContent('<main id="app"></main>')
    await page.evaluate(({ catalog, linkedId, sessionId }) => { window.catalog = catalog; window.linkedId = linkedId; window.sessionId = sessionId }, { catalog, linkedId, sessionId })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    return page
  }
  const liveCatalog = { apps: ['linked-app', 'other-app'].map(slug => ({
    slug, name: slug, status: 'running', current_version: 1, can_manage: true,
    app_url: 'https://' + slug + '.example.test',
  })) }

  await t.test('refresh hides both deleted upgrade entries and offers the first deployment draft', async () => {
    const page = await openPanel(liveCatalog)
    try {
      const linked = page.getByRole('button', { name: '回到当前任务' })
      const other = page.getByText('未完成的应用交付任务：其他升级')
      await linked.waitFor()
      await other.waitFor()
      assert.equal(await page.getByRole('heading', { name: '升级应用并部署新版本' }).count(), 0)
      await linked.click()
      await page.getByRole('heading', { name: '升级应用并部署新版本' }).waitFor()
      await page.getByRole('button', { name: '返回列表', exact: true }).click()

      await page.evaluate(() => { window.catalog = null })
      await page.getByRole('button', { name: '刷新', exact: true }).click()
      const catalogError = page.getByRole('dialog').filter({ hasText: '应用目录暂时不可用' })
      await catalogError.waitFor()
      await catalogError.getByRole('button', { name: '关闭', exact: true }).first().click()
      assert.ok(await linked.isVisible())
      assert.ok(await other.isVisible())

      await page.evaluate(() => { window.catalog = { apps: [] } })
      await page.getByRole('button', { name: '刷新', exact: true }).click()
      await page.getByText('暂无已部署的企业应用').waitFor()
      assert.equal(await linked.count(), 0)
      assert.equal(await other.count(), 0)
      await page.getByText('未完成的应用交付任务：首次部署草稿').waitFor()
      await page.getByRole('button', { name: '继续办理' }).click()
      await page.getByRole('heading', { name: '新建并部署应用' }).waitFor()
    } finally {
      await page.close()
    }
  })

  await t.test('opening the old chat stays in the catalog when its upgrade target was deleted', async () => {
    const page = await openPanel({ apps: [] })
    try {
      await page.getByRole('heading', { name: '应用中心' }).waitFor({ timeout: 3500 })
      await page.getByText('未完成的应用交付任务：首次部署草稿').waitFor()
      assert.equal(await page.getByRole('button', { name: '回到当前任务' }).count(), 0)
    } finally {
      await page.close()
    }
  })

  await t.test('an invalid catalog response cannot confirm the upgrade target is missing', async () => {
    const page = await openPanel({})
    try {
      await page.getByRole('dialog').filter({ hasText: '未收到有效的企业应用目录' }).waitFor({ timeout: 3500 })
      await page.getByRole('button', { name: '回到当前任务' }).waitFor()
    } finally {
      await page.close()
    }
  })

  await t.test('a completed deploy and the failed first attempt stay out of the wizard', async () => {
    for (const linkedId of ['old-initial', 'published']) {
      const page = await openPanel(liveCatalog, linkedId)
      try {
        await page.getByRole('button', { name: '查看本次部署记录' }).waitFor()
        assert.equal(await page.getByRole('button', { name: '回到当前任务' }).count(), 0)
        if (linkedId === 'old-initial') {
          await page.getByRole('button', { name: '查看本次部署记录' }).click()
          await page.getByText('分析已中止', { exact: false }).waitFor()
          assert.equal(await page.getByRole('button', { name: '创建并开始 AI 分析' }).count(), 0)
        }
      } finally {
        await page.close()
      }
    }
  })

  await t.test('the model provider picker can reuse an ordinary WorkOPC conversation', async () => {
    const sessionId = 'session-aadc3eaa-feeb-4e52-993d-8c172a95d019'
    const page = await openPanel(liveCatalog, 'no-linked-job', sessionId)
    try {
      await page.getByRole('button', { name: '新建应用', exact: true }).click()
      await page.getByLabel('应用名称', { exact: false }).fill('Fixture app')
      await page.locator('input[id$="-source-path"]').fill('/workspace/app')
      assert.equal(await page.getByLabel('交付会话', { exact: true }).count(), 0)
      assert.equal(await page.getByLabel('会话与模型提供商').count(), 0)
      await page.getByRole('button', { name: '创建并开始 AI 分析' }).click()
      await page.waitForFunction(() => window.submitted?.keepCurrentSession === true)
      assert.equal(await page.evaluate(() => window.submitted.session), sessionId)
      assert.equal(await page.evaluate(() => window.submitted.modelSelection), undefined)
      await page.getByRole('dialog').filter({ hasText: 'fixture import stopped' })
        .getByRole('button', { name: '关闭', exact: true }).first().click()
    } finally {
      await page.close()
    }
  })

  await t.test('an old success banner is hidden without hiding the application', async () => {
    const page = await openPanel(liveCatalog, 'old-published')
    try {
      await page.getByRole('heading', { name: 'linked-app', exact: true }).waitFor()
      assert.equal(await page.getByText('过期的成功提示', { exact: true }).count(), 0)
    } finally {
      await page.close()
    }
  })

  await t.test('a session conflict lets the user open a fresh conversation with the same source', async () => {
    const page = await openPanel(liveCatalog, 'no-linked-job', 'session-aadc3eaa-feeb-4e52-993d-8c172a95d019')
    try {
      await page.evaluate(() => { window.conflict = true })
      await page.getByRole('button', { name: '新建应用', exact: true }).click()
      await page.getByLabel('应用名称', { exact: false }).fill('Fixture app')
      await page.locator('input[id$="-source-path"]').fill('/workspace/app')
      await page.getByRole('button', { name: '创建并开始 AI 分析' }).click()
      const dialog = page.getByRole('dialog', { name: '当前会话已有交付任务' })
      await dialog.getByRole('button', { name: '暂停原任务，在本会话部署' }).waitFor()
      await dialog.getByRole('button', { name: '在新会话部署' }).click()
      await page.waitForFunction(() => window.submitted?.keepCurrentSession === false)
      assert.equal(await page.evaluate(() => window.submitted.source), '/workspace/app')
    } finally {
      await page.close()
    }
  })

  await t.test('an existing deployment conversation can also be reused', async () => {
    const page = await openPanel(liveCatalog, 'no-linked-job', 'aadc3eaa-feeb-4e52-993d-8c172a95d019')
    try {
      await page.getByRole('button', { name: '新建应用', exact: true }).click()
      await page.getByLabel('应用名称', { exact: false }).fill('Fixture app')
      await page.locator('input[id$="-source-path"]').fill('/workspace/app')
      await page.getByRole('button', { name: '创建并开始 AI 分析' }).click()
      await page.waitForFunction(() => window.submitted?.keepCurrentSession === true)
      assert.equal(await page.evaluate(() => window.submitted.modelSelection), undefined)
    } finally {
      await page.close()
    }
  })

  await t.test('without a current conversation the form starts a new session with automatic model selection', async () => {
    const page = await openPanel(liveCatalog, 'no-linked-job', 'opc-main-panel')
    try {
      await page.getByRole('button', { name: '新建应用', exact: true }).click()
      await page.getByLabel('应用名称', { exact: false }).fill('Fixture app')
      await page.locator('input[id$="-source-path"]').fill('/workspace/app')
      assert.equal(await page.getByLabel('会话与模型提供商').count(), 0)
      assert.equal(await page.getByRole('button', { name: '创建并开始 AI 分析' }).isDisabled(), false)
      await page.getByRole('button', { name: '创建并开始 AI 分析' }).click()
      await page.waitForFunction(() => window.submitted?.keepCurrentSession === false)
      assert.equal(await page.evaluate(() => window.submitted.modelSelection), undefined)
    } finally {
      await page.close()
    }
  })
})

test('same-slug task banners deduplicate and show submission_rejected status accurately', async t => {
  const bundle = await build({
    stdin: { resolveDir: fileURLToPath(new URL('../..', import.meta.url)), loader: 'jsx', contents: `
      import React from 'react'
      import { createRoot } from 'react-dom/client'
      import { AppsPanel } from './src/client/AppsPanel.tsx'

      const api = {
        appJobByAnalysisSession: async () => JSON.stringify(window.jobs.find(job => job.id === window.linkedId) ?? null),
        appJob: async id => JSON.stringify(window.jobs.find(job => job.id === id) ?? null),
        appCatalog: async () => JSON.stringify(window.catalog),
        appList: async () => JSON.stringify(window.jobs),
        appResources: async () => '{"resources":[]}',
        appModels: async () => '[]',
      }
      createRoot(document.getElementById('app')).render(<AppsPanel api={api} sessionId="aadc3eaa-feeb-4e52-993d-8c172a95d019" contextId="context" />)
    ` },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())

  const catalog = {
    apps: [
      { slug: 'giftfolio-dash', name: 'giftfolio-dash', status: 'running', current_version: 2, can_manage: true, app_url: 'https://giftfolio-dash.example.test' },
      { slug: 'other-app', name: '其他应用', status: 'running', current_version: 1, can_manage: true, app_url: 'https://other-app.example.test' },
    ],
  }
  const linkedGift = {
    id: 'linked-gift', slug: 'giftfolio-dash', name: 'giftfolio-dash', upgrade: true, status: 'ready',
    deploymentProgress: { phase: 'submission_rejected' }, error: '数据资源目标已变更',
    url: 'https://giftfolio-dash.example.test', events: [],
  }
  const staleGift = {
    id: 'stale-gift', slug: 'giftfolio-dash', name: 'giftfolio-dash', upgrade: true, status: 'ready',
    deploymentProgress: { phase: 'submission_rejected' }, error: '数据资源目标已变更',
    url: 'https://giftfolio-dash.example.test', events: [],
  }
  const otherJob = {
    id: 'other-job', slug: 'other-app', name: '其他应用', upgrade: true, status: 'review',
    url: 'https://other-app.example.test', events: [],
  }

  const openPanel = async (jobs, linkedId) => {
    const page = await browser.newPage({ viewport: { width: 920, height: 900 } })
    await page.setContent('<main id="app"></main>')
    await page.evaluate(({ catalog, jobs, linkedId }) => {
      window.catalog = catalog
      window.jobs = jobs
      window.linkedId = linkedId
    }, { catalog, jobs, linkedId })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    return page
  }

  await t.test('hides duplicate unfinished banner for the same slug and shows submission_rejected status', async () => {
    const page = await openPanel([linkedGift, staleGift], 'linked-gift')
    try {
      const backButton = page.getByRole('button', { name: '回到当前任务' })
      await backButton.waitFor()
      const linkedBanner = page.locator('.oa-draft-banner').filter({ has: backButton })
      await linkedBanner.locator('.oa-pill.oa-pill-danger', { hasText: '部署未提交' }).waitFor()
      await linkedBanner.getByText('数据资源目标已变更', { exact: true }).waitFor()
      assert.equal(await page.getByText('未完成的应用交付任务：', { exact: false }).count(), 0)
      assert.equal(await page.getByText('待配置与发布', { exact: true }).count(), 0)
    } finally {
      await page.close()
    }
  })

  await t.test('still surfaces unfinished task banner for a different slug', async () => {
    const page = await openPanel([linkedGift, staleGift, otherJob], 'linked-gift')
    try {
      await page.getByRole('button', { name: '回到当前任务' }).waitFor()
      await page.getByText('未完成的应用交付任务：其他应用').waitFor()
      assert.equal(await page.getByText('未完成的应用交付任务：giftfolio-dash').count(), 0)
    } finally {
      await page.close()
    }
  })

  await t.test('shows submission_rejected pill on resumable banner when no linked banner is displayed', async () => {
    const page = await openPanel([staleGift], 'none')
    try {
      const resumableBanner = page.locator('.oa-draft-banner').filter({ hasText: '未完成的应用交付任务：giftfolio-dash' })
      await resumableBanner.waitFor()
      await resumableBanner.locator('.oa-pill.oa-pill-danger', { hasText: '部署未提交' }).waitFor()
      assert.equal(await resumableBanner.getByText('待配置与发布', { exact: true }).count(), 0)
    } finally {
      await page.close()
    }
  })
})
