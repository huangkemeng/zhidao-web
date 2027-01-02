# 知到 Web

知到（zhidao）的前端项目，基于 React + TypeScript + Vite，通过 HTTP API 与后端交互。

页面：今日（逾期 / 今天要做 / 未计划 / 已完成）、目标（列表、四象限、看板、详情）、日历、回顾（按周）、团队、我的。目标详情里阶段顺序即路线图、阶段内事项顺序即执行序，支持手动上移 / 下移，并标出「当前阶段」。

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/huangkemeng/zhidao-web)

## 部署到 Cloudflare Workers

点上面的 **Deploy to Cloudflare Workers** 按钮即可把本项目部署为 Workers 站点：登录 Cloudflare 后选择仓库即可（仓库里的 `wrangler.toml` 已声明 `./dist` 为静态资源目录、开启 `single-page-application` 回退刷新深层链接不会 404，并会在返回页面时注入运行时配置）。也可以本地部署：

```bash
npx wrangler login
npm run deploy
```

### 先准备好后端

本项目只有前端，需要一个提供 `/api/*` 的后端才能登录使用。后端由 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless) 提供（Cloudflare Workers + Neon PostgreSQL，免费额度即可跑通）：打开该仓库，按它的说明点一键部署按钮、配好 `DATABASE_URL` 与 `AUTH_SECRET`，就能得到形如 `https://zhidao-serverless.<你的子域>.workers.dev` 的地址。

这个地址就是下面要填的 `VITE_API_BASE_URL`。

### 部署后只需设置一个运行时变量

后端地址统一用变量 `VITE_API_BASE_URL`：`worker/index.js` 会在返回 `index.html` 时把 Worker 的同名环境变量注入 `window.__ZHIDAO_CONFIG__`，前端据此发请求。克隆源码直接部署也能用，之后想改后端地址只需要改变量，**不需要重新构建**：

- Cloudflare 控制台：Worker → **Settings → Variables and Secrets** 添加**运行时**变量：

  | 变量名 | 值 | 说明 |
  | --- | --- | --- |
  | `VITE_API_BASE_URL` | 你的后端地址，如 `https://zhidao-serverless.<你的子域>.workers.dev` | 必填，需带 `https://`，结尾斜杠会被自动去掉 |

- 命令行部署：`npx wrangler deploy --var VITE_API_BASE_URL:https://zhidao-serverless.<你的子域>.workers.dev`，或写入 `wrangler.toml` 的 `[vars]` 段。
- 不设置该变量时，前端默认请求**同源** `/api/*`，适合 API 与前端部署在同一个域名下的场景。

同一个变量名在两种场景生效：本地开发 / 构建预览时由 Vite 从 `.env.local` 等文件读取并内联进产物；部署到 Workers 后由 Worker 在运行时注入页面，改完保存即生效。两者同时存在时以运行时注入为准。

### 其他注意事项

1. **后端放行站点域名**。前端跨域直连后端，需要在后端 CORS 白名单中加入 Worker 的域名（`<worker>.<子域>.workers.dev` 或自定义域名），否则浏览器会拦下所有请求。
2. **仓库公开可访问**。一键部署按钮要求仓库是公开的，且仓库根目录能读到 `wrangler.toml`；若项目放在子目录，需要在部署配置里补上工作目录。

登录与会话数据保存在浏览器 localStorage，部署完成后重新登录一次即可。

## 本地开发

```bash
npm install
npm run dev
```

默认请求 `http://localhost:8787`（可配合本地运行的 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless) 使用）。

后端地址通过环境变量 `VITE_API_BASE_URL` 配置，在项目根目录创建 `.env.local`：

```bash
VITE_API_BASE_URL=https://zhidao-serverless.<你的子域>.workers.dev
```

本地不想起后端时，把 `VITE_API_BASE_URL` 直接指向你自己部署的 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless) 地址即可，部署方式见该仓库说明。

接口文档地址为 `<API 地址>/swagger`。

## 构建

```bash
npm run build
npm run preview
npm run lint
```

构建产物输出到 `dist/`。`npm run preview` 预览的是构建产物，后端地址以构建时的 `VITE_API_BASE_URL` 为准，未设置时请求同源。

## 目录结构

```
src/
  components/   通用组件
  lib/          API 封装、类型、日期与路由工具
  pages/        页面（今日 / 目标 / 日历 / 回顾 / 团队 / 我的）
  state/        全局状态与会话管理
worker/
  index.js      Workers 部署入口：托管静态资源并向页面注入运行时配置
```
