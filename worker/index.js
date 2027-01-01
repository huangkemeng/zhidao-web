// Workers 部署入口：静态资源由 wrangler.toml 的 [assets] 托管，本脚本只在返回
// HTML 时把运行时环境变量注入 window.__ZHIDAO_CONFIG__，其余请求原样透传。
// 这样部署完成后只改 Worker 变量（VITE_API_BASE_URL，与 Vite 构建时同名）即可
// 切换后端，不需要重新构建。
const CONFIG_GLOBAL = '__ZHIDAO_CONFIG__'

// 值里若出现 < 等字符会提前闭合 script 标签，统一转义
function escapeForScript(json) {
  return json.replace(/</g, '\\u003c')
}

function inject(html, config) {
  const script = `<script>window.${CONFIG_GLOBAL}=${escapeForScript(JSON.stringify(config))};</script>`
  if (html.includes('</head>')) return html.replace('</head>', `${script}</head>`)
  return script + html
}

export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request)
    const type = res.headers.get('content-type') || ''
    if (!type.includes('text/html')) return res

    const base = (env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
    const html = inject(await res.text(), { apiBaseUrl: base })
    const headers = new Headers(res.headers)
    headers.delete('content-length')
    headers.delete('etag')
    return new Response(html, { status: res.status, statusText: res.statusText, headers })
  },
}
