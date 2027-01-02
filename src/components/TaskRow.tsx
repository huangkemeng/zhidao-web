import { useState } from 'react'
import type { DragEvent, MouseEvent } from 'react'
import { useApp } from '../state/AppContext'
import {
  addDays,
  datePart,
  formatDateTimeShort,
  formatMD,
  formatMDTime,
  nextMonday,
  relativeDue,
  timePart,
  todayStr,
} from '../lib/date'
import {
  QUADRANT_MAP,
  avatarTone,
  describeRecurrence,
  quadrantOfTask,
  taskOverdueState,
} from '../lib/format'
import { navigate } from '../lib/router'
import type { TaskItem } from '../lib/types'
import { OverdueTag } from './ui'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, EditIcon, RepeatIcon } from './icons'

interface TaskRowProps {
  task: TaskItem
  onToggle: (task: TaskItem) => void | Promise<void>
  onEdit: (task: TaskItem) => void
  onPlanToday?: (task: TaskItem) => void | Promise<void>
  onReschedule?: (task: TaskItem, date: string) => void
  onMoveUp?: (task: TaskItem) => void | Promise<void>
  onMoveDown?: (task: TaskItem) => void | Promise<void>
  hidePath?: boolean
  showPathLabels?: boolean
  compact?: boolean
  showEdit?: boolean
  toggleDisabled?: boolean
  toggleDisabledReason?: string
  isDraggable?: boolean
  isMoving?: boolean
  onDragStart?: (e: DragEvent<HTMLLIElement>) => void
  onDragEnd?: () => void
}

export function TaskRow({
  task,
  onToggle,
  onEdit,
  onPlanToday,
  onReschedule,
  onMoveUp,
  onMoveDown,
  hidePath,
  showPathLabels = false,
  compact,
  showEdit = true,
  toggleDisabled = false,
  toggleDisabledReason,
  isDraggable = false,
  isMoving = false,
  onDragStart,
  onDragEnd,
}: TaskRowProps) {
  const { user } = useApp()
  const [busy, setBusy] = useState(false)

  const loopEnded = task.isRecurring && task.status === 'ended'
  const doing = task.status === 'doing'
  const done = task.completed || task.status === 'done' || task.status === 'ended'
  // 已完成（含循环结束）的事项不可再改状态，勾选框直接置灰禁用。
  const toggleLocked = done
  const displayDate = !task.isRecurring && task.dueDate ? task.dueDate : task.occurDate || task.dueDate
  const displayDay = datePart(displayDate)
  const dueTime = !task.isRecurring ? timePart(displayDate) : ''
  const isToday = displayDay === todayStr()
  const isFutureOccurrence =
    !done && task.isRecurring && Boolean(task.occurDate) && displayDay > todayStr()
  // 逾期只看时间维度：过了结束时间未完成是严重逾期，过了开始时间仍在待跟进是逾期。
  // 循环事项尚未到来的期次、以及没有设置时间的事项都不参与逾期判断。
  const overdueState = isFutureOccurrence ? null : taskOverdueState(task)
  const overdue = overdueState === 'severe'
  const overdueWarn = overdueState === 'overdue'
  const showRange =
    !done && !isFutureOccurrence && !task.isRecurring && Boolean(task.startDate) && task.startDate !== displayDay
  // 行内快捷动作只在今日页启用：逾期非循环可顺延，未计划（未设开始时间）非循环可加入今天。
  const canReschedule = Boolean(onReschedule) && !task.isRecurring && !done && overdue
  const canPlanToday = Boolean(onPlanToday) && !task.isRecurring && !done && task.startDate === ''

  const dateText = done
    ? task.completedAt
      ? `完成于 ${formatDateTimeShort(task.completedAt)}`
      : '已完成'
    : isFutureOccurrence
      ? `计划于 ${formatMD(displayDay)}`
      : task.isRecurring
        ? `下一期 ${isToday ? '今天' : relativeDue(displayDay)}`
        : isToday
          ? dueTime
            ? `今天 ${dueTime}`
            : '今天'
          : displayDate
            ? `${relativeDue(displayDay)}${!overdue && dueTime ? ` ${dueTime}` : ''}`
            : '未设日期'

  const assigneeName = task.assigneeName || '未指派'
  const quadrantKey = quadrantOfTask(task)
  const quadrantMeta = QUADRANT_MAP[quadrantKey]
  const isMe = user && task.assigneeId === user.id
  const disabled = toggleLocked || busy || toggleDisabled
  const toggleTitle = toggleLocked
    ? loopEnded
      ? '循环已结束，不可修改状态'
      : '已完成，不可修改状态'
    : toggleDisabled
      ? toggleDisabledReason || '当前不可操作'
      : doing
        ? '点击标记完成'
        : '点击标记为进行中'
  const toggleLabel = toggleLocked ? (loopEnded ? '循环已结束' : '已完成') : doing ? '标记完成' : '标记为进行中'

  const handleToggle = async (e: MouseEvent) => {
    e.stopPropagation()
    if (disabled) return
    setBusy(true)
    try {
      await onToggle(task)
    } finally {
      setBusy(false)
    }
  }

  const pathText = hidePath
    ? ''
    : task.goalId
      ? `${task.goalTitle}${task.stageTitle ? ` / ${task.stageTitle}` : ''}`
      : '独立事项'

  const renderPath = () => {
    if (hidePath) return null
    if (!task.goalId) {
      return <span className="task-path is-standalone">独立事项</span>
    }
    if (showPathLabels) {
      return (
        <>
          <button
            type="button"
            className="task-path"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/goals/${task.goalId}`)
            }}
            title="查看所属目标"
          >
            目标：{task.goalTitle}
          </button>
          {task.stageTitle ? (
            <span className="task-path is-standalone">阶段：{task.stageTitle}</span>
          ) : null}
        </>
      )
    }
    return (
      <button
        type="button"
        className="task-path"
        onClick={(e) => {
          e.stopPropagation()
          navigate(`/goals/${task.goalId}`)
        }}
        title="查看所属目标"
      >
        {pathText}
      </button>
    )
  }

  return (
    <li
      className={`task-row ${done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''} ${
        overdueWarn ? 'is-overdue-warn' : ''
      } ${compact ? 'is-compact' : ''} ${task.assigneeId && !isMe ? 'is-assigned-other' : ''} ${
        isDraggable ? 'is-draggable' : ''
      } ${isMoving ? 'is-moving' : ''}`}
      draggable={isDraggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <button
        type="button"
        className={`task-check ${done ? 'is-checked' : ''} ${doing ? 'is-doing' : ''} ${
          busy ? 'is-busy' : ''
        }`}
        onClick={handleToggle}
        disabled={disabled}
        aria-label={toggleLabel}
        aria-pressed={done}
        title={toggleTitle}
      >
        {done ? <CheckIcon size={14} /> : doing ? <span className="task-check-dot" /> : null}
      </button>

      <div className="task-main">
        <div className="task-title-line">
          <span
            className="task-title"
            title={task.description ? `${task.title}\n${task.description}` : task.title}
          >
            {task.title}
          </span>
          {task.isRecurring ? (
            <span className={`recur-chip ${loopEnded ? 'is-ended' : ''}`}>
              <RepeatIcon size={12} />
              {loopEnded ? '循环已结束' : describeRecurrence(task.recurrence)}
            </span>
          ) : null}
          {quadrantMeta ? (
            <span
              className={`quadrant-chip quadrant-${quadrantKey} ${done ? 'is-muted' : ''}`}
              title={`优先级：${quadrantMeta.label}（${quadrantMeta.hint}）`}
            >
              {quadrantMeta.label}
            </span>
          ) : null}
        </div>
        <div className="task-meta">
          {renderPath()}
          <span className={`task-due ${overdue ? 'is-red' : overdueWarn ? 'is-amber' : ''}`}>
            {overdue ? (
              <>
                <span className="overdue-dot" />
                {showRange
                  ? `${formatMDTime(task.startDate)} – ${formatMDTime(displayDate)} · ${dateText}`
                  : `${formatMDTime(displayDate)} · ${dateText}`}
              </>
            ) : showRange ? (
              `${formatMDTime(task.startDate)} – ${dateText}`
            ) : (
              dateText
            )}
          </span>
          <OverdueTag state={overdueState} />
          {canReschedule && onReschedule ? (
            <span className="task-quick">
              <button
                type="button"
                className="task-quick-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  void onReschedule(task, todayStr())
                }}
              >
                改到今天
              </button>
              <button
                type="button"
                className="task-quick-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  void onReschedule(task, addDays(todayStr(), 1))
                }}
              >
                明天
              </button>
              <button
                type="button"
                className="task-quick-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  void onReschedule(task, nextMonday())
                }}
              >
                下周一
              </button>
            </span>
          ) : null}
          {canPlanToday && onPlanToday ? (
            <button
              type="button"
              className="task-quick-btn"
              onClick={(e) => {
                e.stopPropagation()
                void onPlanToday(task)
              }}
            >
              加入今天
            </button>
          ) : null}
          <span className="assignee-chip" title={`负责人：${assigneeName}`}>
            <span className={`avatar avatar-xs tone-${avatarTone(assigneeName)}`}>
              {assigneeName.slice(0, 1)}
            </span>
            {assigneeName}
            {isMe ? <em>（我）</em> : null}
          </span>
          {done && task.completedByName && task.completedBy !== task.assigneeId ? (
            <span className="task-by">由 {task.completedByName} 完成</span>
          ) : null}
        </div>
      </div>

      {onMoveUp || onMoveDown ? (
        <span className="task-order">
          <button
            type="button"
            className="task-order-btn"
            disabled={!onMoveUp || busy}
            onClick={(e) => {
              e.stopPropagation()
              void onMoveUp?.(task)
            }}
            aria-label={`上移事项：${task.title}`}
            title="上移"
          >
            <ChevronUpIcon size={14} />
          </button>
          <button
            type="button"
            className="task-order-btn"
            disabled={!onMoveDown || busy}
            onClick={(e) => {
              e.stopPropagation()
              void onMoveDown?.(task)
            }}
            aria-label={`下移事项：${task.title}`}
            title="下移"
          >
            <ChevronDownIcon size={14} />
          </button>
        </span>
      ) : null}

      {showEdit ? (
        <button
          type="button"
          className="icon-btn task-edit"
          onClick={(e) => {
            e.stopPropagation()
            onEdit(task)
          }}
          aria-label={`编辑事项：${task.title}`}
          title="编辑"
        >
          <EditIcon size={16} />
        </button>
      ) : null}
    </li>
  )
}
