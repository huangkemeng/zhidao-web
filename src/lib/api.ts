import type {
  AuthResp,
  CalendarResp,
  GoalListResp,
  GoalResp,
  OkResp,
  ReviewWeekResp,
  StageResp,
  TaskItem,
  TaskPayload,
  TaskResp,
  TeamResp,
  TodayResp,
  User,
} from './types'

const TOKEN_KEY = 'zhidao_token'
// 请求超时时间：3 分钟。
const REQUEST_TIMEOUT_MS = 3 * 60 * 1000

// 后端地址统一用变量 VITE_API_BASE_URL，按优先级取值：Worker 部署时由
// worker/index.js 注入的运行时配置 → 构建时内联的 VITE_API_BASE_URL → 本地
// 开发默认 localhost:8787；生产构建两者都没有时走同源（请求 <当前域名>/api/*）。
interface RuntimeConfig {
  apiBaseUrl?: string
}
const RUNTIME_CONFIG = (window as { __ZHIDAO_CONFIG__?: RuntimeConfig }).__ZHIDAO_CONFIG__
const API_BASE_URL = (
  RUNTIME_CONFIG?.apiBaseUrl ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:8787' : '')
).replace(/\/+$/, '')

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // 忽略存储不可用
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // 忽略存储不可用
  }
}

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method: string
  path: string
  body?: unknown
  auth?: boolean
}

async function request<T>(opts: RequestOptions): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.auth !== false) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}/api${opts.path}`, {
      method: opts.method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
    })
  } catch (err) {
    window.clearTimeout(timer)
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(0, 'timeout', '请求超时，请重试')
    }
    throw new ApiError(0, 'network_error', '网络异常，请检查网络后重试')
  }
  window.clearTimeout(timer)
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  const payload = (data ?? {}) as { code?: string; message?: string }
  if (res.status === 401) {
    clearToken()
    window.dispatchEvent(new Event('zhidao:unauthorized'))
    throw new ApiError(401, 'unauthorized', payload.message || '登录已过期，请重新登录')
  }
  if (!res.ok) {
    throw new ApiError(res.status, payload.code || 'error', payload.message || '操作失败，请重试')
  }
  return data as T
}

export const api = {
  register: (body: { nickname: string; email: string; password: string }) =>
    request<AuthResp>({ method: 'POST', path: '/auth/register', body, auth: false }),
  login: (body: { email: string; password: string }) =>
    request<AuthResp>({ method: 'POST', path: '/auth/login', body, auth: false }),
  me: () => request<{ user: User }>({ method: 'GET', path: '/me' }),
  updateMe: (body: { nickname: string }) =>
    request<{ user: User }>({ method: 'PUT', path: '/me', body }),

  listGoals: () => request<GoalListResp>({ method: 'GET', path: '/goals' }),
  getGoal: (id: string) => request<GoalResp>({ method: 'GET', path: `/goals/${id}` }),
  createGoal: (body: { title: string; description: string; dueDate: string }) =>
    request<GoalResp>({ method: 'POST', path: '/goals', body }),
  updateGoal: (
    id: string,
    body: { title: string; description: string; dueDate: string },
  ) => request<GoalResp>({ method: 'PUT', path: `/goals/${id}`, body }),
  deleteGoal: (id: string) => request<OkResp>({ method: 'DELETE', path: `/goals/${id}` }),

  addMember: (goalId: string, email: string) =>
    request<{ user: User }>({ method: 'POST', path: `/goals/${goalId}/members`, body: { email } }),
  removeMember: (goalId: string, userId: string, transferTo?: string) => {
    const query = transferTo ? `?transferTo=${encodeURIComponent(transferTo)}` : ''
    return request<OkResp>({
      method: 'DELETE',
      path: `/goals/${goalId}/members/${userId}${query}`,
    })
  },

  createStage: (
    goalId: string,
    body: { title: string; description: string; startDate: string; dueDate: string },
  ) => request<StageResp>({ method: 'POST', path: `/goals/${goalId}/stages`, body }),
  updateStage: (
    id: string,
    body: { title: string; description: string; startDate: string; dueDate: string },
  ) => request<StageResp>({ method: 'PUT', path: `/stages/${id}`, body }),
  deleteStage: (id: string) => request<OkResp>({ method: 'DELETE', path: `/stages/${id}` }),
  reorderStages: (goalId: string, ids: string[]) =>
    request<OkResp>({ method: 'POST', path: `/goals/${goalId}/stages/reorder`, body: { ids } }),

  createTask: (body: TaskPayload) => request<TaskResp>({ method: 'POST', path: '/tasks', body }),
  updateTask: (id: string, body: TaskPayload) =>
    request<TaskResp>({ method: 'PUT', path: `/tasks/${id}`, body }),
  startTask: (id: string) => request<TaskResp>({ method: 'POST', path: `/tasks/${id}/start` }),
  completeTask: (id: string) =>
    request<TaskResp>({ method: 'POST', path: `/tasks/${id}/complete` }),
  endLoop: (id: string) => request<TaskResp>({ method: 'POST', path: `/tasks/${id}/end-loop` }),
  deleteTask: (id: string) => request<OkResp>({ method: 'DELETE', path: `/tasks/${id}` }),
  reorderTasks: (ids: string[]) =>
    request<OkResp>({ method: 'POST', path: '/tasks/reorder', body: { ids } }),

  today: (scope: 'mine' | 'all') =>
    request<TodayResp>({ method: 'GET', path: `/today?scope=${scope}` }),
  calendar: (start: string, end: string) =>
    request<CalendarResp>({
      method: 'GET',
      path: `/calendar?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
    }),
  team: () => request<TeamResp>({ method: 'GET', path: '/team' }),
  reviewWeek: (start: string) =>
    request<ReviewWeekResp>({
      method: 'GET',
      path: `/reviews/week?start=${encodeURIComponent(start)}`,
    }),
}

export type { TaskItem }
