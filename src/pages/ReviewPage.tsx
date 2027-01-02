import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { addDays, formatMD, formatMDTime, relativeDue, todayStr, weekStartOf } from '../lib/date'
import { sortTasks } from '../lib/format'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import type { ReviewWeekResp, TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { TaskRow } from '../components/TaskRow'
import { EmptyState, Spinner } from '../components/ui'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DiamondIcon,
  GoalsIcon,
} from '../components/icons'

export function ReviewPage({ route }: { route: RouteInfo }) {
  const { dataVersion, refreshAll, toast, notifyError } = useApp()
  const start = weekStartOf(route.query.get('start') || todayStr())
  const [data, setData] = useState<ReviewWeekResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .reviewWeek(start)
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
  }, [start, dataVersion])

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
        toast('已标记为进行中')
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  // 行内快捷动作与今日页一致：只改目标字段，其余保持原样。
  const buildPayload = (task: TaskItem) => ({
    goalId: task.goalId,
    stageId: task.stageId,
    title: task.title,
    description: task.description,
    assigneeId: task.assigneeId,
    startDate: task.startDate,
    dueDate: task.dueDate,
    isRecurring: task.isRecurring,
    important: task.important,
    urgent: task.urgent,
    recurrence: task.isRecurring ? task.recurrence : null,
  })

  const reschedule = async (task: TaskItem, date: string) => {
    try {
      await api.updateTask(task.id, { ...buildPayload(task), dueDate: date })
      toast(`已改到 ${relativeDue(date)}`)
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const shiftWeek = (n: number) => {
    navigate(`/review?start=${addDays(start, n)}`, true)
  }

  const backToThisWeek = () => {
    navigate('/review', true)
  }

  const completed = sortTasks(data?.completed || [])
  const overdue = sortTasks(data?.overdue || [])
  const weekGoals = data?.goals || []
  const isCurrentWeek = start === weekStartOf(todayStr())
  const rangeLabel = data ? `${formatMD(data.start)} – ${formatMD(data.end)}` : ''

  return (
    <div className="page review-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">每周一页</p>
          <h1 className="page-title">回顾</h1>
          <p className="page-sub">看清这一周做了什么、落下什么，再决定下一步。</p>
        </div>
        <div className="page-head-actions">
          <div className="review-nav" role="group" aria-label="切换周">
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftWeek(-1)}
              aria-label="上一周"
              title="上一周"
            >
              <ChevronLeftIcon size={16} />
            </button>
            <span className="review-nav-label">{rangeLabel || '本周'}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftWeek(1)}
              aria-label="下一周"
              title="下一周"
            >
              <ChevronRightIcon size={16} />
            </button>
          </div>
          {!isCurrentWeek ? (
            <button type="button" className="btn btn-ghost" onClick={backToThisWeek}>
              回到本周
            </button>
          ) : null}
        </div>
      </header>

      <section className="today-stats" aria-label="本周概览">
        <div className="stat-card">
          <span className="stat-label">本周完成</span>
          <strong className="stat-num">{completed.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">仍逾期</span>
          <strong className={`stat-num ${overdue.length ? 'is-alert' : ''}`}>{overdue.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">进行中目标</span>
          <strong className="stat-num">{weekGoals.length}</strong>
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
        <Spinner label="正在整理这一周…" />
      ) : (
        <>
          <section className="today-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-done">✓</span>
                <h2>本周完成</h2>
                <span className="count-pill count-pill-green">{completed.length}</span>
              </div>
            </div>
            {completed.length > 0 ? (
              <ul className="task-list task-list-done">
                {completed.map((t) => (
                  <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={() => {}} showEdit={false} />
                ))}
              </ul>
            ) : (
              <EmptyState
                title="这一周还没有完成记录"
                description="从今日页推进事项，完成的会自动记到这里。"
              >
                <button type="button" className="btn btn-primary" onClick={() => navigate('/today')}>
                  去今日看看
                </button>
              </EmptyState>
            )}
          </section>

          <section className="today-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-overdue">
                  <ClockIcon size={15} />
                </span>
                <h2>仍逾期</h2>
                <span className="count-pill count-pill-red">{overdue.length}</span>
              </div>
            </div>
            {overdue.length > 0 ? (
              <>
                <p className="muted-line">
                  这些事已经过了结束时间还没完成。给它们一个新日期，别让清单越积越沉。
                </p>
                <ul className="task-list">
                  {overdue.map((t) => (
                    <TaskRow
                      key={t.key || t.id}
                      task={t}
                      onToggle={toggleTask}
                      onEdit={() => {}}
                      showEdit={false}
                      onReschedule={reschedule}
                    />
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted-line">没有逾期事项，节奏很稳。</p>
            )}
          </section>

          <section className="today-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-stage">
                  <DiamondIcon size={15} />
                </span>
                <h2>进行中的目标</h2>
                <span className="count-pill">{weekGoals.length}</span>
              </div>
            </div>
            {weekGoals.length > 0 ? (
              <ul className="review-goal-list">
                {weekGoals.map((g) => {
                  const pct =
                    g.progress.total > 0
                      ? Math.min(100, Math.round((g.progress.done / g.progress.total) * 100))
                      : 0
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        className="review-goal-item"
                        onClick={() => navigate(`/goals/${g.id}`)}
                      >
                        <span className="review-goal-main">
                          <strong>{g.title}</strong>
                          <small>
                            {g.dueDate ? `达成时间：${formatMDTime(g.dueDate)}` : '未设达成时间'}
                          </small>
                        </span>
                        <span className="review-goal-progress">
                          <span className="hero-progress-track">
                            <span className="hero-progress-fill" style={{ width: `${pct}%` }} />
                          </span>
                          <small>
                            {g.progress.done}/{g.progress.total}
                          </small>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <EmptyState title="没有进行中的目标" description="定一个目标，把它拆成阶段与事项。">
                <button type="button" className="btn btn-primary" onClick={() => navigate('/goals')}>
                  <GoalsIcon size={16} />
                  去建目标
                </button>
              </EmptyState>
            )}
          </section>
        </>
      )}
    </div>
  )
}
