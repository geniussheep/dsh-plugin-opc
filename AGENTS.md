## 插件版本与 npm 发布

1. 每次合并提交到 `release` 时，检查当前 `release` 的版本号：
   - 若当前版本没有 `-beta` 编号（如刚发布正式版 `0.1.77`），先核对 [npm 官方 registry](https://registry.npmjs.org/dsh-plugin-opc/latest) 上已发布的最新正式版本，将补丁位加 1 并加上 `-beta-1`（例如 `0.1.77` → `0.1.78-beta-1`）。
   - 若当前版本已有 `-beta`：无编号（如 `0.2.0-beta`）则补上 `-1`（`0.2.0-beta-1`）；已有编号（如 `0.2.0-beta-1`）则将 `beta-` 后的编号加 1（`0.2.0-beta-2`）。
2. 修改版本时同步更新 `package.json` 和 `package-lock.json`，执行 `npm run build` 更新插件构建产物，并核对三处版本一致。
3. `release` 上的 beta 版本用于测试。等用户确认测试通过并授权发布 npm 后，从已测试版本去掉 `-beta` 及后面的自增编号（例如将 `0.2.0-beta-2` 改为 `0.2.0`），同步锁文件和构建产物，再按仓库的 npm 发布流程操作。

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/<feature-slug>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root, created lazily when needed). See `docs/agents/domain.md`.
