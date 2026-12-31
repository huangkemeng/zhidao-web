import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, clearToken, getToken, setToken } from '../lib/api'
import { navigate } from '../lib/router'
import type { Goal, User } from '../lib/types'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

interface AppContextValue {
  user: User | null
  booting: boolean
  goals: Goal[]
  goalsLoading: boolean
  goalsError: string
  dataVersion: number
  login: (email: string, password: string) => Promise<void>
  register: (nickname: string, email: string, password: string) => Promise<void>
  logout: () => void
  setUser: (u: User) => void
  refreshGoals: () => Promise<void>
  refreshAll: () => Promise<void>
  toast: (message: string, kind?: ToastKind) => void
  toasts: ToastItem[]
  dismissToast: (id: number) => void
  notifyError: (err: unknown, fallback?: string) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

let toastSeq = 1

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(true)
  const [goals, setGoals] = useState<Goal[]>([])
  const [goalsLoading, setGoalsLoading] = useState(false)
  const [goalsError, setGoalsError] = useState('')
  const [dataVersion, setDataVersion] = useState(0)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const bootedRef = useRef(false)

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = toastSeq++
      setToasts((prev) => [...prev.slice(-2), { id, message, kind }])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 3200)
    },
    [],
  )

  const notifyError = useCallback(
    (err: unknown, fallback = '操作失败，请重试') => {
      if (err instanceof ApiError) {
        toast(err.message || fallback, 'error')
      } else {
        toast(fallback, 'error')
      }
    },
    [toast],
  )

  const refreshGoals = useCallback(async () => {
    setGoalsLoading(true)
    setGoalsError('')
    try {
      const res = await api.listGoals()
      setGoals(res.goals || [])
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return
      setGoalsError(err instanceof Error ? err.message : '加载失败，点击重试')
    } finally {
      setGoalsLoading(false)
    }
  }, [])

  const refreshAll = useCallback(async () => {
    await refreshGoals()
    setDataVersion((v) => v + 1)
  }, [refreshGoals])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password })
      setToken(res.token)
      setUser(res.user)
      await refreshGoals()
    },
    [refreshGoals],
  )

  const register = useCallback(
    async (nickname: string, email: string, password: string) => {
      const res = await api.register({ nickname, email, password })
      setToken(res.token)
      setUser(res.user)
      await refreshGoals()
    },
    [refreshGoals],
  )

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    setGoals([])
    setGoalsError('')
    navigate('/login', true)
  }, [])

  // 启动时用已保存的 token 恢复会话
  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    const token = getToken()
    if (!token) {
      setBooting(false)
      const p = window.location.pathname
      if (p !== '/login' && p !== '/register') navigate('/login', true)
      return
    }
    ;(async () => {
      try {
        const res = await api.me()
        setUser(res.user)
        await refreshGoals()
      } catch {
        clearToken()
        setUser(null)
        if (window.location.pathname !== '/login') navigate('/login', true)
      } finally {
        setBooting(false)
      }
    })()
  }, [refreshGoals])

  // 401 统一处理
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
      setGoals([])
      if (window.location.pathname !== '/login') {
        toast('登录已过期，请重新登录', 'error')
        navigate('/login', true)
      }
    }
    window.addEventListener('zhidao:unauthorized', onUnauthorized)
    return () => window.removeEventListener('zhidao:unauthorized', onUnauthorized)
  }, [toast])

  return (
    <AppContext.Provider
      value={{
        user,
        booting,
        goals,
        goalsLoading,
        goalsError,
        dataVersion,
        login,
        register,
        logout,
        setUser,
        refreshGoals,
        refreshAll,
        toast,
        toasts,
        dismissToast,
        notifyError,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}
