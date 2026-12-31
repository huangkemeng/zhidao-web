import { useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '../lib/api'
import {
  formatFull,
  formatMD,
  localDateOfISO,
  monthMatrix,
  monthRange,
  monthTitle,
  parseDate,
  todayStr,
  toDateStr,
  weekdayName,
} from '../lib/date'
import {
  goalAccent,
  goalDisplayStatus,
  goalOverdueState,
  groupCalendarDay,
  sortTasks,
  stageDisplayStatus,
  stageOverdueState,
  taskOverdueState,
} from '../lib/format'
import { navigate } from '../lib/router'
import type { TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { GoalModal } from '../components/GoalForms'
import { TaskDrawer } from '../components/TaskDrawer'
import { TaskRow } from '../components/TaskRow'
import { EmptyState, LevelBadge, OverdueTag, StatusDot } from '../components/ui'
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  PlusIcon,
  RepeatIcon,
} from '../components/icons'

type TaskModalState = { mode: 'create'; date: string } | { mode: 'edit'; task: TaskItem } | null

const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日']

function sameMonth(y: number, m: number, d: string): boolean {
  const date = parseDate(d)
  return date.getFullYear() === y && date.getMonth() === m
}

interface DayTaskRowProps {
  task: TaskItem
  today: string
  onToggle: (task: TaskItem) => void | Promise<void>
  onEdit: (task: TaskItem) => void
}

/** 当天列表里的一行事项：未来周期与过往循环期不能在这一天继续操作 */
function DayTaskRow({ task, today, onToggle, onEdit }: DayTaskRowProps) {
  const done = task.completed || task.status === 'done' || task.status === 'ended'
  const future = Boolean(task.occurDate) && task.occurDate > today && !done
  const recurringDoneNotToday = task.isRecurring && done && localDateOfISO(task.completedAt) !== today
  const disable = future || recurringDoneNotToday
  const reason = future
    ? '计划中的未来周期，到期后才能完成'
    : recurringDoneNotToday
      ? '循环事项仅可在完成当天撤销'
      : undefined
  return (
    <TaskRow
      task={task}
      onToggle={onToggle}
      onEdit={onEdit}
      hidePath
      compact
      toggleDisabled={disable}
      toggleDisabledReason={reason}
    />
  )
}

export function CalendarPage() {
  const { user, goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [monthIndex, setMonthIndex] = useState(now.getMonth())
  const [selectedDate, setSelectedDate] = useState(todayStr())
  const [items, setItems] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedKey, setLoadedKey] = useState('')
  const [goalFilter, setGoalFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [taskModal, setTaskModal] = useState<TaskModalState>(null)
  const [goalModalOpen, setGoalModalOpen] = useState(false)

  const today = todayStr()
  const cells = useMemo(() => monthMatrix(year, monthIndex), [year, monthIndex])
  const range = useMemo(() => monthRange(year, monthIndex), [year, monthIndex])
  const rangeKey = `${range.start}_${range.end}`

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .calendar(range.start, range.end)
      .then((res) => {
        if (cancelled) return
        setItems(res.items || [])
        setLoadedKey(rangeKey)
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
  }, [range.start, range.end, rangeKey, dataVersion])

  useEffect(() => {
    if (goalFilter !== 'all' && !goals.some((g) => g.id === goalFilter)) setGoalFilter('all')
  }, [goals, goalFilter])

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>()
    goals.forEach((g) => (g.members || []).forEach((m) => map.set(m.id, m.nickname)))
    items.forEach((it) => {
      if (it.assigneeId) map.set(it.assigneeId, it.assigneeName || '未命名')
    })
    if (user) map.set(user.id, user.nickname)
    return [...map.entries()].map(([id, nickname]) => ({ id, nickname }))
  }, [goals, items, user])

  const filtered = useMemo(
    () =>
      items.filter(
        (it) =>
          (goalFilter === 'all' || it.goalId === goalFilter) &&
          (assigneeFilter === 'all' || it.assigneeId === assigneeFilter) &&
          (goalFilter !== '__standalone__' || !it.goalId),
      ),
    [items, goalFilter, assigneeFilter],
  )

  const byDate = useMemo(() => {
    const map: Record<string, TaskItem[]> = {}
    filtered.forEach((it) => {
      const d = it.occurDate || it.dueDate
      if (!d) return
      if (!map[d]) map[d] = []
      map[d].push(it)
    })
    Object.keys(map).forEach((d) => {
      map[d] = sortTasks(map[d])
    })
    return map
  }, [filtered])

  const showData = !loading && loadedKey === rangeKey
  const selectedItems = byDate[selectedDate] || []
  const dayGroups = groupCalendarDay(goals, selectedItems)

  const firstSelectedFor = (y: number, m: number) => {
    const t = todayStr()
    return sameMonth(y, m, t) ? t : toDateStr(new Date(y, m, 1))
  }

  const goMonth = (delta: number) => {
    const d = new Date(year, monthIndex + delta, 1)
    setYear(d.getFullYear())
    setMonthIndex(d.getMonth())
    setSelectedDate(firstSelectedFor(d.getFullYear(), d.getMonth()))
  }

  const goToday = () => {
    const d = new Date()
    setYear(d.getFullYear())
    setMonthIndex(d.getMonth())
    setSelectedDate(todayStr())
  }

  const toggleTask = async (task: TaskItem) => {
    // 只允许 待跟进 → 跟进中 → 已完成；已完成/已结束不可再改。
    if (task.status === 'done' || task.status === 'ended') return
    try {
      if (task.status === 'doing') {
        const res = await api.completeTask(task.id)
        if (task.isRecurring) {
          if (res.task.status === 'ended') toast('已完成，该循环已结束')
          else toast('已完成本期，下一期会自动推进')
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

  const cellClass = (date: string, inMonth: boolean, count: number) => {
    const cls = ['cal-cell']
    if (!inMonth) cls.push('is-outside')
    if (date === today) cls.push('is-today')
    if (date === selectedDate) cls.push('is-selected')
    if (date < today && count > 0) cls.push('is-past')
    return cls.join(' ')
  }

  return (
    <div className="page calendar-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">时间排期</p>
          <h1 className="page-title">日历</h1>
          <p className="page-sub">未来周期的循环事项会提前排进日历，点击某一天查看当天安排。</p>
        </div>
        <div className="page-head-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setGoalModalOpen(true)}
          >
            <PlusIcon size={17} />
            新建目标
          </button>
        </div>
      </header>

      <div className="cal-toolbar">
        <div className="cal-nav">
          <button type="button" className="icon-btn cal-nav-btn" onClick={() => goMonth(-1)} aria-label="上个月">
            <ChevronLeftIcon size={18} />
          </button>
          <h2 className="cal-month-title">{monthTitle(year, monthIndex)}</h2>
          <button type="button" className="icon-btn cal-nav-btn" onClick={() => goMonth(1)} aria-label="下个月">
            <ChevronRightIcon size={18} />
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={goToday}>
            回到今天
          </button>
        </div>
        <div className="cal-filters">
          <label className="inline-select">
            <span>目标</span>
            <select
              className="input select select-sm"
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value)}
            >
              <option value="all">全部目标</option>
              <option value="__standalone__">独立事项（未关联目标）</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-select">
            <span>负责人</span>
            <select
              className="input select select-sm"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
            >
              <option value="all">全部负责人</option>
              {assigneeOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nickname}
                  {user && a.id === user.id ? '（我）' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="cal-legend">
        <span className="legend-item">
          <i className="legend-dot legend-pending" />
          待完成
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-overdue" />
          逾期
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-done" />
          已完成
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-future" />
          未来循环期
        </span>
        <span className="legend-note">色条颜色对应所属目标，灰色为独立事项</span>
      </div>

      {error ? (
        <div className="error-block">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={() => void refreshAll()}>
            重新加载
          </button>
        </div>
      ) : null}

      <div className="cal-layout">
        <section className="cal-grid-wrap" aria-label={`${monthTitle(year, monthIndex)}日历`}>
          <div className="cal-week-head">
            {WEEK_HEAD.map((w, i) => (
              <span key={w} className={i >= 5 ? 'is-weekend' : ''}>
                周{w}
              </span>
            ))}
          </div>
          <div className={`cal-grid ${loading ? 'is-loading' : ''}`}>
            {cells.map((cell) => {
              const dayItems = showData ? byDate[cell.date] || [] : []
              const visible = dayItems.slice(0, 2)
              const more = dayItems.length - visible.length
              const hasOverdue = dayItems.some((it) => {
                const state = taskOverdueState(it)
                return state === 'overdue' || state === 'severe'
              })
              return (
                <button
                  key={cell.date}
                  type="button"
                  className={cellClass(cell.date, cell.inMonth, dayItems.length)}
                  onClick={() => setSelectedDate(cell.date)}
                  aria-label={`${formatMD(cell.date)}，${dayItems.length} 个事项`}
                  aria-pressed={cell.date === selectedDate}
                >
                  <span className="cal-cell-head">
                    <span className="cal-day-num">{cell.day}</span>
                    {cell.date === today ? <span className="cal-today-tag">今天</span> : null}
                    {hasOverdue ? <span className="cal-alert-dot" title="有逾期事项" /> : null}
                  </span>
                  <span className="cal-chips">
                    {visible.map((it) => {
                      const done = it.completed || it.status === 'done' || it.status === 'ended'
                      const future = Boolean(it.occurDate) && it.occurDate > today && !done
                      const state = future ? null : taskOverdueState(it)
                      const overdue = state === 'severe'
                      const overdueWarn = state === 'overdue'
                      return (
                        <span
                          key={it.key || `${it.id}-${it.occurDate}`}
                          className={`cal-chip ${done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''} ${
                            overdueWarn ? 'is-overdue-warn' : ''
                          } ${future ? 'is-future' : ''}`}
                          style={{ borderLeftColor: it.goalId ? goalAccent(it.goalId) : '#A8A29E' }}
                          title={`${it.goalTitle || '独立事项'}${it.stageTitle ? ` / ${it.stageTitle}` : ''} · ${it.title}${
                            it.isRecurring ? '（循环）' : ''
                          }`}
                        >
                          {it.isRecurring ? <RepeatIcon size={10} /> : null}
                          <span>{it.title}</span>
                        </span>
                      )
                    })}
                    {more > 0 ? <span className="cal-more">+{more} 件</span> : null}
                  </span>
                  {loading ? <span className="cal-loading-bar" aria-hidden="true" /> : null}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="cal-day-panel" aria-label="当天事项">
          <header className="cal-day-head">
            <div>
              <p className="eyebrow">
                {selectedDate === today ? '今天' : weekdayName(selectedDate)} ·{' '}
                {selectedDate < today ? '已过去' : selectedDate > today ? '未来' : '当天'}
              </p>
              <h2>{formatMD(selectedDate)}</h2>
              <p className="cal-day-sub">{formatFull(selectedDate)} · {selectedItems.length} 个事项</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setTaskModal({ mode: 'create', date: selectedDate })}
            >
              <PlusIcon size={15} />
              新建
            </button>
          </header>

          {selectedItems.length > 0 ? (
            <div className="cal-day-groups cal-task-list">
              {dayGroups.goals.map((group) => {
                const total =
                  group.directTasks.length +
                  group.stages.reduce((sum, sg) => sum + sg.tasks.length, 0)
                const goal = goals.find((g) => g.id === group.id)
                const goalStatus = goal ? goalDisplayStatus(goal) : 'pending'
                const goalOverdue = goal ? goalOverdueState(goal) : 'normal'
                return (
                  <section
                    key={group.id}
                    className="cal-group"
                    style={{ borderLeftColor: goalAccent(group.id) }}
                  >
                    <header className="cal-group-head">
                      <button
                        type="button"
                        className="cal-group-title"
                        onClick={() => navigate(`/goals/${group.id}`)}
                        title={`${group.title} · 查看所属目标`}
                      >
                        <LevelBadge kind="goal" />
                        <span>{group.title}</span>
                      </button>
                      <StatusDot status={goalStatus} />
                      <OverdueTag state={goalOverdue} />
                      <span className="count-pill">{total}</span>
                    </header>

                    {group.stages.map((sg) => {
                      const stageStatus = goal ? stageDisplayStatus(sg.id, goal.tasks) : 'pending'
                      const stageOverdue = goal
                        ? stageOverdueState(sg, goal.tasks)
                        : 'normal'
                      return (
                        <div key={sg.id} className="cal-stage-group">
                          <header className="cal-stage-head">
                            <LevelBadge kind="stage" />
                            <span className="cal-stage-title" title={sg.title}>
                              {sg.title}
                            </span>
                            <StatusDot status={stageStatus} />
                            <OverdueTag state={stageOverdue} />
                            <span className="count-pill">{sg.tasks.length}</span>
                          </header>
                          <ul className="task-list cal-sub-list">
                            {sg.tasks.map((it) => (
                              <DayTaskRow
                                key={it.key || `${it.id}-${it.occurDate}`}
                                task={it}
                                today={today}
                                onToggle={toggleTask}
                                onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                              />
                            ))}
                          </ul>
                        </div>
                      )
                    })}

                    {group.directTasks.length > 0 ? (
                      <div className="cal-stage-group">
                        <header className="cal-stage-head">
                          <span className="cal-direct-label">直接关联目标</span>
                          <span className="count-pill">{group.directTasks.length}</span>
                        </header>
                        <ul className="task-list cal-sub-list">
                          {group.directTasks.map((it) => (
                            <DayTaskRow
                              key={it.key || `${it.id}-${it.occurDate}`}
                              task={it}
                              today={today}
                              onToggle={toggleTask}
                              onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                            />
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </section>
                )
              })}

              {dayGroups.standalone.length > 0 ? (
                <section className="cal-group cal-group-standalone">
                  <header className="cal-group-head">
                    <span className="cal-group-standalone-label">独立事项</span>
                    <span className="count-pill">{dayGroups.standalone.length}</span>
                  </header>
                  <ul className="task-list cal-sub-list">
                    {dayGroups.standalone.map((it) => (
                      <DayTaskRow
                        key={it.key || `${it.id}-${it.occurDate}`}
                        task={it}
                        today={today}
                        onToggle={toggleTask}
                        onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : (
            <EmptyState
              title={loading ? '正在加载这一天…' : '这一天没有安排事项'}
              description={loading ? undefined : '可以新建一个事项，或点击其他日期查看当天安排。'}
            >
              {!loading ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setTaskModal({ mode: 'create', date: selectedDate })}
                >
                  <PlusIcon size={16} />
                  在这天新建事项
                </button>
              ) : null}
            </EmptyState>
          )}

          <div className="cal-day-foot">
            {selectedDate !== today ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={goToday}>
                <CalendarIcon size={15} />
                回到今天
              </button>
            ) : (
              <span className="cal-day-tip">
                <ClockIcon size={15} />
                逾期的事项会一直保留在这里，直到完成或调整日期。
              </span>
            )}
          </div>
        </aside>
      </div>

      {taskModal ? (
        <TaskDrawer
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals}
          defaultDate={taskModal.mode === 'create' ? taskModal.date : undefined}
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}

      {goalModalOpen ? (
        <GoalModal
          mode="create"
          onClose={() => setGoalModalOpen(false)}
          onSaved={() => void refreshAll()}
        />
      ) : null}
    </div>
  )
}
