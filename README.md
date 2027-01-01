# 知到 Web

知到（zhidao）的前端项目，基于 React + TypeScript + Vite，通过 HTTP API 与后端交互。

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/huangkemeng/zhidao-web)

## 部署到 Cloudflare Workers

点上面的 **Deploy to Cloudflare Workers** 按钮即可把本项目部署为 Workers 静态站点：登录 Cloudflare 后选择仓库，构建命令填 `npm run build`，部署命令填 `npx wrangler deploy`（仓库里的 `wrangler.toml` 已声明 `./dist` 为静态资源目录，并开启 `single-page-application` 回退，刷新深层链接不会 404）。

也可以本地部署：

```bash
npx wrangler login
npm run deploy
```

### 先准备好后端

本项目只有前端，需要一个提供 `/api/*` 的后端才能登录使用。后端由 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless) 提供（Cloudflare Workers + Neon PostgreSQL，免费额度即可跑通）：打开该仓库，按它的说明点一键部署按钮、配好 `DATABASE_URL` 与 `AUTH_SECRET`，就能得到形如 `https://zhidao-serverless.<你的子域>.workers.dev` 的地址。

这个地址就是下面要填的 `VITE_API_BASE_URL`。

### 部署前必须做

1. **配置后端地址**。Vite 在构建时把 `VITE_API_BASE_URL` 内联进产物，而这个变量写在本地 `.env.local` / `.env.production` 里，两者都被 `.gitignore` 忽略，仓库中只有 `.env.example`。因此全新克隆的仓库构建时没有该变量，接口请求会退回 `http://localhost:8787` 而全部失败。
   - 在 Cloudflare 控制台的 Worker → **Settings → Build → Variables and Secrets** 里新增构建变量（不是运行时变量）：

     | 变量名 | 值 | 说明 |
     | --- | --- | --- |
     | `VITE_API_BASE_URL` | 你的后端地址，如 `https://zhidao-serverless.<你的子域>.workers.dev` | 必填，需带 `https://`，结尾斜杠会被自动去掉 |

   - 变量名必须带 `VITE_` 前缀，否则不会注入前端产物。
   - 改完变量要重新构建部署一次才生效，改的是「构建」变量而不是运行时环境变量。
2. **后端放行站点域名**。前端跨域直连后端，需要在后端 CORS 白名单中加入 Worker 的域名（`<worker>.<子域>.workers.dev` 或自定义域名），否则浏览器会拦下所有请求。
3. **仓库公开可访问**。一键部署按钮要求仓库是公开的，且仓库根目录能读到 `wrangler.toml`；若项目放在子目录，需要在部署配置里补上工作目录。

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

构建产物输出到 `dist/`。

## 目录结构

```
src/
  components/   通用组件
  lib/          API 封装、类型、日期与路由工具
  pages/        页面
  state/        全局状态与会话管理
```
