import { useState } from 'react'
import type { ReactNode } from 'react'
import { avatarTone } from '../lib/format'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import { useApp } from '../state/AppContext'
import {
  CalendarIcon,
  GoalsIcon,
  LogoutIcon,
  LogoMark,
  MeIcon,
  PlusIcon,
  ReviewIcon,
  TeamIcon,
  TodayIcon,
} from './icons'
import { TaskDrawer } from './TaskDrawer'

const NAV_ITEMS = [
  { key: 'today', label: '今日', path: '/today', icon: TodayIcon },
  { key: 'goals', label: '目标', path: '/goals', icon: GoalsIcon },
  { key: 'calendar', label: '日历', path: '/calendar', icon: CalendarIcon },
  { key: 'review', label: '回顾', path: '/review', icon: ReviewIcon },
  { key: 'team', label: '团队', path: '/team', icon: TeamIcon },
  { key: 'me', label: '我的', path: '/me', icon: MeIcon },
] as const

function isActive(route: RouteInfo, key: string): boolean {
  if (key === 'today') return route.name === 'today'
  if (key === 'goals') return route.name === 'goals' || route.name === 'goalDetail'
  return route.name === key
}

export function Shell({ route, children }: { route: RouteInfo; children: ReactNode }) {
  const { user, goals, logout, refreshAll } = useApp()
  const [taskOpen, setTaskOpen] = useState(false)

  const nickname = user?.nickname || '我'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="sidebar-brand" onClick={() => navigate('/today')}>
          <LogoMark size={36} />
          <span>
            <strong>知到</strong>
            <small>知所向，从容到</small>
          </span>
        </button>

        <button type="button" className="sidebar-add" onClick={() => setTaskOpen(true)}>
          <PlusIcon size={18} />
          新建事项
        </button>

        <nav className="sidebar-nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = isActive(route, item.key)
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${active ? 'is-active' : ''}`}
                onClick={() => navigate(item.path)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-user">
            <span className={`avatar tone-${avatarTone(nickname)}`}>{nickname.slice(0, 1)}</span>
            <span className="sidebar-user-text">
              <strong>{nickname}</strong>
              <small>{user?.email}</small>
            </span>
            <button type="button" className="sidebar-logout" onClick={logout} title="退出登录" aria-label="退出登录">
              <LogoutIcon size={18} />
            </button>
          </div>
        </div>
      </aside>

      <header className="mobile-top">
        <button type="button" className="mobile-brand" onClick={() => navigate('/today')}>
          <LogoMark size={28} />
          <span>知到</span>
        </button>
        <button
          type="button"
          className={`avatar avatar-sm tone-${avatarTone(nickname)}`}
          onClick={() => navigate('/me')}
          aria-label="我的"
        >
          {nickname.slice(0, 1)}
        </button>
      </header>

      <main className="app-main">{children}</main>

      <button type="button" className="fab" onClick={() => setTaskOpen(true)} aria-label="新建事项">
        <PlusIcon size={24} />
      </button>

      <nav className="bottom-nav" aria-label="底部导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isActive(route, item.key)
          return (
            <button
              key={item.key}
              type="button"
              className={`bottom-nav-item ${active ? 'is-active' : ''}`}
              onClick={() => navigate(item.path)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {taskOpen ? (
        <TaskDrawer
          mode="create"
          goals={goals}
          onClose={() => setTaskOpen(false)}
          onChanged={refreshAll}
        />
      ) : null}
    </div>
  )
}
