import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { formatMD } from '../lib/date'
import { navigate } from '../lib/router'
import type { RouteInfo } from '../lib/router'
import type { Goal, TaskItem } from '../lib/types'
import { useApp } from '../state/AppContext'
import { GoalModal, StageDrawer } from '../components/GoalForms'
import { BoardView, QuadrantView } from '../components/GoalViews'
import { TaskDrawer } from '../components/TaskDrawer'
import { EmptyState, Spinner } from '../components/ui'
import { BoardIcon, GoalsIcon, PlusIcon } from '../components/icons'

type GoalModalState = { mode: 'create'; quadrant?: string } | { mode: 'edit'; goal: Goal }
type TaskModalState =
  | { mode: 'create'; goal: Goal }
  | { mode: 'edit'; task: TaskItem }
  | null

export function GoalsPage({ route }: { route: RouteInfo }) {
  const { goals, goalsLoading, goalsError, refreshGoals, refreshAll, toast, notifyError } = useApp()
  const view: 'quadrant' | 'board' = route.query.get('view') === 'board' ? 'board' : 'quadrant'
  const [goalModal, setGoalModal] = useState<GoalModalState | null>(null)
  const [stageModal, setStageModal] = useState<{ goal: Goal } | null>(null)
  const [taskModal, setTaskModal] = useState<TaskModalState>(null)
  const openedNewRef = useRef(false)

  useEffect(() => {
    if (route.query.get('new') !== 'goal') {
      openedNewRef.current = false
      return
    }
    if (openedNewRef.current) return
    openedNewRef.current = true
    setGoalModal({ mode: 'create' })
    const v = route.query.get('view')
    navigate(v === 'board' ? '/goals?view=board' : '/goals', true)
  }, [route])

  const switchView = (next: 'quadrant' | 'board') => {
    if (next === view) return
    navigate(next === 'board' ? '/goals?view=board' : '/goals', true)
  }

  const toggleTask = async (task: TaskItem) => {
    try {
      if (task.completed) {
        await api.uncompleteTask(task.id)
        toast('已撤销完成')
      } else {
        const res = await api.completeTask(task.id)
        if (task.isRecurring) {
          if (res.task.status === 'ended') toast('已完成，该循环已结束')
          else toast(`已完成本期，下一期 ${formatMD(res.task.dueDate)}`)
        } else {
          toast('已完成')
        }
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <div className="page goals-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">目标地图</p>
          <h1 className="page-title">目标</h1>
          <p className="page-sub">目标定方向，阶段定路线，事项定今天；事项服务于目标。</p>
        </div>
        <div className="page-head-actions">
          <div className="segmented view-switch" role="group" aria-label="视图切换">
            <button
              type="button"
              className={`segmented-btn ${view === 'quadrant' ? 'is-active' : ''}`}
              onClick={() => switchView('quadrant')}
            >
              <GoalsIcon size={15} />
              四象限
            </button>
            <button
              type="button"
              className={`segmented-btn ${view === 'board' ? 'is-active' : ''}`}
              onClick={() => switchView('board')}
            >
              <BoardIcon size={15} />
              看板
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setGoalModal({ mode: 'create' })}
          >
            <PlusIcon size={17} />
            新建目标
          </button>
        </div>
      </header>

      <div className="hierarchy-strip" role="note" aria-label="层级说明">
        <div className="hierarchy-flow">
          <span className="level-badge level-goal">目标</span>
          <span className="hierarchy-arrow">→</span>
          <span className="level-badge level-stage">阶段</span>
          <span className="hierarchy-arrow">→</span>
          <span className="level-badge level-task">事项</span>
        </div>
        <p>
          先写目标（想达成的结果，如「能熟练使用英语交流」），再拆阶段（如「考四级」），最后列出事项（如「学习从句」）。
          相关事项请挂在目标或阶段下，用完成事项来推进目标；临时杂事可建为独立事项。
        </p>
      </div>

      {goalsError && goals.length === 0 ? (
        <div className="error-block">
          <p>{goalsError}</p>
          <button type="button" className="btn btn-ghost" onClick={() => void refreshGoals()}>
            重新加载
          </button>
        </div>
      ) : goalsLoading && goals.length === 0 ? (
        <Spinner label="正在整理目标…" />
      ) : goals.length === 0 ? (
        <EmptyState
          title="还没有目标"
          description="先写下一个真正想达成的目标，再把它拆成阶段，以及今天就能完成的事项。"
        >
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setGoalModal({ mode: 'create' })}
          >
            <PlusIcon size={17} />
            新建目标
          </button>
        </EmptyState>
      ) : view === 'quadrant' ? (
        <QuadrantView
          goals={goals}
          onOpenGoal={(id) => navigate(`/goals/${id}`)}
          onCreateGoal={(quadrant) => setGoalModal({ mode: 'create', quadrant })}
        />
      ) : (
        <BoardView
          goals={goals}
          onOpenGoal={(id) => navigate(`/goals/${id}`)}
          onCreateStage={(goal) => setStageModal({ goal })}
          onCreateTask={(goal) => setTaskModal({ mode: 'create', goal })}
          onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
          onToggleTask={toggleTask}
        />
      )}

      {goalModal ? (
        <GoalModal
          mode={goalModal.mode}
          goal={goalModal.mode === 'edit' ? goalModal.goal : undefined}
          defaultQuadrant={goalModal.mode === 'create' ? goalModal.quadrant : undefined}
          onClose={() => setGoalModal(null)}
          onSaved={(g) => {
            const wasCreate = goalModal.mode === 'create'
            void refreshAll()
            if (wasCreate) navigate(`/goals/${g.id}`)
          }}
        />
      ) : null}

      {stageModal ? (
        <StageDrawer
          mode="create"
          goal={stageModal.goal}
          onClose={() => setStageModal(null)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {taskModal ? (
        <TaskDrawer
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals}
          defaultGoalId={taskModal.mode === 'create' ? taskModal.goal.id : undefined}
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}
    </div>
  )
}
