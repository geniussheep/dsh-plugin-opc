import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'

function releaseFixture(t: TestContext, betaVersion = '0.1.85-beta') {
  const root = mkdtempSync(join(tmpdir(), 'opc-npm-release-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const repo = join(root, 'repo')
  mkdirSync(repo)
  mkdirSync(join(repo, 'scripts'))
  mkdirSync(join(repo, 'lib'))
  cpSync(new URL('../scripts/release-npm.mjs', import.meta.url), join(repo, 'scripts/release-npm.mjs'))
  const metadata = join(root, 'metadata.json')
  const npm = join(root, 'npm.mjs')
  const preload = join(root, 'registry.mjs')
  const publishLog = join(root, 'published.txt')
  const mirrorLog = join(root, 'mirror.txt')
  const archive = join(root, 'archives')
  writeFileSync(publishLog, '')
  writeFileSync(mirrorLog, '')
  writeFileSync(metadata, JSON.stringify({ 'dist-tags': { latest: '0.1.84' }, versions: {} }))
  writeFileSync(preload, `
    import { appendFileSync, readFileSync } from 'node:fs'
    globalThis.fetch = async (url, init) => {
      const target = typeof url === 'string' ? new URL(url) : url
      if (target.hostname === 'registry-direct.npmmirror.com' && target.pathname === '/dsh-plugin-opc/sync') {
        appendFileSync(process.env.RELEASE_FIXTURE_MIRROR_LOG, (init?.method ?? 'GET') + ' ' + target.href + '\\n')
        if (process.env.RELEASE_FIXTURE_MIRROR_FAIL === '1') return new Response('mirror error', { status: 502 })
        return Response.json({ ok: true, id: 'sync-1' })
      }
      if (target.pathname === '/archive.tgz') return new Response('release package')
      const registry = JSON.parse(readFileSync(process.env.RELEASE_FIXTURE_METADATA, 'utf8'))
      if (process.env.RELEASE_FIXTURE_DELAY === '1') return Response.json({ 'dist-tags': { latest: '0.1.84' }, versions: {} })
      return Response.json(registry)
    }
  `)
  writeFileSync(npm, `
    import { createHash } from 'node:crypto'
    import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
    import { join } from 'node:path'
    const [, , action, value] = process.argv
    const option = name => process.argv[process.argv.indexOf(name) + 1]
    const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
    const filename = 'dsh-plugin-opc-' + manifest.version + '.tgz'
    const integrity = 'sha512-' + createHash('sha512').update('release package').digest('base64')
    if (action === 'version') {
      writeFileSync('package.json', JSON.stringify({ ...manifest, version: value }))
      writeFileSync('package-lock.json', JSON.stringify({ version: value, packages: { '': { version: value } } }))
    } else if (action === 'run' && value === 'build') {
      writeFileSync('lib/client.js', JSON.stringify(manifest.version))
    } else if (action === 'pack') {
      writeFileSync(join(option('--pack-destination'), filename), 'release package')
      console.log(JSON.stringify([{ name: manifest.name, version: manifest.version, filename, integrity,
        files: ['package.json', 'lib/index.js', 'lib/client.js'].map(path => ({ path })) }]))
    } else if (action === 'publish') {
      appendFileSync(process.env.RELEASE_FIXTURE_PUBLISH_LOG, manifest.version + '\\n')
      writeFileSync(process.env.RELEASE_FIXTURE_METADATA, JSON.stringify({
        'dist-tags': { [option('--tag')]: manifest.version },
        versions: { [manifest.version]: { dist: { integrity, tarball: 'https://registry.npmjs.org/archive.tgz' } } },
      }))
    } else if (action !== 'test' && action !== 'whoami') {
      throw new Error('Unexpected npm command ' + action)
    }
  `)
  function git(...args: string[]) {
    const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }
  function manifest(version: string) {
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'dsh-plugin-opc', version }))
    writeFileSync(join(repo, 'package-lock.json'), JSON.stringify({ version, packages: { '': { version } } }))
    writeFileSync(join(repo, 'lib/client.js'), JSON.stringify(version))
  }
  git('init', '--bare', join(root, 'origin.git'))
  git('init', '-b', 'release')
  git('config', 'user.name', 'Release tests')
  git('config', 'user.email', 'releases@example.test')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'tag.gpgSign', 'false')
  git('remote', 'add', 'origin', join(root, 'origin.git'))
  manifest('0.1.84')
  writeFileSync(join(repo, 'lib/index.js'), '')
  git('add', '.')
  git('commit', '-m', 'Stable release')
  const stable = git('rev-parse', 'HEAD')
  manifest(betaVersion)
  git('commit', '-am', 'Beta ready for release')
  git('push', 'origin', 'release')

  function release(args: string[] = [], registryDelay = false, mirrorFail = false) {
    return spawnSync(process.execPath, ['--import', preload, join(repo, 'scripts/release-npm.mjs'),
      '--pack-dir', archive, '--wait-seconds', '1', '--poll-seconds', '1', ...args], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 10000,
      env: { ...process.env, npm_execpath: npm, RELEASE_FIXTURE_METADATA: metadata,
        RELEASE_FIXTURE_PUBLISH_LOG: publishLog, RELEASE_FIXTURE_DELAY: registryDelay ? '1' : '0',
        RELEASE_FIXTURE_MIRROR_LOG: mirrorLog, RELEASE_FIXTURE_MIRROR_FAIL: mirrorFail ? '1' : '0' },
    })
  }

  return { git, release, stable, published: () => readFileSync(publishLog, 'utf8').trim(), mirrorSynced: () => readFileSync(mirrorLog, 'utf8').trim() }
}

test('the default publish fast-forwards release and pushes its version tag', t => {
  const f = releaseFixture(t)
  f.git('switch', '--detach', f.stable)
  f.git('update-ref', 'refs/heads/release', f.stable)
  f.git('switch', 'release')
  const result = f.release()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.1.85')
  assert.equal(f.mirrorSynced(), 'PUT https://registry-direct.npmmirror.com/dsh-plugin-opc/sync')
  assert.equal(f.git('branch', '--show-current'), 'release')
  const commit = f.git('rev-parse', 'HEAD')
  assert.equal(f.git('ls-remote', 'origin', 'refs/heads/release'), `${commit}\trefs/heads/release`)
  assert.equal(f.git('ls-remote', 'origin', 'refs/tags/v0.1.85^{}'), `${commit}\trefs/tags/v0.1.85^{}`)
})

test('an explicit newer stable version overrides the beta version', t => {
  const f = releaseFixture(t)
  const result = f.release(['--version', '0.2.0'])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.2.0')
  assert.equal(f.git('tag', '--list'), 'v0.2.0')
})

test('checking an older version rejects it without publishing or tagging', t => {
  const f = releaseFixture(t)
  const result = f.release(['--check', '--version', '0.1.83'])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /必须高于.*0\.1\.84/u)
  assert.equal(f.published(), '')
  assert.equal(f.git('tag', '--list'), '')
})

test('rerunning during registry processing resumes without uploading twice', t => {
  const f = releaseFixture(t)
  const first = f.release([], true)
  assert.equal(first.status, 1)
  assert.match(first.stderr, /暂未验证/u)
  assert.equal(f.git('branch', '--show-current'), 'chore/release-0.1.85')
  const resumed = f.release()
  assert.equal(resumed.status, 0, resumed.stderr)
  assert.equal(f.published(), '0.1.85')
  assert.equal(f.git('tag', '--list'), 'v0.1.85')
})

test('an already-published version keeps its tag after release moves forward', t => {
  const f = releaseFixture(t)
  assert.equal(f.release().status, 0)
  const tag = f.git('ls-remote', 'origin', 'refs/tags/v0.1.85^{}')
  f.git('commit', '--allow-empty', '-m', 'Follow-up on release')
  f.git('push', 'origin', 'release')
  const result = f.release()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.1.85')
  assert.equal(f.git('ls-remote', 'origin', 'refs/tags/v0.1.85^{}'), tag)
})

test('an unrelated local tag still blocks a rerun', t => {
  const f = releaseFixture(t)
  assert.equal(f.release().status, 0)
  f.git('tag', '-f', 'v0.1.85', f.stable)
  const result = f.release()
  assert.equal(result.status, 1)
  assert.match(result.stderr, /已存在并指向其他提交/u)
})

test('mirror sync failure warns without failing the release', t => {
  const f = releaseFixture(t)
  const result = f.release([], false, true)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.1.85')
  assert.equal(f.mirrorSynced(), 'PUT https://registry-direct.npmmirror.com/dsh-plugin-opc/sync')
  assert.match(result.stderr, /registry-direct\.npmmirror\.com\/dsh-plugin-opc\/sync/u)
})

test('numbered beta version publishes to its derived stable version', t => {
  const f = releaseFixture(t, '0.1.85-beta-2')
  const result = f.release()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.1.85')
  assert.equal(f.git('tag', '--list'), 'v0.1.85')
})

test('explicit newer stable version works from numbered beta version', t => {
  const f = releaseFixture(t, '0.2.0-beta-1')
  const result = f.release(['--version', '0.2.0'])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(f.published(), '0.2.0')
  assert.equal(f.git('tag', '--list'), 'v0.2.0')
})
