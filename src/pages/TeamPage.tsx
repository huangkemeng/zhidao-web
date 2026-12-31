import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { formatMD } from '../lib/date'
import { sortGoals, sortTasks } from '../lib/format'
import { navigate } from '../lib/router'
import type { TaskItem, TeamResp } from '../lib/types'
import { useApp } from '../state/AppContext'
import { TaskDrawer } from '../components/TaskDrawer'
import { TaskRow } from '../components/TaskRow'
import { GoalCard } from '../components/GoalViews'
import { EmptyState, Spinner } from '../components/ui'
import { CheckSquareIcon, TeamIcon } from '../components/icons'

export function TeamPage() {
  const { goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const [data, setData] = useState<TeamResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<TaskItem | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .team()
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
  }, [dataVersion])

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

  const assigned = sortTasks(data?.assigned || [])
  const sharedGoals = sortGoals(data?.sharedGoals || [])

  return (
    <div className="page team-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">一起推进</p>
          <h1 className="page-title">团队</h1>
          <p className="page-sub">看看指派给我的事项，以及团队正在共享的目标。</p>
        </div>
      </header>

      {error && !data ? (
        <div className="error-block">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={() => void refreshAll()}>
            重新加载
          </button>
        </div>
      ) : loading && !data ? (
        <Spinner label="正在同步团队事项…" />
      ) : (
        <>
          <section className="team-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-task">
                  <CheckSquareIcon size={15} />
                </span>
                <h2>指派给我的事项</h2>
                <span className="count-pill">{assigned.length}</span>
              </div>
              <span className="section-note">按开始、结束时间与优先级排序，逾期事项优先出现在今日</span>
            </div>

            {assigned.length > 0 ? (
              <ul className="task-list">
                {assigned.map((t) => (
                  <TaskRow key={t.id} task={t} onToggle={toggleTask} onEdit={setEditing} />
                ))}
              </ul>
            ) : (
              <EmptyState
                title="暂时没有指派给你的事项"
                description="当团队成员在共享目标里把事项指派给你时，会出现在这里。你也可以先进入共享目标自己新建一个事项。"
              >
                <button type="button" className="btn btn-ghost" onClick={() => navigate('/goals')}>
                  查看目标
                </button>
              </EmptyState>
            )}
          </section>

          <section className="team-section">
            <div className="section-head">
              <div className="section-title-group">
                <span className="section-mark section-mark-goal">
                  <TeamIcon size={15} />
                </span>
                <h2>共享目标</h2>
                <span className="count-pill">{sharedGoals.length}</span>
              </div>
              <span className="section-note">成员都可以查看与编辑目标下的阶段和所有事项</span>
            </div>

            {sharedGoals.length > 0 ? (
              <div className="team-goal-grid">
                {sharedGoals.map((g) => (
                  <GoalCard key={g.id} goal={g} onOpen={() => navigate(`/goals/${g.id}`)} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有共享目标"
                description="进入任意目标详情，点击「管理成员」添加成员后，它就会成为共享目标，团队可以一起推进并互相指派事项。"
              >
                <button type="button" className="btn btn-ghost" onClick={() => navigate('/goals')}>
                  去目标里选择一个目标
                </button>
              </EmptyState>
            )}
          </section>
        </>
      )}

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
