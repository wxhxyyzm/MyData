# WXH 的数据空间

一个以「房间」组织的个人记录应用：待办、训练日志与每日复盘。数据存放在云端，登录后可在多设备间同步；面向个人使用，不提供公开注册。

## 功能

| 模块 | 路径 | 内容 |
| --- | --- | --- |
| 大厅 | `/hall` | 今日总览、房间入口、数据备份 |
| 玄关 | `/foyer` | 待办清单（排序 / 置顶 / 归档 / 批量操作）、灵感速记 |
| 健身房 | `/gym` | 训练记录、统计图表、历史检索 |
| 书房 | `/diary` | 日记：固定模板、心情、长文整理、关键词检索、写作热力图 |

房间配置集中在 `src/lib/rooms.js`，导航、大厅卡片与主题色都从这里读取。

## 技术栈

- **构建**：Vite（rolldown 内核）+ React 18 + React Router 6
- **样式**：Tailwind 3 + CSS 变量（主题与字号刻度见 `src/styles/tokens.css`）
- **数据与登录**：云服务 SDK，数据库为 PostgREST 风格接口，按用户隔离
- **图表**：手写内联 SVG，无第三方图表库
- **PWA**：`vite-plugin-pwa`，可添加到手机桌面

## 快速开始

需要 Node.js 18 或更高版本。

```bash
npm install
cp .env.example .env    # 填入自己的云服务配置
npm run dev             # 开发服务器 http://localhost:5190
npm run build           # 生产构建，产物在 site/
npm start               # 用零依赖的 server.js 起静态服务
```

### 环境变量

缺少任一变量时页面会直接报错并指出缺项，避免表现为难以排查的「登录不了」。

| 变量 | 说明 |
| --- | --- |
| `VITE_CLOUD_ENDPOINT` | 云服务接入地址 |
| `VITE_CLOUD_OAUTH_RELAY` | 登录跳转中继地址 |
| `VITE_CLOUD_PUBLISHABLE_KEY` | 客户端公开 key |

三个值都从自己的云服务控制台获取，`.env.example` 只提供占位。`.env` 已被 `.gitignore` 排除。

安全边界：`VITE_` 前缀的变量会被打进前端 bundle，浏览器可见，属于公开配置；真正的数据隔离由服务端行级权限策略负责。**服务端密钥绝不能放进这些变量。**

## 构建与部署

产物目录是 `site/` 而不是 `dist/`，后者被 `.gitignore` 排除，打包时会漏传。

`server.js` 是零依赖静态服务（仅用 Node 内置模块）：监听 `PORT`、绑定 `0.0.0.0`、SPA 路由回落到 `index.html`、带扩展名的资源缺失返回 404、HTML 不缓存而带哈希的静态资源长缓存。构建在本地完成，部署时只上传产物并启动服务。

## 数据模型

数据表按所属用户隔离（RLS），书房日记对同一日期有唯一约束。新增或删除表时必须同步修改 `src/lib/backup.js` 的 `BACKUP_TABLES`，否则备份会漏表或报「表不存在」。

大厅右上角可导出全量 JSON 快照，也支持导入恢复。建议定期导出备份，不要依赖托管方在异常状态下提供数据导出。

## 开发约定

- 响应式断点统一为 **768px**，CSS 媒体查询与 `useIsDesktop()` 必须保持一致，否则 JS 分支和样式会错开一档。
- 字号统一使用 `src/styles/tokens.css` 的 `--fs-*` 刻度，组件里不写数字 `fontSize`。`:root` 为移动端值，`@media (min-width: 768px)` 收紧一档。
- 输入框使用 `--fs-input`（移动端 16px）：iOS 上小于 16px 时聚焦会自动放大整页。
- 字体只用系统字体栈，不依赖外部 CDN。
- 可滚动的 `flex: 1` 容器必须配 `minHeight: 0`；移动端弹层与键盘避让统一用 `src/lib/mobile.js`。

### 添加新房间

1. 在 `src/lib/rooms.js` 的 `ROOMS` 中加一项，导航入口与大厅卡片会自动出现
2. 在 `src/styles/tokens.css` 添加同名 `[data-room="xxx"]` 主题变量
3. 在 `src/App.jsx` 加路由（页面用 `lazy()` 按需加载）
4. 页面用 `<AppShell room="xxx" tabs={...}>` 包裹，即获得统一的响应式外框
5. 若涉及新表，同步加入 `BACKUP_TABLES`

## 目录结构

```
src/
  components/     通用组件（AppShell、Charts、BackupSheet…）
  hooks/          useAuth、useToast、useMediaQuery
  icons/          内联 SVG 图标
  lib/            cloud、overview（缓存）、backup、llm、mobile、rooms
  pages/
    HallPage.jsx
    LoginPage.jsx
    foyer/        玄关
    gym/          健身房
    diary/        书房
  styles/         tokens.css、components.css、global.css
server.js         零依赖静态服务
```

## 隐私

`.env`、备份快照、工作区日志和构建产物都被 `.gitignore` 排除，请不要为了留档把它们提交进仓库。仓库中出现的任何地址与 key 都只是占位示例。
