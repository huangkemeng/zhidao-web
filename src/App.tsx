import { useEffect } from 'react'
import './App.css'
import { parseRoute, navigate, useLocation } from './lib/router'
import type { RouteInfo } from './lib/router'
import { AppProvider, useApp } from './state/AppContext'
import { Shell } from './components/Shell'
import { EmptyState, ToastStack } from './components/ui'
import { LogoMark } from './components/icons'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { TodayPage } from './pages/TodayPage'
import { GoalsPage } from './pages/GoalsPage'
import { GoalDetailPage } from './pages/GoalDetailPage'
import { CalendarPage } from './pages/CalendarPage'
import { TeamPage } from './pages/TeamPage'
import { ReviewPage } from './pages/ReviewPage'
import { MePage } from './pages/MePage'

function Splash({ label = '正在加载知到…' }: { label?: string }) {
  return (
    <div className="splash">
      <LogoMark size={52} />
      <strong>知到</strong>
      <span>{label}</span>
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState title="页面走丢了" description="这里什么都没有，回今日看看吧。">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/today')}>
          回到今日
        </button>
      </EmptyState>
    </div>
  )
}

function renderAuthed(route: RouteInfo) {
  switch (route.name) {
    case 'today':
      return (
        <Shell route={route}>
          <TodayPage route={route} />
        </Shell>
      )
    case 'goals':
      return (
        <Shell route={route}>
          <GoalsPage route={route} />
        </Shell>
      )
    case 'goalDetail':
      return (
        <Shell route={route}>
          <GoalDetailPage route={route} />
        </Shell>
      )
    case 'calendar':
      return (
        <Shell route={route}>
          <CalendarPage />
        </Shell>
      )
    case 'team':
      return (
        <Shell route={route}>
          <TeamPage />
        </Shell>
      )
    case 'review':
      return (
        <Shell route={route}>
          <ReviewPage route={route} />
        </Shell>
      )
    case 'me':
      return (
        <Shell route={route}>
          <MePage />
        </Shell>
      )
    default:
      return (
        <Shell route={route}>
          <NotFoundPage />
        </Shell>
      )
  }
}

function AppRoutes() {
  const location = useLocation()
  const route = parseRoute(location)
  const { user, booting } = useApp()

  useEffect(() => {
    if (booting) return
    const isAuthPage = route.name === 'login' || route.name === 'register'
    if (!user && !isAuthPage) {
      navigate('/login', true)
    } else if (user && isAuthPage) {
      navigate('/today', true)
    }
  }, [booting, user, route.name])

  if (booting) return <Splash />

  if (!user) {
    if (route.name === 'register') return <RegisterPage />
    return <LoginPage />
  }

  if (route.name === 'login' || route.name === 'register') return <Splash label="正在进入今日…" />

  return renderAuthed(route)
}

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
      <ToastStack />
    </AppProvider>
  )
}
