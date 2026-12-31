import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { formatMD, nowTime, todayStr } from '../lib/date'
import {
  QUADRANTS,
  QUADRANT_MAP,
  avatarTone,
  defaultOpenStageId,
  goalDisplayStatus,
  goalOverdueState,
  quadrantOfTask,
  sortGoals,
  sortStages,
  sortTasks,
  stageCompactTime,
  stageDisplayStatus,
  stageOverdueState,
} from '../lib/format'
import type { OverdueState } from '../lib/format'
import type { Goal, TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { LevelBadge, OverdueTag, StatusDot } from './ui'
import { ChevronRightIcon, PlusIcon } from './icons'
import { TaskRow } from './TaskRow'

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <div className="goal-progress" title={`已完成 ${done} / ${total}（阶段 + 直接事项）`}>
      <div className="goal-progress-track">
        <div className="goal-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="goal-progress-text">
        {done}/{total}
      </span>
    </div>
  )
}

function DueChip({ dueDate, overdueState }: { dueDate: string; overdueState: OverdueState | null }) {
  if (!dueDate) return <span className="due-chip due-chip-none">不设达成时间</span>
  const overdue = overdueState === 'severe'
  return (
    <span className={`due-chip ${overdue ? 'is-overdue' : ''}`}>
      {overdue ? '已严重逾期 · ' : ''}
      达成时间 {formatMD(dueDate)}
    </span>
  )
}

function MembersStack({ goal }: { goal: Goal }) {
  const members = goal.members || []
  if (!goal.shared && members.length <= 1) return null
  const visible = members.slice(0, 4)
  return (
    <span className="members-stack" title={`共享成员：${members.map((m) => m.nickname).join('、')}`}>
      {visible.map((m) => (
        <span key={m.id} className={`avatar avatar-xs tone-${avatarTone(m.nickname)}`}>
          {m.nickname.slice(0, 1)}
        </span>
      ))}
      {members.length > 4 ? <span className="avatar avatar-xs avatar-more">+{members.length - 4}</span> : null}
      <span className="shared-label">共享</span>
    </span>
  )
}

function openOnKey(e: KeyboardEvent, fn: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const status = goalDisplayStatus(goal)
  const overdueState = goalOverdueState(goal)
  return (
    <article
      className={`goal-card ${status === 'done' ? 'is-completed' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => openOnKey(e, onOpen)}
      aria-label={`目标：${goal.title}`}
    >
      <div className="goal-card-top">
        <LevelBadge kind="goal" />
        <StatusDot status={status} />
        <OverdueTag state={overdueState} />
        <span className="goal-card-spacer" />
        <MembersStack goal={goal} />
      </div>
      <h3 className="goal-card-title">{goal.title}</h3>
      {goal.description ? <p className="goal-card-desc">{goal.description}</p> : null}
      <div className="goal-card-meta">
        <DueChip dueDate={goal.dueDate} overdueState={overdueState} />
        <span className="meta-chip">{goal.stages.length} 个阶段</span>
        <span className="meta-chip">{goal.taskCount} 个事项</span>
      </div>
      <ProgressBar done={goal.progress.done} total={goal.progress.total} />
    </article>
  )
}

type StatusFilter = 'all' | 'active' | 'completed'
type TaskStatusFilter = 'all' | 'pending' | 'doing' | 'done'

interface GoalListViewProps {
  goals: Goal[]
  onOpenGoal: (goalId: string) => void
}

export function GoalListView({ goals, onOpenGoal }: GoalListViewProps) {
  const ordered = sortGoals(goals)

  return (
    <div className="goal-list-grid">
      {ordered.map((g) => (
        <GoalCard key={g.id} goal={g} onOpen={() => onOpenGoal(g.id)} />
      ))}
    </div>
  )
}

interface QuadrantViewProps {
  goals: Goal[]
  onCreateTask: (quadrant: string) => void
  onEditTask: (task: TaskItem) => void
  onToggleTask: (task: TaskItem) => Promise<void>
  onMoveTask: (task: TaskItem, important: boolean, urgent: boolean) => Promise<void>
}

export function QuadrantView({
  goals,
  onCreateTask,
  onEditTask,
  onToggleTask,
  onMoveTask,
}: QuadrantViewProps) {
  const { user } = useApp()
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all')
  const [mineOnly, setMineOnly] = useState(false)
  const [dragging, setDragging] = useState<TaskItem | null>(null)
  const [dropTarget, setDropTarget] = useState('')
  const [movingId, setMovingId] = useState('')

  const filtered = sortTasks(
    goals.flatMap((goal) => goal.tasks).filter((task) => {
      if (mineOnly && user && task.assigneeId !== user.id) return false
      if (statusFilter === 'pending') return task.status === 'pending'
      if (statusFilter === 'doing') return task.status === 'doing'
      if (statusFilter === 'done') return task.status === 'done' || task.status === 'ended'
      return true
    }),
  )

  const handleDrop = async (quadrant: string) => {
    const task = dragging
    setDragging(null)
    setDropTarget('')
    if (!task || quadrantOfTask(task) === quadrant) return
    setMovingId(task.id)
    try {
      await onMoveTask(
        task,
        quadrant === 'q1' || quadrant === 'q2',
        quadrant === 'q1' || quadrant === 'q3',
      )
    } finally {
      setMovingId('')
    }
  }

  return (
    <div className="quadrant-view">
      <div className="filter-bar">
        <div className="filter-group">
          <span className="filter-label">状态</span>
          <div className="segmented segmented-sm" role="group" aria-label="事项状态筛选">
            {(
              [
                ['all', '全部'],
                ['pending', '待跟进'],
                ['doing', '进行中'],
                ['done', '已完成'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`segmented-btn ${statusFilter === key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="check-line board-mine-toggle">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          <span>只看我负责的事项</span>
        </label>
      </div>

      <p className="muted-line">拖拽事项到其他象限，可直接修改它的重要与紧急程度。</p>

      <div className="quadrant-grid">
        {QUADRANTS.map((q) => {
          const meta = QUADRANT_MAP[q.key]
          const items = filtered.filter((task) => quadrantOfTask(task) === q.key)
          return (
            <section
              key={q.key}
              className={`quadrant-cell quadrant-${q.key} ${
                dragging && dropTarget === q.key ? 'is-drop-target' : ''
              }`}
              aria-label={meta.label}
              onDragOver={(e) => {
                if (!dragging) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (dropTarget !== q.key) setDropTarget(q.key)
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                if (dropTarget === q.key) setDropTarget('')
              }}
              onDrop={(e) => {
                e.preventDefault()
                void handleDrop(q.key)
              }}
            >
              <header className="quadrant-head">
                <div className="quadrant-head-main">
                  <span className="quadrant-index">{meta.index}</span>
                  <div>
                    <h2>{meta.label}</h2>
                    <p>{meta.hint}</p>
                  </div>
                </div>
                <div className="quadrant-head-side">
                  <span className="count-pill">{items.length}</span>
                  <button
                    type="button"
                    className="icon-btn quad-add"
                    onClick={() => onCreateTask(q.key)}
                    title={`在「${meta.label}」新建事项`}
                    aria-label={`在${meta.label}新建事项`}
                  >
                    <PlusIcon size={17} />
                  </button>
                </div>
              </header>
              <div className="quadrant-body">
                {items.length === 0 ? (
                  <p className="quadrant-empty">这个象限暂时没有事项</p>
                ) : (
                  <ul className="task-list">
                    {items.map((task) => (
                      <TaskRow
                        key={task.key}
                        task={task}
                        onToggle={onToggleTask}
                        onEdit={onEditTask}
                        showPathLabels
                        isDraggable
                        isMoving={movingId === task.id}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', task.id)
                          e.dataTransfer.effectAllowed = 'move'
                          setDragging(task)
                        }}
                        onDragEnd={() => {
                          setDragging(null)
                          setDropTarget('')
                        }}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

interface BoardViewProps {
  goals: Goal[]
  onOpenGoal: (goalId: string) => void
  onCreateStage: (goal: Goal) => void
  onCreateTask: (goal: Goal) => void
  onEditTask: (task: TaskItem) => void
  onToggleTask: (task: TaskItem) => Promise<void>
}

export function BoardView({
  goals,
  onOpenGoal,
  onCreateStage,
  onCreateTask,
  onEditTask,
  onToggleTask,
}: BoardViewProps) {
  const { user } = useApp()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [mineOnly, setMineOnly] = useState(false)
  // 手动展开/折叠过的阶段；未手动操作时按「离现在最近」的规则默认展开一个。
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({})

  const filtered = sortGoals(goals.filter((g) => statusFilter === 'all' || g.status === statusFilter))
  const nowKey = `${todayStr()}T${nowTime()}`

  const tasksFor = (tasks: TaskItem[]) =>
    mineOnly && user ? tasks.filter((t) => t.assigneeId === user.id) : tasks

  return (
    <div className="board-view">
      <div className="filter-bar">
        <div className="filter-group">
          <span className="filter-label">目标状态</span>
          <div className="segmented segmented-sm" role="group" aria-label="目标状态筛选">
            {(
              [
                ['all', '全部'],
                ['active', '进行中'],
                ['completed', '已完成'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`segmented-btn ${statusFilter === key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="check-line board-mine-toggle">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          <span>只看我负责的事项</span>
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="board-empty">
          <p>当前筛选下没有目标。</p>
        </div>
      ) : (
        <div className="board-scroll">
          {filtered.map((goal) => {
            const directTasks = sortTasks(tasksFor(goal.tasks.filter((t) => !t.stageId || !goal.stages.some((s) => s.id === t.stageId))))
            const stageGroups = sortStages(goal.stages)
              .map((stage) => ({ stage, tasks: sortTasks(tasksFor(goal.tasks.filter((t) => t.stageId === stage.id))) }))
              .filter((group) => !mineOnly || group.tasks.length > 0)
            const defaultOpenStage = defaultOpenStageId(
              stageGroups.map((group) => group.stage),
              nowKey,
            )
            const isEmpty = directTasks.length === 0 && stageGroups.length === 0
            const goalStatus = goalDisplayStatus(goal)
            const goalOverdue = goalOverdueState(goal)
            return (
              <section
                key={goal.id}
                className={`board-col ${goalStatus === 'done' ? 'is-completed' : ''}`}
              >
                <header className="board-col-head">
                  <button type="button" className="board-col-title" onClick={() => onOpenGoal(goal.id)}>
                    <LevelBadge kind="goal" />
                    <span>{goal.title}</span>
                  </button>
                  <div className="board-col-meta">
                    <StatusDot status={goalStatus} />
                    <OverdueTag state={goalOverdue} />
                    <DueChip dueDate={goal.dueDate} overdueState={goalOverdue} />
                    <ProgressBar done={goal.progress.done} total={goal.progress.total} />
                  </div>
                </header>

                <div className="board-col-body">
                  {stageGroups.map(({ stage, tasks }) => {
                    const isOpen = openOverrides[stage.id] ?? stage.id === defaultOpenStage
                    const stageStatus = stageDisplayStatus(stage.id, goal.tasks)
                    const stageOverdue = stageOverdueState(stage, goal.tasks)
                    return (
                      <div
                        key={stage.id}
                        className={`board-stage ${
                          stageStatus === 'done' ? 'is-completed' : ''
                        } ${isOpen ? 'is-open' : ''}`}
                      >
                        <button
                          type="button"
                          className="board-stage-head"
                          onClick={() =>
                            setOpenOverrides((prev) => ({ ...prev, [stage.id]: !isOpen }))
                          }
                          aria-expanded={isOpen}
                          title={isOpen ? '折叠阶段' : '展开阶段'}
                        >
                          <ChevronRightIcon size={14} className="board-stage-chev" />
                          <LevelBadge kind="stage" />
                          <span className="board-stage-title">{stage.title}</span>
                          <StatusDot status={stageStatus} />
                          <OverdueTag state={stageOverdue} />
                          <span className="board-stage-due">
                            {stageCompactTime(stage.startDate, stage.dueDate)}
                          </span>
                        </button>
                        {isOpen ? (
                          tasks.length ? (
                            <ul className="task-list board-task-list">
                              {tasks.map((t) => (
                                <TaskRow
                                  key={t.id}
                                  task={t}
                                  onToggle={onToggleTask}
                                  onEdit={onEditTask}
                                  hidePath
                                  compact
                                />
                              ))}
                            </ul>
                          ) : (
                            <p className="board-hint">这个阶段还没有事项</p>
                          )
                        ) : null}
                      </div>
                    )
                  })}

                  {directTasks.length > 0 ? (
                    <div className="board-stage board-stage-direct">
                      <div className="board-stage-head board-stage-head-static">
                        <span className="board-direct-label">直接关联目标</span>
                      </div>
                      <ul className="task-list board-task-list">
                        {directTasks.map((t) => (
                          <TaskRow
                            key={t.id}
                            task={t}
                            onToggle={onToggleTask}
                            onEdit={onEditTask}
                            hidePath
                            compact
                          />
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {isEmpty ? (
                    <p className="board-hint board-hint-empty">
                      {mineOnly ? '没有我负责的事项。' : '还没有阶段或事项，先拆出第一个阶段或事项吧。'}
                    </p>
                  ) : null}
                </div>

                <footer className="board-col-foot">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCreateStage(goal)}
                  >
                    <PlusIcon size={14} />
                    阶段
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCreateTask(goal)}
                  >
                    <PlusIcon size={14} />
                    事项
                  </button>
                </footer>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
