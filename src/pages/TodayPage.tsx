import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { formatFull, formatMD, relativeDue, todayStr } from '../lib/date'
import { sortTasks } from '../lib/format'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import type { TaskItem, TodayResp } from '../lib/types'
import { useApp } from '../state/AppContext'
import { TaskDrawer } from '../components/TaskDrawer'
import { TaskRow } from '../components/TaskRow'
import { EmptyState, Spinner } from '../components/ui'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  DiamondIcon,
  PlusIcon,
} from '../components/icons'

export function TodayPage({ route }: { route: RouteInfo }) {
  const { goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const scope: 'mine' | 'all' = route.query.get('scope') === 'all' ? 'all' : 'mine'
  const [data, setData] = useState<TodayResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<TaskItem | null>(null)
  const [completedOpen, setCompletedOpen] = useState(true)
  const [unplannedOpen, setUnplannedOpen] = useState(false)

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
        toast('已标记为进行中')
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  // 行内快捷动作复用整量更新接口：只改目标字段，其余保持原样。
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

  const planToday = async (task: TaskItem) => {
    try {
      await api.updateTask(task.id, { ...buildPayload(task), startDate: todayStr() })
      toast('已加入今天')
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const reschedule = async (task: TaskItem, date: string) => {
    try {
      await api.updateTask(task.id, { ...buildPayload(task), dueDate: date })
      toast(`已改到 ${relativeDue(date)}`)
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
  const unplanned = sortTasks(data?.unplanned || [])
  const completed = sortTasks(data?.completed || [])
  const dateLabel = formatFull(data?.date || todayStr())

  return (
    <div className="page today-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{dateLabel}</p>
          <h1 className="page-title">今日</h1>
          <p className="page-sub">一天做不完所有事，先做最重要的那件。</p>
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

      <section className="today-stats" aria-label="今日概览">
        <div className="stat-card">
          <span className="stat-label">逾期未办</span>
          <strong className={`stat-num ${overdue.length ? 'is-alert' : ''}`}>{overdue.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">今日待办</span>
          <strong className="stat-num">{todayItems.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">已完成</span>
          <strong className="stat-num">{completed.length}</strong>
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
        <Spinner label="正在打开今日…" />
      ) : (
        <>
          {overdue.length > 0 ? (
            <section className="today-section">
              <div className="section-head">
                <div className="section-title-group">
                  <span className="section-mark section-mark-overdue">
                    <ClockIcon size={15} />
                  </span>
                  <h2>逾期</h2>
                  <span className="count-pill count-pill-red">{overdue.length}</span>
                </div>
              </div>
              <ul className="task-list">
                {overdue.map((t) => (
                  <TaskRow
                    key={t.key || t.id}
                    task={t}
                    onToggle={toggleTask}
                    onEdit={setEditing}
                    onReschedule={reschedule}
                  />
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
            </div>
            {todayItems.length > 0 ? (
              <ul className="task-list">
                {todayItems.map((t) => (
                  <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                ))}
              </ul>
            ) : (
              <EmptyState
                title={overdue.length > 0 ? '今天没有新安排' : '今天还空着'}
                description={
                  overdue.length > 0
                    ? '先处理上面的逾期事项，或者从目标里拆一件今天能完成的事。'
                    : unplanned.length > 0
                      ? '把下面未计划里的一件加入今天，或者随手记一条新待办。'
                      : '从目标里拆一件今天能完成的事，或者随手记一条待办。'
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
                onClick={() => setUnplannedOpen((v) => !v)}
                aria-expanded={unplannedOpen}
              >
                <span className="section-mark section-mark-stage">
                  <DiamondIcon size={15} />
                </span>
                <h2>未计划</h2>
                <span className="count-pill">{unplanned.length}</span>
                {unplannedOpen ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
              </button>
            </div>
            {unplannedOpen ? (
              unplanned.length > 0 ? (
                <>
                  <p className="muted-line">截止还没到、也没定下哪天做的事项。挑几件加入今天，其余留给以后。</p>
                  <ul className="task-list">
                    {unplanned.map((t) => (
                      <TaskRow
                        key={t.key || t.id}
                        task={t}
                        onToggle={toggleTask}
                        onEdit={setEditing}
                        onPlanToday={planToday}
                      />
                    ))}
                  </ul>
                </>
              ) : (
                <p className="muted-line">没有未计划的事项，每件事都有明确的安排。</p>
              )
            ) : null}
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
                <h2>已完成</h2>
                <span className="count-pill count-pill-green">{completed.length}</span>
                {completedOpen ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
              </button>
            </div>
            {completedOpen ? (
              completed.length > 0 ? (
                <ul className="task-list task-list-done">
                  {completed.map((t) => (
                    <TaskRow key={t.key || t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                  ))}
                </ul>
              ) : (
                <p className="muted-line">今天还没有完成的事项。</p>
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
