import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { datePart, formatYMD, formatYMDTime, todayStr } from '../lib/date'
import { avatarTone, compareSortTime, sortTasks, sortTimeOf } from '../lib/format'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import type { Goal, Stage, TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { GoalModal, StageDrawer } from '../components/GoalForms'
import { TaskDrawer } from '../components/TaskDrawer'
import { TaskRow } from '../components/TaskRow'
import { MemberModal } from '../components/MemberModal'
import { ConfirmDialog, EmptyState, LevelBadge, Spinner } from '../components/ui'
import {
  CheckIcon,
  CheckSquareIcon,
  ChevronLeftIcon,
  ClockIcon,
  DiamondIcon,
  EditIcon,
  PlusIcon,
  TeamIcon,
  TrashIcon,
} from '../components/icons'

type StageModalState = { mode: 'create' } | { mode: 'edit'; stage: Stage } | null
type TaskModalState =
  | { mode: 'create'; stageId: string }
  | { mode: 'edit'; task: TaskItem }
  | null
type ConfirmState =
  | { kind: 'completeGoal' }
  | { kind: 'deleteGoal' }
  | { kind: 'completeStage'; stage: Stage }
  | { kind: 'deleteStage'; stage: Stage }
  | null

// 阶段排序：开始时间优先，未设置时按结束时间；都未设置排最后
function compareStages(a: Stage, b: Stage): number {
  return compareSortTime(sortTimeOf(a.startDate, a.dueDate), sortTimeOf(b.startDate, b.dueDate))
}

export function GoalDetailPage({ route }: { route: RouteInfo }) {
  const { user, goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const goalId = route.goalId || ''
  const [goal, setGoal] = useState<Goal | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [goalEditOpen, setGoalEditOpen] = useState(false)
  const [stageModal, setStageModal] = useState<StageModalState>(null)
  const [taskModal, setTaskModal] = useState<TaskModalState>(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [actionBusy, setActionBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError('')
    if (!goalId) {
      setNotFound(true)
      setLoading(false)
      return
    }
    api
      .getGoal(goalId)
      .then((res) => {
        if (cancelled) return
        setGoal(res.goal)
        setNotFound(false)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) return
        if (err instanceof ApiError && err.status === 404) {
          setGoal(null)
          setNotFound(true)
          setError(err.message)
        } else {
          setError(err instanceof Error ? err.message : '加载失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [goalId, dataVersion])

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
        toast('已标记为跟进中')
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const doCompleteGoal = async () => {
    if (!goal) return
    setActionBusy(true)
    try {
      const res = await api.completeGoal(goal.id)
      setGoal(res.goal)
      setConfirm(null)
      toast('目标已完成')
      await refreshAll()
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  const handleCompleteGoal = () => {
    if (!goal) return
    const open = goal.tasks.filter((t) => t.status === 'pending' || t.status === 'doing').length
    if (open > 0) setConfirm({ kind: 'completeGoal' })
    else void doCompleteGoal()
  }

  const doReopenGoal = async () => {
    if (!goal) return
    try {
      const res = await api.reopenGoal(goal.id)
      setGoal(res.goal)
      toast('目标已恢复进行中')
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const doDeleteGoal = async () => {
    if (!goal) return
    setActionBusy(true)
    try {
      await api.deleteGoal(goal.id)
      setConfirm(null)
      toast('目标已删除')
      await refreshAll()
      navigate('/goals', true)
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  const doCompleteStage = async (stage: Stage) => {
    setActionBusy(true)
    try {
      await api.completeStage(stage.id)
      setConfirm(null)
      toast('阶段已完成')
      await refreshAll()
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  const handleCompleteStage = (stage: Stage) => {
    if (!goal) return
    const open = goal.tasks.filter(
      (t) => t.stageId === stage.id && (t.status === 'pending' || t.status === 'doing'),
    ).length
    if (open > 0) setConfirm({ kind: 'completeStage', stage })
    else void doCompleteStage(stage)
  }

  const doReopenStage = async (stage: Stage) => {
    try {
      await api.reopenStage(stage.id)
      toast('阶段已恢复进行中')
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const doDeleteStage = async (stage: Stage) => {
    if (!goal) return
    setActionBusy(true)
    try {
      const hasTasks = goal.tasks.some((t) => t.stageId === stage.id)
      await api.deleteStage(stage.id)
      setConfirm(null)
      toast(
        hasTasks ? '阶段已删除，其下的事项已改为直接关联目标' : '阶段已删除',
      )
      await refreshAll()
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  if (loading && !goal) {
    return (
      <div className="page goal-detail-page">
        <Spinner label="正在打开这个目标…" />
      </div>
    )
  }

  if (!goal) {
    return (
      <div className="page goal-detail-page">
        <button type="button" className="back-link" onClick={() => navigate('/goals')}>
          <ChevronLeftIcon size={16} />
          返回目标
        </button>
        <EmptyState
          title={notFound ? '找不到这个目标' : '加载失败'}
          description={notFound ? '它可能已被删除，或者你没有查看权限。' : error || '请稍后重试。'}
        >
          <button type="button" className="btn btn-primary" onClick={() => navigate('/goals')}>
            回到目标列表
          </button>
          {!notFound ? (
            <button type="button" className="btn btn-ghost" onClick={() => void refreshAll()}>
              重新加载
            </button>
          ) : null}
        </EmptyState>
      </div>
    )
  }

  const isCreator = Boolean(user && user.id === goal.creatorId)
  const completed = goal.status === 'completed'
  const pct =
    goal.progress.total > 0
      ? Math.min(100, Math.round((goal.progress.done / goal.progress.total) * 100))
      : 0
  const orderedStages = [
    ...goal.stages.filter((s) => s.status === 'active').sort(compareStages),
    ...goal.stages.filter((s) => s.status === 'completed').sort(compareStages),
  ]
  const directTasks = sortTasks(goal.tasks.filter((t) => !t.stageId))
  const pendingCount = goal.tasks.filter((t) => t.status === 'pending').length
  const doingCount = goal.tasks.filter((t) => t.status === 'doing').length
  const openCount = pendingCount + doingCount
  const doneCount = goal.tasks.filter((t) => t.status === 'done').length
  const endedCount = goal.tasks.filter((t) => t.status === 'ended').length
  const goalOverdue = goal.status === 'active' && goal.dueDate && goal.dueDate < todayStr()
  const confirmTaskCount =
    confirm?.kind === 'completeGoal'
      ? openCount
      : confirm?.kind === 'completeStage'
        ? goal.tasks.filter(
            (t) =>
              t.stageId === confirm.stage.id && (t.status === 'pending' || t.status === 'doing'),
          ).length
        : 0
  const confirmStageTaskCount =
    confirm?.kind === 'deleteStage'
      ? goal.tasks.filter((t) => t.stageId === confirm.stage.id).length
      : 0

  return (
    <div className="page goal-detail-page">
      <button type="button" className="back-link" onClick={() => navigate('/goals')}>
        <ChevronLeftIcon size={16} />
        返回目标
      </button>

      <section className={`goal-hero ${completed ? 'is-completed' : ''}`}>
        <div className="goal-hero-main">
          <div className="goal-hero-top">
            <LevelBadge kind="goal" />
            <span className={`status-tag ${completed ? 'status-done' : 'status-active'}`}>
              {completed ? '已完成' : '进行中'}
            </span>
            {goal.shared ? <span className="status-tag status-shared">共享中</span> : null}
          </div>
          <h1 className="goal-hero-title">{goal.title}</h1>
          {goal.description ? (
            <p className="goal-hero-desc">{goal.description}</p>
          ) : (
            <p className="goal-hero-desc is-empty">还没有描述，点击「编辑目标」补充它的意义。</p>
          )}
          <div className="goal-hero-meta">
            <span className={`due-chip ${goalOverdue ? 'is-overdue' : ''}`}>
              {goal.dueDate
                ? `${goalOverdue ? '已逾期 · ' : ''}达成时间：${formatYMD(goal.dueDate)}`
                : '不设达成时间'}
            </span>
            <span className="meta-chip">{goal.stages.length} 个阶段</span>
            <span className="meta-chip">{goal.taskCount} 个事项</span>
          </div>
          <div className="hero-progress">
            <div className="hero-progress-head">
              <span>完成进度</span>
              <strong>
                {goal.progress.done} / {goal.progress.total} 个事项 · {pct}%
              </strong>
            </div>
            <div className="hero-progress-track">
              <div className="hero-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="goal-hero-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setTaskModal({ mode: 'create', stageId: '' })}
            disabled={completed}
            title={completed ? '目标已完成，恢复进行中后才能新增事项' : undefined}
          >
            <PlusIcon size={16} />
            新建事项
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setStageModal({ mode: 'create' })}
            disabled={completed}
            title={completed ? '目标已完成，恢复进行中后才能新增阶段' : undefined}
          >
            <PlusIcon size={16} />
            新建阶段
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setGoalEditOpen(true)}>
            <EditIcon size={16} />
            编辑目标
          </button>
          {completed ? (
            <button type="button" className="btn btn-ghost" onClick={() => void doReopenGoal()}>
              恢复进行中
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={handleCompleteGoal}>
              <CheckIcon size={16} />
              标记完成
            </button>
          )}
          {isCreator ? (
            <button
              type="button"
              className="btn btn-ghost btn-danger-text"
              onClick={() => setConfirm({ kind: 'deleteGoal' })}
            >
              <TrashIcon size={16} />
              删除目标
            </button>
          ) : null}
        </div>
      </section>

      {completed ? (
        <div className="form-note detail-completed-note">
          目标已完成，阶段与事项保留为历史记录。恢复进行中后才能新增阶段或事项。
        </div>
      ) : null}

      <div className="detail-layout">
        <div className="detail-main">
          <section className="detail-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-stage">
                  <DiamondIcon size={15} />
                </span>
                <h2>阶段</h2>
                <span className="count-pill">{goal.stages.length}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setStageModal({ mode: 'create' })}
                disabled={completed}
              >
                <PlusIcon size={14} />
                新建阶段
              </button>
            </div>

            {orderedStages.length === 0 ? (
              <EmptyState
                title="还没有阶段"
                description="阶段是通往目标的必经之路。比如目标「能熟练使用英语交流」下可以有「考四级」「考六级」；事项也可以直接关联目标。"
              >
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStageModal({ mode: 'create' })}
                  disabled={completed}
                >
                  <PlusIcon size={16} />
                  新建阶段
                </button>
              </EmptyState>
            ) : (
              <div className="stage-list">
                {orderedStages.map((stage) => {
                  const stageTasks = sortTasks(goal.tasks.filter((t) => t.stageId === stage.id))
                  const stageDone = stage.status === 'completed'
                  const stageOverdue =
                    stage.status === 'active' && stage.dueDate && datePart(stage.dueDate) < todayStr()
                  const canAddTask = !stageDone && !completed
                  return (
                    <article
                      key={stage.id}
                      className={`stage-block ${stageDone ? 'is-completed' : ''}`}
                    >
                      <header className="stage-block-head">
                        <div className="stage-block-title">
                          <div className="stage-title-line">
                            <LevelBadge kind="stage" />
                            <h3>{stage.title}</h3>
                            {stageDone ? <span className="status-tag status-done">已完成</span> : null}
                          </div>
                          <span className="stage-affil">属于：{goal.title}</span>
                          {stage.description ? (
                            <p className="stage-desc">{stage.description}</p>
                          ) : null}
                          <div className="stage-meta">
                            <span className={`due-chip ${stageOverdue ? 'is-overdue' : ''}`}>
                              {stage.startDate || stage.dueDate
                                ? `${stageOverdue ? '已逾期 · ' : ''}${
                                    stage.startDate ? `开始：${formatYMDTime(stage.startDate)}` : ''
                                  }${
                                    stage.startDate && stage.dueDate ? ' · ' : ''
                                  }${stage.dueDate ? `结束：${formatYMDTime(stage.dueDate)}` : ''}`
                                : '不设时间'}
                            </span>
                            <span className="meta-chip">
                              {stage.progress.done}/{stage.progress.total} 个事项
                            </span>
                          </div>
                        </div>
                        <div className="stage-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setTaskModal({ mode: 'create', stageId: stage.id })}
                            disabled={!canAddTask}
                            title={
                              !canAddTask ? (completed ? '目标已完成' : '阶段已完成，恢复进行中后才能新增事项') : undefined
                            }
                          >
                            <PlusIcon size={14} />
                            事项
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setStageModal({ mode: 'edit', stage })}
                          >
                            <EditIcon size={14} />
                            编辑
                          </button>
                          {stageDone ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => void doReopenStage(stage)}
                            >
                              恢复进行中
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleCompleteStage(stage)}
                            >
                              <CheckIcon size={14} />
                              完成
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-danger-text"
                            onClick={() => setConfirm({ kind: 'deleteStage', stage })}
                          >
                            <TrashIcon size={14} />
                            删除
                          </button>
                        </div>
                      </header>

                      {stageTasks.length > 0 ? (
                        <ul className="task-list stage-task-list">
                          {stageTasks.map((t) => (
                            <TaskRow
                              key={t.id}
                              task={t}
                              onToggle={toggleTask}
                              onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                              hidePath
                            />
                          ))}
                        </ul>
                      ) : (
                        <p className="muted-line stage-empty">
                          这个阶段还没有事项。
                          {canAddTask ? '为它添加一个今天能完成的事项吧。' : ''}
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <section className="detail-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-task">
                  <CheckSquareIcon size={15} />
                </span>
                <h2>直接关联目标的事项</h2>
                <span className="count-pill">{directTasks.length}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setTaskModal({ mode: 'create', stageId: '' })}
                disabled={completed}
              >
                <PlusIcon size={14} />
                新建事项
              </button>
            </div>
            {directTasks.length > 0 ? (
              <ul className="task-list">
                {directTasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    onToggle={toggleTask}
                    onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                    hidePath
                  />
                ))}
              </ul>
            ) : (
              <p className="muted-line">
                暂时没有直接关联到目标的事项。事项也可以只关联到某个阶段。
              </p>
            )}
          </section>
        </div>

        <aside className="detail-side">
          <section className="side-card">
            <header className="side-card-head">
              <h3>
                <TeamIcon size={16} />
                共享成员
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMembersOpen(true)}
              >
                {isCreator ? '管理成员' : '查看成员'}
              </button>
            </header>
            <ul className="side-member-list">
              {(goal.members || []).map((m) => (
                <li key={m.id}>
                  <span className={`avatar avatar-sm tone-${avatarTone(m.nickname)}`}>
                    {m.nickname.slice(0, 1)}
                  </span>
                  <span className="side-member-text">
                    <strong>
                      {m.nickname}
                      {user && m.id === user.id ? '（我）' : ''}
                    </strong>
                    <small>{m.id === goal.creatorId ? '创建者' : m.email}</small>
                  </span>
                </li>
              ))}
            </ul>
            {goal.members.length <= 1 ? (
              <p className="side-hint">
                还没有其他成员。添加成员后，可以一起推进这个目标，并把事项指派给对方。
              </p>
            ) : (
              <p className="side-hint">成员都可以查看、编辑、完成或删除阶段与事项，并指派负责人。</p>
            )}
          </section>

          <section className="side-card">
            <h3>
              <ClockIcon size={16} />
              事项统计
            </h3>
            <div className="side-stats">
              <div>
                <span>待跟进</span>
                <strong>{pendingCount}</strong>
              </div>
              <div>
                <span>跟进中</span>
                <strong>{doingCount}</strong>
              </div>
              <div>
                <span>已完成</span>
                <strong>{doneCount}</strong>
              </div>
              <div>
                <span>循环结束</span>
                <strong>{endedCount}</strong>
              </div>
            </div>
            <p className="side-hint">
              点一下勾选框先标记为跟进中，再点一次才完成；循环事项完成一期后自动推进。
            </p>
          </section>
        </aside>
      </div>

      {goalEditOpen ? (
        <GoalModal
          mode="edit"
          goal={goal}
          onClose={() => setGoalEditOpen(false)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {stageModal ? (
        <StageDrawer
          mode={stageModal.mode}
          goal={goal}
          stage={stageModal.mode === 'edit' ? stageModal.stage : undefined}
          onClose={() => setStageModal(null)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {taskModal ? (
        <TaskDrawer
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals.length ? goals : [goal]}
          defaultGoalId={goal.id}
          defaultStageId={taskModal.mode === 'create' ? taskModal.stageId || undefined : undefined}
          defaultDate={todayStr()}
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}

      {membersOpen ? (
        <MemberModal goal={goal} onClose={() => setMembersOpen(false)} onChanged={refreshAll} />
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={
            confirm.kind === 'completeGoal'
              ? '完成这个目标？'
              : confirm.kind === 'deleteGoal'
                ? '删除这个目标？'
                : confirm.kind === 'completeStage'
                  ? `完成阶段「${confirm.stage.title}」？`
                  : `删除阶段「${confirm.stage.title}」？`
          }
          message={
            confirm.kind === 'completeGoal'
              ? `还有 ${confirmTaskCount} 个未完成的事项。完成后目标会标记为已完成，这些记录会保留，但不能再新增阶段或事项；可随时恢复进行中。`
              : confirm.kind === 'deleteGoal'
                ? '删除后，这个目标下的所有阶段、事项以及循环历史记录都会一并删除，且无法恢复。'
                : confirm.kind === 'completeStage'
                  ? `阶段下还有 ${confirmTaskCount} 个未完成的事项。完成后阶段会标记为已完成，事项保留，但不能再向这个阶段新增或移入事项；可随时恢复进行中。`
                  : confirmStageTaskCount > 0
                    ? `删除后，阶段下的 ${confirmStageTaskCount} 个事项不会被删除，将改为直接关联到目标「${goal.title}」，历史记录会保留。`
                    : '删除后无法恢复，确定要删除这个阶段吗？'
          }
          confirmLabel={
            confirm.kind === 'deleteGoal'
              ? '删除目标'
              : confirm.kind === 'deleteStage'
                ? '删除阶段'
                : confirm.kind === 'completeGoal'
                  ? '标记完成'
                  : '完成阶段'
          }
          danger={confirm.kind === 'deleteGoal' || confirm.kind === 'deleteStage'}
          busy={actionBusy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm.kind === 'completeGoal') void doCompleteGoal()
            else if (confirm.kind === 'deleteGoal') void doDeleteGoal()
            else if (confirm.kind === 'completeStage') void doCompleteStage(confirm.stage)
            else void doDeleteStage(confirm.stage)
          }}
        />
      ) : null}
    </div>
  )
}
