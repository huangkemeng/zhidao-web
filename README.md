# 知到 Web

知到（zhidao）的前端项目，基于 React + TypeScript + Vite，通过 HTTP API 与后端交互。

## 本地开发

```bash
npm install
npm run dev
```

默认请求 `http://localhost:8787`（可配合本地运行的 zhidao-serverless 使用）。

后端地址通过环境变量 `VITE_API_BASE_URL` 配置，在项目根目录创建 `.env.local`：

```bash
VITE_API_BASE_URL=https://api.example.com
```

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
