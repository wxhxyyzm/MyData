# MyData

个人日常记录应用的代码仓库，包含当前版本与几代历史实现。

记录的内容分为待办、训练日志、日记等，数据存放在云端，登录后可在多设备间同步。仓库只包含代码与设计文档，不包含任何账号、线上配置或真实数据。

## 当前版本

**[`wxh-life-v2/`](wxh-life-v2/README.md)** — 以「房间」组织功能的 React 单页应用，是目前维护的版本。完整的功能说明、运行方式与开发约定见该目录下的 README。

```bash
cd wxh-life-v2
npm install
cp .env.example .env    # 填入自己的云服务配置
npm run dev
```

构建产物输出到 `site/`，可用仓库内的零依赖 `server.js` 起静态服务预览。

## 仓库结构

| 路径 | 说明 | 状态 |
| --- | --- | --- |
| `wxh-life-v2/` | 当前版本：玄关 / 健身房 / 书房 + 大厅 | 维护中 |
| `wxh-life/` | 上一版 React 实现 | 已归档 |
| `workout/`、`study/`、`health/` | 早期的单文件 HTML 原型 | 已归档 |
| `wxh-life-P0-spec.md`、`wxh-life-migration-spec*.md` | 立项与迁移阶段的设计记录 | 历史文档 |

归档目录只作为演进记录保留，不再维护。早期原型里的服务地址与密钥均已替换为占位值，需要自行配置才能运行。

## 配置与安全

- 所有服务地址、客户端 key 都通过环境变量注入，仓库里只保留 `.env.example` 占位文件。
- `.env`、数据导出快照、本地工作区日志、构建产物均已被 `.gitignore` 排除，不要为了「留档」把它们提交进来。
- 前端构建产物中的配置对浏览器是可见的，因此它们属于公开配置；数据隔离由服务端的行级权限策略负责，不要把服务端密钥放进前端代码。
- 仓库自带 `.githooks/pre-commit`：执行 `npm install` 后由 `prepare` 脚本自动启用，提交时拦截 `.env`、备份快照、工作区日志、构建产物，以及暂存内容里疑似真实凭据（JWT、私钥、应用 ID 等）。也可手动自查：

```bash
git diff --cached --name-only | grep -iE "(\.env$|backups/|secret|\.workbuddy)"
```

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
