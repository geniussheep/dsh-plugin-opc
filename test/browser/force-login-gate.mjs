import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

async function bundleHarness() {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { OpcForceLoginGate } from './src/client/OpcForceLoginGate.tsx'
        import { LocaleProvider } from './src/client/i18n.tsx'

        window.__calls = { startLogin: 0, cancelLogin: 0, retryRestore: 0, configUpdates: [] }
        let listener = null
        let current = window.__initialState
        const api = {
          state: async () => JSON.stringify(current),
          async *watchState(signal) {
            while (!signal.aborted) {
              const next = await new Promise(resolve => {
                listener = resolve
                signal.addEventListener('abort', () => resolve(null), { once: true })
              })
              if (next === null || signal.aborted) return
              yield JSON.stringify(next)
            }
          },
          startLogin: async () => {
            window.__calls.startLogin += 1
            current = { ...current, loginInProgress: true, loginAuthorizeUrl: 'https://aiwork.benlai.com/auth' }
            listener?.(current)
            return JSON.stringify({ authorizeUrl: 'https://aiwork.benlai.com/auth' })
          },
          cancelLogin: async () => {
            window.__calls.cancelLogin += 1
            current = { ...current, loginInProgress: false, loginAuthorizeUrl: undefined }
            listener?.(current)
          },
          retryRestore: async () => {
            window.__calls.retryRestore += 1
          },
          opcConfigTest: async () => JSON.stringify({ ok: true, status: 200, latency_ms: 12 }),
          opcConfigUpdate: async payload => {
            const parsed = JSON.parse(payload)
            window.__calls.configUpdates.push(parsed)
            current = { ...current, opcConfig: { ...(current.opcConfig || {}), platformBaseUrl: parsed.platform_base } }
            listener?.(current)
            return JSON.stringify({ platform_base: parsed.platform_base, platform_base_changed: true })
          },
        }
        window.__pushState = next => {
          current = next
          listener?.(next)
        }
        const host = document.querySelector('#overlay-slot')
        createRoot(host).render(
          <LocaleProvider>
            <OpcForceLoginGate api={api} isWorkOpcHost={Boolean(window.__isWorkOpcHost)} />
          </LocaleProvider>
        )
      `,
    },
    bundle: true,
    write: false,
    loader: { '.png': 'dataurl', '.woff2': 'dataurl' },
  })
  return result.outputFiles[0].text
}

test('force login gate handles restoring, restore_failed, signed_out, login flow, gateway update, and theme', async () => {
  const script = await bundleHarness()
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-breakpad', '--disable-crash-reporter'],
  })
  try {
    const page = await browser.newPage()
    await page.setContent('<div id="root"><button type="button">Workspace</button><div id="overlay-slot"></div></div>')
    await page.addStyleTag({
      content: `
        body { --dsw-alias-bg-base: rgb(255, 255, 255); --dsw-alias-label-primary: rgb(15, 23, 42); }
        body[data-ds-dark-theme] { --dsw-alias-bg-base: rgb(15, 23, 42); --dsw-alias-label-primary: rgb(248, 250, 252); }
      `,
    })
    await page.evaluate(() => {
      window.__isWorkOpcHost = true
      window.__initialState = {
        requireLogin: true,
        signedIn: false,
        authStatus: 'restoring',
        loginInProgress: false,
        opcConfig: { platformBaseUrl: 'https://aiwork.benlai.com' },
        context: null,
      }
    })
    await page.addScriptTag({ content: script })
    await page.locator('.opc-force-login-gate').waitFor({ state: 'visible' })
    assert.equal(await page.evaluate(() => document.getElementById('root')?.inert), true)
    assert.equal(await page.evaluate(() => {
      const gate = document.querySelector('.opc-force-login-gate')
      const root = document.getElementById('root')
      return gate !== null && root !== null && !root.contains(gate)
    }), true)
    assert.match(await page.locator('.opc-force-login-gate').innerText(), /正在恢复|Restoring/)

    await page.evaluate(() => {
      window.__pushState({
        requireLogin: true,
        signedIn: false,
        authStatus: 'restore_failed',
        restoreError: { code: 'NETWORK_ERROR', message: '无法连接企业认证服务' },
        loginInProgress: false,
        opcConfig: { platformBaseUrl: 'https://aiwork.benlai.com' },
        context: null,
      })
    })
    await page.locator('.opc-force-login-gate[data-auth-status="restore_failed"]').waitFor({ state: 'visible' })
    await page.getByRole('button', { name: /重试连接|Retry Connection/ }).click()
    assert.equal(await page.evaluate(() => window.__calls.retryRestore), 1)
    assert.ok(await page.getByRole('button', { name: /重新登录|Sign In Again/ }).isVisible())

    await page.evaluate(() => {
      window.__pushState({
        requireLogin: true,
        signedIn: false,
        authStatus: 'signed_out',
        lastSignOutReason: { code: 'SESSION_REVOKED', message: '会话已失效，请重新登录', at: '2026-12-25T08:00:00.000Z' },
        loginInProgress: false,
        opcConfig: { platformBaseUrl: 'https://aiwork.benlai.com' },
        context: null,
      })
    })
    await page.locator('.opc-force-login-gate[data-auth-status="signed_out"]').waitFor({ state: 'visible' })
    const gateText = await page.locator('.opc-force-login-gate').innerText()
    assert.match(gateText, /会话已失效/)
    assert.equal(await page.getByRole('button', { name: /跳过|关闭|Skip|Close/ }).count(), 0)

    const lightBg = await page.locator('.opc-force-login-gate').evaluate(el => getComputedStyle(el).backgroundColor)
    await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
    const darkBg = await page.locator('.opc-force-login-gate').evaluate(el => getComputedStyle(el).backgroundColor)
    assert.notEqual(lightBg, darkBg)

    await page.getByRole('button', { name: /修改平台网关|Change Platform Gateway/ }).click()
    const input = page.locator('.opc-force-login-gateway input')
    await input.fill('https://opc.internal.example')
    await page.getByRole('button', { name: /保存网关|Save Gateway/ }).click()
    await page.waitForFunction(() => window.__calls.configUpdates.length === 1)
    assert.equal(await page.evaluate(() => window.__calls.configUpdates[0].platform_base), 'https://opc.internal.example')

    await page.getByRole('button', { name: /企业微信|WeCom/ }).click()
    await page.getByRole('button', { name: /重新打开授权页|Reopen Auth Page/ }).waitFor({ state: 'visible' })
    await page.getByRole('button', { name: /取消登录|Cancel/ }).click()
    assert.equal(await page.evaluate(() => window.__calls.startLogin), 1)
    assert.equal(await page.evaluate(() => window.__calls.cancelLogin), 1)

    await page.evaluate(() => {
      window.__pushState({
        requireLogin: true,
        signedIn: true,
        authStatus: 'signed_in',
        loginInProgress: false,
        context: { subject: 'alice', tenant: 't1', spaces: ['t1'], contextId: 'ctx1' },
      })
    })
    await page.locator('.opc-force-login-gate').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.getElementById('root')?.inert), false)
  } finally {
    await browser.close()
  }
})

test('force login gate stays hidden when requireLogin is false', async () => {
  const script = await bundleHarness()
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-breakpad', '--disable-crash-reporter'],
  })
  try {
    const page = await browser.newPage()
    await page.setContent('<div id="root"><button type="button">Workspace</button><div id="overlay-slot"></div></div>')
    await page.evaluate(() => {
      window.__isWorkOpcHost = false
      window.__initialState = {
        requireLogin: false,
        signedIn: false,
        authStatus: 'signed_out',
        loginInProgress: false,
        context: null,
      }
    })
    await page.addScriptTag({ content: script })
    await page.waitForTimeout(100)
    assert.equal(await page.locator('.opc-force-login-gate').count(), 0)
    assert.equal(await page.evaluate(() => document.getElementById('root')?.inert), false)
  } finally {
    await browser.close()
  }
})

test('force login gate never re-applies stale inert set by another overlay on startup', async () => {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { OpcForceLoginGate } from './src/client/OpcForceLoginGate.tsx'
        import { LocaleProvider } from './src/client/i18n.tsx'

        let resolveState
        const statePromise = new Promise(resolve => { resolveState = resolve })
        window.__resolveState = payload => resolveState(JSON.stringify(payload))
        const api = {
          state: () => statePromise,
          async *watchState(signal) {
            await new Promise(resolve => signal.addEventListener('abort', resolve, { once: true }))
          },
          startLogin: async () => JSON.stringify({ authorizeUrl: 'https://aiwork.benlai.com/auth' }),
          cancelLogin: async () => {},
        }
        createRoot(document.querySelector('#overlay-slot')).render(
          <LocaleProvider>
            <OpcForceLoginGate api={api} isWorkOpcHost={true} />
          </LocaleProvider>
        )
      `,
    },
    bundle: true,
    write: false,
    loader: { '.png': 'dataurl', '.woff2': 'dataurl' },
  })
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-breakpad', '--disable-crash-reporter'],
  })
  try {
    const page = await browser.newPage()
    await page.setContent('<div id="root"><button type="button" id="ws-btn">Workspace</button><div id="overlay-slot"></div></div>')
    await page.evaluate(() => {
      window.__workspaceClicks = 0
      document.getElementById('ws-btn').addEventListener('click', () => {
        window.__workspaceClicks += 1
      })
      document.getElementById('root').inert = true
    })
    await page.addScriptTag({ content: result.outputFiles[0].text })
    await page.waitForTimeout(80)
    assert.equal(await page.locator('.opc-force-login-gate').count(), 0)
    await page.evaluate(() => {
      document.getElementById('root').inert = false
      window.__resolveState({
        requireLogin: true,
        signedIn: true,
        authStatus: 'signed_in',
        loginInProgress: false,
        context: { subject: 'alice', tenant: 't1', spaces: ['t1'], contextId: 'ctx1' },
      })
    })
    await page.waitForTimeout(80)
    assert.equal(await page.locator('.opc-force-login-gate').count(), 0)
    assert.equal(await page.evaluate(() => document.getElementById('root')?.inert), false)
    await page.locator('#ws-btn').click({ timeout: 2000 })
    assert.equal(await page.evaluate(() => window.__workspaceClicks), 1)
  } finally {
    await browser.close()
  }
})

test('force login gate uses embedded auth window bridge and cancels when user closes it', async () => {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { createRoot } from 'react-dom/client'
        import { OpcForceLoginGate } from './src/client/OpcForceLoginGate.tsx'
        import { LocaleProvider } from './src/client/i18n.tsx'

        window.__embedded = { opened: [], closed: 0, startEmbedded: 0, startExternal: 0, cancelled: 0 }
        let onClosedCb = null
        let resolveOpen = null
        window.__WORKOPC_AUTH_WINDOW__ = {
          open: async url => {
            window.__embedded.opened.push(url)
            await new Promise(resolve => { resolveOpen = resolve })
          },
          close: async () => { window.__embedded.closed += 1 },
          onClosed: cb => { onClosedCb = cb; return () => { onClosedCb = null } },
        }
        window.__resolveOpen = () => { resolveOpen?.(); resolveOpen = null }
        window.__simulateUserCloseAuthWindow = () => { onClosedCb?.() }
        let listener = null
        let resolveAuthorize = null
        let current = {
          requireLogin: true,
          signedIn: false,
          authStatus: 'signed_out',
          loginInProgress: false,
          opcConfig: { platformBaseUrl: 'https://aiwork.benlai.com' },
          context: null,
        }
        const api = {
          state: async () => JSON.stringify(current),
          async *watchState(signal) {
            while (!signal.aborted) {
              const next = await new Promise(resolve => {
                listener = resolve
                signal.addEventListener('abort', () => resolve(null), { once: true })
              })
              if (next === null || signal.aborted) return
              yield JSON.stringify(next)
            }
          },
          startLogin: async () => {
            window.__embedded.startExternal += 1
            return JSON.stringify({ authorizeUrl: 'https://aiwork.benlai.com/ext' })
          },
          startLoginEmbedded: async () => {
            window.__embedded.startEmbedded += 1
            current = { ...current, loginInProgress: true, loginAuthorizeUrl: undefined }
            listener?.(current)
            await new Promise(resolve => { resolveAuthorize = resolve })
            current = { ...current, loginInProgress: true, loginAuthorizeUrl: 'https://aiwork.benlai.com/wecom/login' }
            listener?.(current)
            return JSON.stringify({ authorizeUrl: 'https://aiwork.benlai.com/wecom/login' })
          },
          cancelLogin: async () => {
            window.__embedded.cancelled += 1
            current = { ...current, loginInProgress: false, loginAuthorizeUrl: undefined }
            listener?.(current)
          },
        }
        window.__resolveAuthorize = () => { resolveAuthorize?.(); resolveAuthorize = null }
        window.__pushState = next => {
          current = next
          listener?.(next)
        }
        createRoot(document.querySelector('#overlay-slot')).render(
          <LocaleProvider>
            <OpcForceLoginGate api={api} isWorkOpcHost={true} />
          </LocaleProvider>
        )
      `,
    },
    bundle: true,
    write: false,
    loader: { '.png': 'dataurl', '.woff2': 'dataurl' },
  })
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-breakpad', '--disable-crash-reporter'],
  })
  try {
    const page = await browser.newPage()
    await page.setContent('<div id="root"><div id="overlay-slot"></div></div>')
    await page.addScriptTag({ content: result.outputFiles[0].text })
    await page.locator('.opc-force-login-gate[data-auth-status="signed_out"]').waitFor({ state: 'visible' })
    assert.equal(await page.locator('.opc-force-login-card img').count(), 1)
    assert.match(await page.locator('.opc-force-login-card').innerText(), /登录 WorkOPC|Sign in to WorkOPC/)
    assert.match(await page.locator('.opc-force-login-card').innerText(), /使用企业微信账号登录工作区|Sign in to your workspace with WeCom/)
    assert.doesNotMatch(await page.locator('.opc-force-login-card').innerText(), /当前平台网关|Platform Gateway/)
    assert.ok(await page.getByRole('button', { name: /修改平台网关|Change Platform Gateway/ }).isVisible())

    await page.getByRole('button', { name: /企业微信登录|Sign in with WeCom/ }).click()
    await page.waitForFunction(() => window.__embedded.startEmbedded === 1)
    await page.waitForTimeout(50)
    assert.equal(await page.getByText(/等待浏览器完成授权|Waiting for Browser Authorization|重新打开授权页|Reopen Auth Page|取消登录|Cancel/).count(), 0)
    const openingBtn = page.getByRole('button', { name: /正在打开企业微信|Opening WeCom/ })
    assert.ok(await openingBtn.isVisible())
    assert.equal(await openingBtn.isDisabled(), true)

    await page.evaluate(() => window.__resolveAuthorize())
    await page.waitForFunction(() => window.__embedded.opened.length === 1)
    await page.waitForTimeout(50)
    assert.equal(await page.getByText(/等待浏览器完成授权|Waiting for Browser Authorization|重新打开授权页|Reopen Auth Page|取消登录|Cancel/).count(), 0)
    assert.ok(await page.getByRole('button', { name: /正在打开企业微信|Opening WeCom/ }).isDisabled())

    assert.deepEqual(await page.evaluate(() => ({
      opened: window.__embedded.opened,
      startEmbedded: window.__embedded.startEmbedded,
      startExternal: window.__embedded.startExternal,
    })), {
      opened: ['https://aiwork.benlai.com/wecom/login'],
      startEmbedded: 1,
      startExternal: 0,
    })

    await page.evaluate(() => window.__resolveOpen())
    await page.evaluate(() => window.__simulateUserCloseAuthWindow())
    await page.waitForFunction(() => window.__embedded.cancelled === 1)
    const idleBtn = page.getByRole('button', { name: /企业微信登录|Sign in with WeCom/ })
    await idleBtn.waitFor({ state: 'visible' })
    assert.equal(await idleBtn.isDisabled(), false)
  } finally {
    await browser.close()
  }
})
