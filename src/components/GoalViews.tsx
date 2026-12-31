import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { datePart, formatMD, todayStr } from '../lib/date'
import { QUADRANTS, QUADRANT_MAP, avatarTone, stageCompactTime, stageTimeText } from '../lib/format'
import type { Goal, Stage, TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { LevelBadge } from './ui'
import { PlusIcon } from './icons'
import { TaskRow } from './TaskRow'

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <div className="goal-progress" title={`已完成 ${done} / ${total} 个事项`}>
      <div className="goal-progress-track">
        <div className="goal-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="goal-progress-text">
        {done}/{total}
      </span>
    </div>
  )
}

function DueChip({ dueDate, status }: { dueDate: string; status: string }) {
  if (!dueDate) return <span className="due-chip due-chip-none">不设达成时间</span>
  const overdue = status === 'active' && dueDate < todayStr()
  return (
    <span className={`due-chip ${overdue ? 'is-overdue' : ''}`}>
      {overdue ? '已逾期 · ' : ''}
      达成时间 {formatMD(dueDate)}
    </span>
  )
}

function StageDateChip({ startDate, dueDate, status }: { startDate: string; dueDate: string; status: string }) {
  if (!startDate && !dueDate) return <span className="due-chip due-chip-none">不设时间</span>
  const overdue = status === 'active' && Boolean(dueDate) && datePart(dueDate) < todayStr()
  return (
    <span className={`due-chip ${overdue ? 'is-overdue' : ''}`}>
      {overdue ? '已逾期 · ' : ''}
      {stageTimeText(startDate, dueDate)}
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
  return (
    <article
      className={`goal-card ${goal.status === 'completed' ? 'is-completed' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => openOnKey(e, onOpen)}
      aria-label={`目标：${goal.title}`}
    >
      <div className="goal-card-top">
        <LevelBadge kind="goal" />
        {goal.status === 'completed' ? <span className="status-tag status-done">已完成</span> : null}
        <span className="goal-card-spacer" />
        <MembersStack goal={goal} />
      </div>
      <h3 className="goal-card-title">{goal.title}</h3>
      {goal.description ? <p className="goal-card-desc">{goal.description}</p> : null}
      <div className="goal-card-meta">
        <DueChip dueDate={goal.dueDate} status={goal.status} />
        <span className="meta-chip">{goal.stages.length} 个阶段</span>
        <span className="meta-chip">{goal.taskCount} 个事项</span>
      </div>
      <ProgressBar done={goal.progress.done} total={goal.progress.total} />
    </article>
  )
}

function StageCard({ stage, goal, onOpen }: { stage: Stage; goal: Goal; onOpen: () => void }) {
  return (
    <article
      className={`stage-card ${stage.status === 'completed' ? 'is-completed' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => openOnKey(e, onOpen)}
      aria-label={`阶段：${stage.title}，属于${goal.title}`}
    >
      <div className="stage-card-top">
        <LevelBadge kind="stage" />
        {stage.status === 'completed' ? <span className="status-tag status-done">已完成</span> : null}
      </div>
      <h3 className="stage-card-title">{stage.title}</h3>
      <button
        type="button"
        className="stage-card-goal"
        onClick={(e) => {
          e.stopPropagation()
          onOpen()
        }}
      >
        属于：{goal.title}
      </button>
      {stage.description ? <p className="stage-card-desc">{stage.description}</p> : null}
      <div className="goal-card-meta">
        <StageDateChip startDate={stage.startDate} dueDate={stage.dueDate} status={stage.status} />
        <span className="meta-chip">{stage.taskCount} 个事项</span>
      </div>
      <ProgressBar done={stage.progress.done} total={stage.progress.total} />
    </article>
  )
}

type TypeFilter = 'all' | 'goal' | 'stage'
type StatusFilter = 'all' | 'active' | 'completed'

interface QuadrantViewProps {
  goals: Goal[]
  onOpenGoal: (goalId: string) => void
  onCreateGoal: (quadrant: string) => void
}

export function QuadrantView({ goals, onOpenGoal, onCreateGoal }: QuadrantViewProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const hasStages = goals.some((g) => g.stages.length > 0)

  return (
    <div className="quadrant-view">
      <div className="filter-bar">
        <div className="filter-group">
          <span className="filter-label">类型</span>
          <div className="segmented segmented-sm" role="group" aria-label="类型筛选">
            {(
              [
                ['all', '全部'],
                ['goal', '只看目标'],
                ['stage', '只看阶段'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`segmented-btn ${typeFilter === key ? 'is-active' : ''}`}
                onClick={() => setTypeFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label">状态</span>
          <div className="segmented segmented-sm" role="group" aria-label="状态筛选">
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
      </div>

      {!hasStages && typeFilter === 'stage' ? (
        <p className="muted-line quad-empty-line">还没有阶段，进入目标详情即可为它添加阶段。</p>
      ) : null}

      <div className="quadrant-grid">
        {QUADRANTS.map((q) => {
          const meta = QUADRANT_MAP[q.key]
          const goalItems =
            typeFilter === 'stage'
              ? []
              : goals.filter(
                  (g) =>
                    g.quadrant === q.key &&
                    (statusFilter === 'all' || g.status === statusFilter),
                )
          const stageItems =
            typeFilter === 'goal'
              ? []
              : goals.flatMap((g) =>
                  g.stages
                    .filter(
                      (s) =>
                        s.quadrant === q.key &&
                        (statusFilter === 'all' || s.status === statusFilter),
                    )
                    .map((s) => ({ goal: g, stage: s })),
                )
          const sortedGoals = [...goalItems].sort((a, b) => {
            if (a.status !== b.status) return a.status === 'active' ? -1 : 1
            return 0
          })
          const sortedStages = [...stageItems].sort((a, b) => {
            if (a.stage.status !== b.stage.status) return a.stage.status === 'active' ? -1 : 1
            return 0
          })
          const total = sortedGoals.length + sortedStages.length
          return (
            <section key={q.key} className={`quadrant-cell quadrant-${q.key}`} aria-label={meta.label}>
              <header className="quadrant-head">
                <div className="quadrant-head-main">
                  <span className="quadrant-index">{meta.index}</span>
                  <div>
                    <h2>{meta.label}</h2>
                    <p>{meta.hint}</p>
                  </div>
                </div>
                <div className="quadrant-head-side">
                  <span className="count-pill">{total}</span>
                  <button
                    type="button"
                    className="icon-btn quad-add"
                    onClick={() => onCreateGoal(q.key)}
                    title={`在「${meta.label}」新建目标`}
                    aria-label={`在${meta.label}新建目标`}
                  >
                    <PlusIcon size={17} />
                  </button>
                </div>
              </header>
              <div className="quadrant-body">
                {total === 0 ? (
                  <p className="quadrant-empty">这个象限暂时没有目标或阶段</p>
                ) : (
                  <>
                    {sortedGoals.map((g) => (
                      <GoalCard key={g.id} goal={g} onOpen={() => onOpenGoal(g.id)} />
                    ))}
                    {sortedStages.map(({ goal, stage }) => (
                      <StageCard
                        key={stage.id}
                        stage={stage}
                        goal={goal}
                        onOpen={() => onOpenGoal(goal.id)}
                      />
                    ))}
                  </>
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

  const filtered = goals.filter((g) => statusFilter === 'all' || g.status === statusFilter)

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
            const directTasks = tasksFor(goal.tasks.filter((t) => !t.stageId || !goal.stages.some((s) => s.id === t.stageId)))
            const stageGroups = goal.stages
              .map((stage) => ({ stage, tasks: tasksFor(goal.tasks.filter((t) => t.stageId === stage.id)) }))
              .filter((group) => !mineOnly || group.tasks.length > 0)
            const isEmpty = directTasks.length === 0 && stageGroups.length === 0
            return (
              <section key={goal.id} className={`board-col ${goal.status === 'completed' ? 'is-completed' : ''}`}>
                <header className="board-col-head">
                  <button type="button" className="board-col-title" onClick={() => onOpenGoal(goal.id)}>
                    <LevelBadge kind="goal" />
                    <span>{goal.title}</span>
                  </button>
                  <div className="board-col-meta">
                    <DueChip dueDate={goal.dueDate} status={goal.status} />
                    <ProgressBar done={goal.progress.done} total={goal.progress.total} />
                  </div>
                </header>

                <div className="board-col-body">
                  {stageGroups.map(({ stage, tasks }) => (
                    <div key={stage.id} className={`board-stage ${stage.status === 'completed' ? 'is-completed' : ''}`}>
                      <button
                        type="button"
                        className="board-stage-head"
                        onClick={() => onOpenGoal(goal.id)}
                        title="查看目标详情"
                      >
                        <LevelBadge kind="stage" />
                        <span className="board-stage-title">{stage.title}</span>
                        <span className="board-stage-due">
                          {stageCompactTime(stage.startDate, stage.dueDate)}
                        </span>
                      </button>
                      {tasks.length ? (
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
                      )}
                    </div>
                  ))}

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
                    disabled={goal.status === 'completed'}
                  >
                    <PlusIcon size={14} />
                    阶段
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCreateTask(goal)}
                    disabled={goal.status === 'completed'}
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
