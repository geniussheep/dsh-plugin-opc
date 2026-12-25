import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const officialRegistry = 'https://registry.npmjs.org/'
const name = 'dsh-plugin-opc'
const mirrorSyncUrl = new URL(`${name}/sync`, 'https://registry-direct.npmmirror.com/')
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u
const releaseFiles = ['package.json', 'package-lock.json', 'lib/index.js', 'lib/client.js']
const defaultArchiveDirectory = join(root, 'node_modules', '.cache', 'opc-npm-releases')
const npmEntry = process.env.npm_execpath

function run(command, args, capture = false) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command === process.execPath ? 'npm' : command} ${args.slice(command === process.execPath ? 1 : 0).join(' ')} 执行失败`)
  return capture ? result.stdout.trim() : undefined
}

const git = (...args) => run('git', args, true)
const npm = (config, args, capture = false) => run(process.execPath, [
  npmEntry, ...args, '--registry', config.registry,
  ...(config.userconfig ? ['--userconfig', config.userconfig] : []),
], capture)
const readJson = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
const checksum = bytes => 'sha512-' + createHash('sha512').update(bytes).digest('base64')

const betaSuffix = /-beta(?:-[1-9]\d*)?$/u
const stripBeta = version => version.replace(betaSuffix, '')
const isBetaVersion = version => betaSuffix.test(version) && stableVersion.test(stripBeta(version))

function nextStable(latest) {
  const match = stableVersion.exec(latest)
  if (!match) throw new Error(`无法确认 npm 的最新正式版 ${latest}。`)
  const [, major, minor, patch] = match
  return `${major}.${minor}.${Number(patch) + 1}`
}

function requirePendingVersion(branch, candidate, version, latest, customVersion) {
  if (!customVersion) {
    const expectedStable = nextStable(latest)
    if (!isBetaVersion(candidate) || stripBeta(candidate) !== expectedStable) {
      throw new Error(`${branch} 需要待发布的 ${expectedStable}-beta-1（或同版本 beta），当前为 ${candidate}。`)
    }
    return
  }
  if (!isBetaVersion(candidate)) {
    throw new Error(`${branch} 需要已测试的待发布 beta 版本，当前为 ${candidate}。`)
  }
  if (!stableVersion.test(latest)) throw new Error(`无法确认 npm 的最新正式版 ${latest}。`)
  const baseline = latest.split('.').map(BigInt)
  for (const [index, part] of version.split('.').map(BigInt).entries()) {
    if (part > baseline[index]) return
    if (part < baseline[index]) break
  }
  throw new Error(`--version ${version} 必须高于 npm 当前版本 ${latest}。`)
}

const usage = `npm run release:npm -- [操作] [参数]

操作：--init | --check | --resume | --retry-publish | --help
省略操作时同步并发布待发布版本。若当前是已生成的发布分支，则继续核验。

发布参数：
  --version <版本>            指定更高的正式版本，默认从当前 beta 推导
  --remote <远端>             默认 origin
  --branch <分支>             默认 release
  --sync / --no-sync          默认将本地发布分支快进到远端
  --git-tag <auto|名称|none>    自定义 Git Tag，只指定此参数时保留在本地，none 不打标签
  --push-tag / --no-push-tag  官方 registry 默认创建并推送 v<版本>
  --npm-registry <HTTPS URL>  默认 https://registry.npmjs.org/
  --npm-tag <标签>             默认 latest
  --npm-userconfig <路径>     指定已有的 npm 用户配置文件
  --pack-dir <路径>           安装包输出目录
  --wait-seconds <秒>          默认等待公开 600 秒
  --poll-seconds <秒>          默认每 10 秒检查一次

初始化参数（配合 --init）：
  --git-name <姓名>          设置当前仓库的 Git 作者名
  --git-email <邮箱>          设置当前仓库的 Git 提交邮箱
  --git-url <URL>             设置所选 Git 远端的地址
  --login                    执行 npm login
  --skip-install             跳过 npm ci
`

function parseOptions() {
  const { values } = parseArgs({
    allowNegative: true,
    options: {
      init: { type: 'boolean' },
      check: { type: 'boolean' },
      resume: { type: 'boolean' },
      'retry-publish': { type: 'boolean' },
      help: { type: 'boolean' },
      version: { type: 'string' },
      remote: { type: 'string', default: 'origin' },
      branch: { type: 'string', default: 'release' },
      sync: { type: 'boolean' },
      'git-tag': { type: 'string' },
      'push-tag': { type: 'boolean' },
      'npm-registry': { type: 'string', default: officialRegistry },
      'npm-tag': { type: 'string', default: 'latest' },
      'npm-userconfig': { type: 'string' },
      'pack-dir': { type: 'string', default: defaultArchiveDirectory },
      'wait-seconds': { type: 'string', default: '600' },
      'poll-seconds': { type: 'string', default: '10' },
      'git-name': { type: 'string' },
      'git-email': { type: 'string' },
      'git-url': { type: 'string' },
      login: { type: 'boolean' },
      'skip-install': { type: 'boolean' },
    },
  })
  const actions = ['init', 'check', 'resume', 'retry-publish', 'help'].filter(action => values[action])
  if (actions.length > 1) throw new Error('每次只能指定一种操作。')
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string' && value.trim() === '') throw new Error(`--${key} 需要有效值。`)
  }
  if (!values.init && ['git-name', 'git-email', 'git-url', 'login', 'skip-install'].some(key => values[key] !== undefined)) {
    throw new Error('Git 初始配置、登录和安装参数需要配合 --init。')
  }
  if (/^https?:\/\//iu.test(values['git-url'] ?? '')) {
    const gitUrl = new URL(values['git-url'])
    if (gitUrl.username || gitUrl.password) throw new Error('请通过 Git 凭据管理器登录，不要在 --git-url 中嵌入凭据。')
  }
  const registry = new URL(values['npm-registry'])
  if (registry.protocol !== 'https:' || registry.username || registry.password || registry.search || registry.hash) {
    throw new Error('--npm-registry 需要不含凭据、查询参数和片段的 HTTPS 地址。')
  }
  if (!registry.pathname.endsWith('/')) registry.pathname += '/'
  const useOfficialRegistry = registry.href === officialRegistry
  const gitTag = values['git-tag'] ?? (values['push-tag'] || useOfficialRegistry ? 'auto' : undefined)
  const pushTag = values['push-tag'] ?? (values['git-tag'] === undefined && useOfficialRegistry)
  if (gitTag === 'none' && pushTag) throw new Error('--git-tag none 不能与 --push-tag 一起使用。')
  const seconds = key => {
    const value = Number(values[key])
    if (!Number.isInteger(value) || value < 1 || value > 3600) throw new Error(`--${key} 需要 1 到 3600 秒。`)
    return value
  }
  return {
    action: actions[0],
    version: values.version,
    remote: values.remote,
    branch: values.branch,
    sync: values.sync ?? true,
    gitTag: gitTag === 'none' ? undefined : gitTag,
    pushTag,
    registry: registry.href,
    npmTag: values['npm-tag'],
    userconfig: values['npm-userconfig'] && resolve(root, values['npm-userconfig']),
    archiveDirectory: resolve(root, values['pack-dir']),
    waitMs: seconds('wait-seconds') * 1000,
    pollMs: seconds('poll-seconds') * 1000,
    gitName: values['git-name'],
    gitEmail: values['git-email'],
    gitUrl: values['git-url'],
    login: values.login,
    skipInstall: values['skip-install'],
  }
}

async function registryMetadata(config) {
  const url = new URL(name, config.registry)
  url.searchParams.set('verify', Date.now())
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { accept: 'application/vnd.npm.install-v1+json', 'cache-control': 'no-cache' },
  })
  if (!response.ok) throw new Error(`npm registry 返回 HTTP ${response.status}`)
  return response.json()
}

function requireCleanCheckout() {
  if (git('status', '--porcelain')) throw new Error('请先处理工作区的未提交修改。')
}

function fetchRelease(config) {
  run('git', ['fetch', '--no-tags', config.remote, `refs/heads/${config.branch}`])
  return git('rev-parse', 'FETCH_HEAD')
}

function requireReleaseBase(config, base, commit = base) {
  const remote = fetchRelease(config)
  if (remote !== base && remote !== commit) {
    throw new Error(`${config.remote}/${config.branch} 已更新，请核对发布版本与远端源码。`)
  }
  return remote
}

function pack(config, version) {
  mkdirSync(config.archiveDirectory, { recursive: true })
  const [packed] = JSON.parse(npm(config, ['pack', '--json', '--pack-destination', config.archiveDirectory], true))
  const expectedFilename = `${name}-${version}.tgz`
  if (packed.name !== name || packed.version !== version || basename(packed.filename) !== expectedFilename) {
    throw new Error('npm 打包结果的名称或版本不匹配。')
  }
  for (const path of ['package.json', 'lib/index.js', 'lib/client.js']) {
    if (!packed.files.some(file => file.path === path)) throw new Error(`发布包缺少 ${path}。`)
  }
  const path = join(config.archiveDirectory, expectedFilename)
  const integrity = checksum(readFileSync(path))
  if (integrity !== packed.integrity) throw new Error('本地发布包校验失败。')
  return { path, integrity }
}

function checkArchiveDirectory(config) {
  const local = relative(root, config.archiveDirectory)
  if (isAbsolute(local) || local === '..' || local.startsWith(`..${sep}`)) return
  if (!local || local.split(sep)[0] === '.git') throw new Error('--pack-dir 不能指向项目根目录或 .git。')
  try {
    git('check-ignore', '-q', '--', join(local, 'release.tgz'))
  } catch {
    throw new Error('--pack-dir 请指定仓库外目录，或一个已被 Git 忽略的目录。')
  }
}

async function verifyPublished(config, version, integrity) {
  const deadline = Date.now() + config.waitMs
  let nextReport = 0
  while (Date.now() < deadline) {
    const metadata = await registryMetadata(config).catch(() => undefined)
    const published = metadata?.versions?.[version]
    if (published && published.dist.integrity !== integrity) {
      throw new Error(`npm 上的 ${name}@${version} 与本地包内容不一致。`)
    }
    if (published && metadata['dist-tags']?.[config.npmTag] === version) {
      const tarball = new URL(published.dist.tarball)
      if (tarball.protocol !== 'https:' || tarball.username || tarball.password) throw new Error('npm 返回了无效的 HTTPS 下载地址。')
      const response = await fetch(tarball, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined)
      const bytes = response?.ok ? await response.arrayBuffer().catch(() => undefined) : undefined
      if (bytes) {
        if (checksum(Buffer.from(bytes)) !== integrity) throw new Error('公开下载的 npm 包校验失败。')
        return
      }
    }
    if (Date.now() >= nextReport) {
      console.log(`等待 npm 公开 ${name}@${version} 并更新 ${config.npmTag}…`)
      nextReport = Date.now() + 60_000
    }
    await delay(Math.max(0, Math.min(config.pollMs, deadline - Date.now())))
  }
  throw new Error(`暂未验证到可下载的 ${config.npmTag}。请用相同参数加 --resume 继续核对。`)
}

function initialize(config) {
  if (config.gitName) git('config', '--local', 'user.name', config.gitName)
  if (config.gitEmail) git('config', '--local', 'user.email', config.gitEmail)
  if (config.gitUrl) {
    const remotes = git('remote').split(/\r?\n/u)
    if (remotes.includes(config.remote)) git('remote', 'set-url', config.remote, config.gitUrl)
    else git('remote', 'add', config.remote, config.gitUrl)
  }
  if (!config.skipInstall) npm(config, ['ci'])
  if (config.login) npm(config, ['login'])
  git('var', 'GIT_AUTHOR_IDENT')
  git('var', 'GIT_COMMITTER_IDENT')
  npm(config, ['whoami'])
  console.log('初始化完成。可使用 --check 检查下次发布。')
}

function publicationTag(config, version, commit, { alreadyPublished = false } = {}) {
  if (!config.gitTag) return
  const tag = config.gitTag === 'auto' ? `v${version}` : config.gitTag
  const ref = `refs/tags/${tag}`
  if (tag.startsWith('-')) throw new Error('Git Tag 名称不能以连字符开头。')
  git('check-ref-format', ref)
  if (config.pushTag && tag.startsWith('v') && config.registry !== officialRegistry) {
    throw new Error('推送 v 开头的 Tag 会启动 npm 官方发布流程。自定义 registry 请选用其他 Git Tag 名称。')
  }
  const refs = git('ls-remote', config.remote, ref, `${ref}^{}`).split(/\r?\n/u).map(line => line.split('\t'))
  const remote = refs.find(([, path]) => path === `${ref}^{}`)?.[0] ?? refs.find(([, path]) => path === ref)?.[0]
  const existsLocally = git('for-each-ref', '--format=%(refname)', ref).split(/\r?\n/u).includes(ref)
  let expected = commit
  if (alreadyPublished && remote && remote !== commit) {
    try {
      git('merge-base', '--is-ancestor', remote, commit)
      const manifest = JSON.parse(git('show', `${remote}:package.json`))
      if (manifest.name === name && manifest.version === version) expected = remote
    } catch {}
  }
  if ((remote && remote !== expected) || (existsLocally && git('rev-parse', `${ref}^{commit}`) !== expected)) {
    throw new Error(`Git Tag ${tag} 已存在并指向其他提交。`)
  }
  return { tag, ref, remote, existsLocally }
}

function syncRelease(config, version, base, commit) {
  const refspecs = []
  const branchRef = `refs/heads/${config.branch}`
  if (requireReleaseBase(config, base, commit) !== commit) refspecs.push(`HEAD:${branchRef}`)
  const tag = publicationTag(config, version, commit)
  if (tag) {
    if (!tag.existsLocally) {
      if (tag.remote) run('git', ['fetch', '--no-tags', config.remote, `${tag.ref}:${tag.ref}`])
      else run('git', ['tag', '-a', tag.tag, '-m', `Release ${name} ${version}`, commit])
    }
    if (config.pushTag && !tag.remote) refspecs.push(`${tag.ref}:${tag.ref}`)
  }
  if (refspecs.length) run('git', ['push', '--atomic', '--no-follow-tags', config.remote, ...refspecs])
  const remote = git('ls-remote', '--exit-code', config.remote, branchRef).split(/\s+/u)[0]
  if (remote !== commit) throw new Error('npm 已验证，但远端分支未指向本次发布提交。')
  if (tag && config.pushTag && publicationTag(config, version, commit)?.remote !== commit) {
    throw new Error(`未能核验远端 Git Tag ${tag.tag}。`)
  }
  run('git', ['switch', config.branch])
  run('git', ['merge', '--ff-only', commit])
  console.log(`已同步 ${config.remote}/${config.branch} ${commit.slice(0, 12)}。`)
  if (tag) console.log(`Git Tag ${tag.tag} 已${config.pushTag ? '推送' : '创建到本地'}。`)
}

async function syncNpmMirror(config) {
  if (config.registry !== officialRegistry) return
  try {
    const response = await fetch(mirrorSyncUrl, { method: 'PUT', signal: AbortSignal.timeout(15_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    console.log(`已触发国内镜像同步：${mirrorSyncUrl.href}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    console.error(`触发国内镜像同步失败（${reason}），不影响本次 npm 发布，可稍后手动执行：curl -X PUT ${mirrorSyncUrl.href}`)
  }
}

async function main() {
  const config = parseOptions()
  let mode = config.action
  if (mode === 'help') {
    console.log(usage)
    return
  }
  const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number)
  if (nodeMajor < 24 || (nodeMajor === 24 && nodeMinor < 9)) throw new Error('请使用 Node.js 24.9 或更新版本。')
  if (!npmEntry) throw new Error('请用 npm run release:npm 执行。')
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/u.test(config.remote) || config.branch.startsWith('-')) {
    throw new Error('Git 远端或分支名称无效。')
  }
  git('check-ref-format', `refs/heads/${config.branch}`)
  if (readJson('package.json').name !== name) throw new Error('当前项目不是 dsh-plugin-opc。')
  if (mode === 'init') {
    initialize(config)
    return
  }
  requireCleanCheckout()
  const branch = git('branch', '--show-current')
  const checkoutVersion = readJson('package.json').version
  if (!mode && stableVersion.test(checkoutVersion) && branch === `chore/release-${checkoutVersion}`) mode = 'resume'
  const continuing = mode === 'resume' || mode === 'retry-publish'
  if (!continuing && branch !== config.branch) throw new Error(`请在 ${config.branch} 分支上开始。`)
  if (config.sync && !continuing) run('git', ['merge', '--ff-only', fetchRelease(config)])
  checkArchiveDirectory(config)
  const manifest = readJson('package.json')
  const head = git('rev-parse', 'HEAD')
  const version = (continuing ? undefined : config.version) ?? stripBeta(manifest.version)
  if (!stableVersion.test(version)) throw new Error(`不支持的发布版本 ${version}。请指定正式版本号，例如 0.2.0。`)
  if (continuing && config.version !== undefined && config.version !== version) {
    throw new Error(`--version 指定 ${config.version}，当前源码对应正式版本 ${version}。`)
  }
  let base = head
  if (continuing) {
    if (branch !== `chore/release-${version}` || manifest.version !== version) {
      throw new Error('请在脚本创建的正式版本发布分支上继续。')
    }
    base = git('rev-parse', 'HEAD^')
  }
  const candidate = continuing ? JSON.parse(git('show', `${base}:package.json`)).version : manifest.version
  const customVersion = config.version !== undefined || (continuing && !(isBetaVersion(candidate) && stripBeta(candidate) === version))
  requireReleaseBase(config, base, head)
  if (!continuing) {
    const metadata = await registryMetadata(config)
    const tagged = metadata['dist-tags']?.[config.npmTag]
    const latest = tagged ?? metadata['dist-tags']?.latest
    if (manifest.version === version && tagged === version) {
      console.log(`${name}@${version} 已是 npm ${config.npmTag}。`)
      if (config.gitTag) {
        const tag = publicationTag(config, version, head, { alreadyPublished: true })
        if (mode !== 'check' && !tag?.remote) {
          await verifyPublished(config, version, pack(config, version).integrity)
          syncRelease(config, version, head, head)
        }
      }
      return
    }
    requirePendingVersion(config.branch, candidate, version, latest, customVersion)
    if (metadata.versions?.[version]) throw new Error(`npm 上已存在 ${name}@${version}。`)
    publicationTag(config, version)
    git('var', 'GIT_AUTHOR_IDENT')
    git('var', 'GIT_COMMITTER_IDENT')
    npm(config, ['whoami'])
    console.log(`发布计划 ${manifest.version} → ${version}，npm ${config.npmTag} 的版本基准为 ${latest}。`)
    if (mode === 'check') return

    run('git', ['switch', '-c', `chore/release-${version}`])
    npm(config, ['version', version, '--no-git-tag-version'])
    npm(config, ['run', 'build'])
    npm(config, ['test'])
    const lock = readJson('package-lock.json')
    if (readJson('package.json').version !== version || lock.version !== version ||
        lock.packages?.['']?.version !== version || !readFileSync(join(root, 'lib/client.js'), 'utf8').includes(JSON.stringify(version))) {
      throw new Error('版本清单、锁文件和客户端构建产物不一致。')
    }
    run('git', ['add', '--', ...releaseFiles])
    run('git', ['diff', '--cached', '--check'])
    run('git', ['commit', '-m', `chore: release ${version}`])
    requireCleanCheckout()
  }

  const commit = git('rev-parse', 'HEAD')
  publicationTag(config, version, commit)
  const archive = pack(config, version)
  if (mode !== 'resume') {
    requireReleaseBase(config, base, commit)
    const current = await registryMetadata(config)
    if (!current.versions?.[version]) {
      requirePendingVersion(config.branch, candidate, version, current['dist-tags']?.[config.npmTag] ?? current['dist-tags']?.latest, customVersion)
      if (continuing) npm(config, ['whoami'])
      npm(config, ['publish', archive.path, '--access', 'public', '--tag', config.npmTag])
    }
  }
  await verifyPublished(config, version, archive.integrity)
  console.log(`已验证 ${name}@${version} 为 npm ${config.npmTag}，公开安装包完整性一致。`)
  syncRelease(config, version, base, commit)
  await syncNpmMirror(config)
}

try {
  await main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
