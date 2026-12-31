import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

async function renderWorkbench(t, { updatePayload, canOpenPluginDetail }) {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { WorkbenchHome } from './src/client/Workbench.tsx'
        import { LocaleProvider } from './src/client/i18n.tsx'
        import { workbenchStyles } from './src/client/workbenchStyles.ts'

        const style = document.createElement('style')
        style.textContent = workbenchStyles
        document.head.append(style)

        window.openPluginCalls = 0
        const api = {
          checkPluginUpdate: async () => JSON.stringify(${JSON.stringify(updatePayload)}),
        }
        const onOpenPluginDetail = () => {
          window.openPluginCalls += 1
          return ${JSON.stringify(canOpenPluginDetail)}
        }

        createRoot(document.querySelector('#root')).render(
          <LocaleProvider>
            <div className="opc-panel">
              <WorkbenchHome onSelect={() => {}} api={api} visible onOpenPluginDetail={onOpenPluginDetail} />
            </div>
          </LocaleProvider>
        )
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    loader: { '.png': 'dataurl', '.woff2': 'dataurl' },
    define: {
      'process.env.NODE_ENV': '"production"',
      __OPC_PLUGIN_VERSION__: '"0.2.2"',
    },
  })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-breakpad'] })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(3000)
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ type: 'module', content: bundle.outputFiles[0].text })
  await page.locator('.opc-home-intro-title-row').waitFor()
  return page
}

test('shows inline update badge beside version without modal and opens plugin detail on click', async t => {
  const page = await renderWorkbench(t, {
    updatePayload: { currentVersion: '0.2.2', latestVersion: '0.3.0', hasUpdate: true },
    canOpenPluginDetail: true,
  })
  const badge = page.locator('.opc-home-intro-title-row .opc-home-update-badge')
  await badge.waitFor()
  assert.match(await badge.textContent(), /v0\.3\.0/)
  assert.equal(await page.locator('.opc-guide-modal-backdrop').count(), 0)
  assert.equal(await page.locator('.opc-update-modal').count(), 0)
  assert.equal(await page.locator('.opc-home-intro-title-row .opc-home-version').textContent(), 'v0.2.2')

  const [versionBox, badgeBox] = await Promise.all([
    page.locator('.opc-home-version').boundingBox(),
    badge.boundingBox(),
  ])
  assert.ok(versionBox && badgeBox)
  assert.ok(badgeBox.x >= versionBox.x + versionBox.width - 2)
  assert.ok(Math.abs(badgeBox.y - versionBox.y) < 10)

  await badge.click()
  assert.equal(await page.evaluate(() => window.openPluginCalls), 1)
  assert.equal(await badge.isVisible(), true)
  assert.equal(await page.locator('.opc-update-fallback').count(), 0)
})

test('shows inline fallback hint when plugin detail navigation is unavailable', async t => {
  const page = await renderWorkbench(t, {
    updatePayload: { currentVersion: '0.2.2', latestVersion: '0.3.0', hasUpdate: true },
    canOpenPluginDetail: false,
  })
  const badge = page.locator('.opc-home-update-badge')
  await badge.waitFor()
  await badge.click()
  assert.equal(await page.evaluate(() => window.openPluginCalls), 1)
  const fallback = page.locator('.opc-update-fallback')
  await fallback.waitFor()
  assert.equal(await fallback.getAttribute('role'), 'status')
  assert.equal(await page.locator('.opc-guide-modal-backdrop').count(), 0)
})

test('hides update badge and modal when no update is available', async t => {
  const page = await renderWorkbench(t, {
    updatePayload: { currentVersion: '0.2.2', latestVersion: '0.2.2', hasUpdate: false },
    canOpenPluginDetail: true,
  })
  await page.waitForTimeout(150)
  assert.equal(await page.locator('.opc-home-update-badge').count(), 0)
  assert.equal(await page.locator('.opc-update-modal').count(), 0)
  assert.equal(await page.locator('.opc-guide-modal-backdrop').count(), 0)
})
