import { useEffect, useState } from 'react'

export function currentPath(): string {
  return window.location.pathname + window.location.search
}

export function navigate(to: string, replace = false) {
  if (to === currentPath()) return
  if (replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new Event('zhidao:navigate'))
}

export function useLocation(): string {
  const [loc, setLoc] = useState(currentPath())
  useEffect(() => {
    const onChange = () => setLoc(currentPath())
    window.addEventListener('popstate', onChange)
    window.addEventListener('zhidao:navigate', onChange)
    return () => {
      window.removeEventListener('popstate', onChange)
      window.removeEventListener('zhidao:navigate', onChange)
    }
  }, [])
  return loc
}

export interface RouteInfo {
  name: 'login' | 'register' | 'today' | 'goals' | 'goalDetail' | 'calendar' | 'team' | 'review' | 'me' | 'notFound'
  pathname: string
  query: URLSearchParams
  goalId?: string
}

export function parseRoute(location: string): RouteInfo {
  const url = new URL(location, window.location.origin)
  const pathname = url.pathname
  const query = url.searchParams
  if (pathname === '/login') return { name: 'login', pathname, query }
  if (pathname === '/register') return { name: 'register', pathname, query }
  if (pathname === '/' || pathname === '/today') return { name: 'today', pathname: '/today', query }
  if (pathname === '/goals') return { name: 'goals', pathname, query }
  const goalMatch = pathname.match(/^\/goals\/([^/]+)$/)
  if (goalMatch) return { name: 'goalDetail', pathname, query, goalId: goalMatch[1] }
  if (pathname === '/calendar') return { name: 'calendar', pathname, query }
  if (pathname === '/team') return { name: 'team', pathname, query }
  if (pathname === '/review') return { name: 'review', pathname, query }
  if (pathname === '/me') return { name: 'me', pathname, query }
  return { name: 'notFound', pathname, query }
}
