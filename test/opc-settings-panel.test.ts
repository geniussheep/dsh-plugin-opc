import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { OpcSettingsPanel, getDesktopRelaunch } from '../src/client/OpcSettingsPanel.tsx'
import { NoticeModal } from '../src/client/NoticeModal.tsx'
import { McpServiceDetail } from '../src/client/McpServiceDetail.tsx'

test('OpcSettingsPanel omits app domain root input and apps.example.com placeholder', () => {
  const html = renderToStaticMarkup(
    React.createElement(OpcSettingsPanel, {
      api: {} as never,
      onClose: () => {},
    }),
  )
  assert.ok(html.includes('-platform-base'))
  assert.ok(html.includes('-workbench-name'))
  assert.ok(html.includes('-default-port'))
  assert.ok(!html.includes('-domain-root'))
  assert.ok(!html.includes('apps.example.com'))
  assert.ok(!html.includes('应用内网根域名后缀'))
})

test('NoticeModal renders a borderless ✕ header close button and a single footer close button by default', () => {
  const html = renderToStaticMarkup(
    React.createElement(NoticeModal, {
      open: true,
      variant: 'success',
      message: '平台配置已保存并立即生效。',
      onClose: () => {},
    }),
  )
  assert.ok(html.includes('>✕</button>'))
  assert.equal((html.match(/>关闭</g) ?? []).length, 1)
})

test('NoticeModal omits default footer close button when hideDefaultClose is true', () => {
  const html = renderToStaticMarkup(
    React.createElement(NoticeModal, {
      open: true,
      variant: 'success',
      message: '平台配置已保存并立即生效。',
      onClose: () => {},
      hideDefaultClose: true,
      actions: React.createElement(
        React.Fragment,
        null,
        React.createElement('button', { type: 'button' }, '稍后'),
        React.createElement('button', { type: 'button' }, '立即重启 WorkOPC'),
      ),
    }),
  )
  assert.ok(html.includes('>✕</button>'))
  assert.ok(html.includes('>稍后</button>'))
  assert.ok(html.includes('>立即重启 WorkOPC</button>'))
  assert.equal((html.match(/>关闭</g) ?? []).length, 0)
})

test('getDesktopRelaunch returns dshDesktop.relaunch only when available as a function', () => {
  const target = globalThis as { dshDesktop?: { relaunch?: unknown } }
  const previous = target.dshDesktop
  try {
    target.dshDesktop = undefined
    assert.equal(getDesktopRelaunch(), undefined)
    const relaunch = async () => {}
    target.dshDesktop = { relaunch }
    assert.equal(getDesktopRelaunch(), relaunch)
  } finally {
    if (previous === undefined) {
      delete target.dshDesktop
    } else {
      target.dshDesktop = previous
    }
  }
})

test('McpServiceDetail omits DSH mount button and connection badge', () => {
  const html = renderToStaticMarkup(
    React.createElement(McpServiceDetail as unknown as React.ComponentType<Record<string, unknown>>, {
      api: {} as never,
      service: { service_id: 'svc-1', name: '来福基础服务', tools: [{ name: 'search', description: 'query' }] },
      contextId: 'ctx-1',
      tenantId: '10001',
      spaceLabel: '技术交付中心',
      mountAvailable: true,
      mounted: false,
      busy: false,
      onToggleMount: () => {},
      onBack: () => {},
    }),
  )
  assert.ok(html.includes('来福基础服务'))
  assert.ok(!html.includes('挂载到 DSH'))
  assert.ok(!html.includes('卸载'))
})
