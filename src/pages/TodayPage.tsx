import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { formatFull, formatMD, todayStr } from '../lib/date'
import { sortTasks } from '../lib/format'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import type { TaskItem, TodayResp } from '../lib/types'
import { useApp } from '../state/AppContext'
import { GuideCard } from '../components/GuideCard'
import { TaskDrawer } from '../components/TaskDrawer'
import { TaskRow } from '../components/TaskRow'
import { EmptyState, Spinner } from '../components/ui'
import { ChevronDownIcon, ChevronRightIcon, ClockIcon, PlusIcon } from '../components/icons'

export function TodayPage({ route }: { route: RouteInfo }) {
  const { goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const scope: 'mine' | 'all' = route.query.get('scope') === 'all' ? 'all' : 'mine'
  const [data, setData] = useState<TodayResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<TaskItem | null>(null)
  const [completedOpen, setCompletedOpen] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .today(scope)
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) return
        setError(err instanceof Error ? err.message : '加载失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [scope, dataVersion])

  const toggleTask = async (task: TaskItem) => {
    // 只允许 待跟进 → 跟进中 → 已完成；已完成/已结束不可再改。
    if (task.status === 'done' || task.status === 'ended') return
    try {
      if (task.status === 'doing') {
        const res = await api.completeTask(task.id)
        if (task.isRecurring) {
          if (res.task.status === 'ended') toast('已完成，该循环已结束')
          else toast(`已完成本期，下一期 ${formatMD(res.task.dueDate)}`)
        } else {
          toast('已完成')
        }
      } else {
        await api.startTask(task.id)
        toast('已标记为跟进中')
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const switchScope = (next: 'mine' | 'all') => {
    if (next === scope) return
    navigate(next === 'all' ? '/today?scope=all' : '/today', true)
  }

  const overdue = sortTasks(data?.overdue || [])
  const todayItems = sortTasks(data?.today || [])
  const completed = sortTasks(data?.completed || [])
  const pendingTotal = overdue.length + todayItems.length
  const dateLabel = formatFull(data?.date || todayStr())

  return (
    <div className="page today-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{dateLabel}</p>
          <h1 className="page-title">今日</h1>
          <p className="page-sub">先做最重要的那件，其他的交给日历和团队。</p>
        </div>
        <div className="page-head-actions">
          <div className="segmented scope-switch" role="group" aria-label="查看范围">
            <button
              type="button"
              className={`segmented-btn ${scope === 'mine' ? 'is-active' : ''}`}
              onClick={() => switchScope('mine')}
            >
              只看我的
            </button>
            <button
              type="button"
              className={`segmented-btn ${scope === 'all' ? 'is-active' : ''}`}
              onClick={() => switchScope('all')}
            >
              全部成员
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <PlusIcon size={17} />
            新建事项
          </button>
        </div>
      </header>

      <GuideCard />

      <section className="today-stats" aria-label="今日概览">
        <div className="stat-card stat-overdue">
          <span className="stat-label">逾期</span>
          <strong className="stat-num">{overdue.length}</strong>
          <span className="stat-hint">件需要尽快处理</span>
        </div>
        <div className="stat-card stat-today">
          <span className="stat-label">今天要做</span>
          <strong className="stat-num">{todayItems.length}</strong>
          <span className="stat-hint">个事项排在今天</span>
        </div>
        <div className="stat-card stat-done">
          <span className="stat-label">今日已完成</span>
          <strong className="stat-num">{completed.length}</strong>
          <span className="stat-hint">件已经打勾</span>
        </div>
      </section>

      {error && !data ? (
        <div className="error-block">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={() => void refreshAll()}>
            重新加载
          </button>
        </div>
      ) : loading && !data ? (
        <Spinner label="正在整理今天的事项…" />
      ) : (
        <>
          {overdue.length > 0 ? (
            <section className="today-section">
              <div className="section-head">
                <div className="section-title-group">
                  <span className="section-mark section-mark-overdue">
                    <ClockIcon size={16} />
                  </span>
                  <h2>逾期</h2>
                  <span className="count-pill count-pill-red">{overdue.length}</span>
                </div>
                <span className="section-note">已过结束时间，尽快处理或调整时间</span>
              </div>
              <ul className="task-list">
                {overdue.map((t) => (
                  <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="today-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark">
                  <span className="mark-dot" />
                </span>
                <h2>今天要做</h2>
                <span className="count-pill">{todayItems.length}</span>
              </div>
              {pendingTotal > 0 ? (
                <span className="section-note">按开始、结束时间与优先级排序，循环事项完成后会自动推进</span>
              ) : null}
            </div>
            {todayItems.length > 0 ? (
              <ul className="task-list">
                {todayItems.map((t) => (
                  <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                ))}
              </ul>
            ) : (
              <EmptyState
                title={overdue.length > 0 ? '今天没有新安排的事项' : '今天还没有安排事项'}
                description={
                  overdue.length > 0
                    ? '先处理上面的逾期事项，或者从目标里再拆一个今天能完成的事项。'
                    : '从目标出发，拆出一个今天就能完成的事项；完成它，目标才会向前一步。循环的事项每天会自动出现。'
                }
              >
                <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
                  <PlusIcon size={16} />
                  新建事项
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => navigate('/goals')}>
                  查看目标
                </button>
              </EmptyState>
            )}
          </section>

          <section className="today-section">
            <div className="section-head">
              <button
                type="button"
                className="section-title-group section-toggle"
                onClick={() => setCompletedOpen((v) => !v)}
                aria-expanded={completedOpen}
              >
                <span className="section-mark section-mark-done">✓</span>
                <h2>今日已完成</h2>
                <span className="count-pill count-pill-green">{completed.length}</span>
                {completedOpen ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
              </button>
              <span className="section-note">循环事项仅完成当天可撤销</span>
            </div>
            {completedOpen ? (
              completed.length > 0 ? (
                <ul className="task-list task-list-done">
                  {completed.map((t) => (
                    <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                  ))}
                </ul>
              ) : (
                <p className="muted-line">今天还没有完成的事项，完成一件后会出现在这里。</p>
              )
            ) : null}
          </section>
        </>
      )}

      {createOpen ? (
        <TaskDrawer
          mode="create"
          goals={goals}
          defaultDate={todayStr()}
          onClose={() => setCreateOpen(false)}
          onChanged={refreshAll}
        />
      ) : null}
      {editing ? (
        <TaskDrawer
          mode="edit"
          task={editing}
          goals={goals}
          onClose={() => setEditing(null)}
          onChanged={refreshAll}
        />
      ) : null}
    </div>
  )
}
