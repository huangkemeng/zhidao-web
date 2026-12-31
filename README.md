# 知到 Web

知到（zhidao）的前端项目，基于 React + TypeScript + Vite，对接部署在 Cloudflare Workers 上的 Serverless API。

## 本地开发

```bash
npm install
npm run dev
```

默认请求 `https://zhidaoapi.bin01.com`，接口文档见 <https://zhidaoapi.bin01.com/swagger>。

需要切换后端时，在项目根目录创建 `.env.local`：

```bash
VITE_API_BASE_URL=https://zhidaoapi.bin01.com
```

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
