import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { datePart, joinDateTime, parseDate, timePart, todayStr } from '../lib/date'
import { QUADRANT_MAP, WEEKDAY_OPTIONS, quadrantOf } from '../lib/format'
import type { Goal, Recurrence, TaskItem, User } from '../lib/types'
import { useApp } from '../state/AppContext'
import { ConfirmDialog, Drawer } from './ui'

function isoWeekday(s: string): number {
  const d = parseDate(s)
  return ((d.getDay() + 6) % 7) + 1
}

function membersOf(goal: Goal | undefined, user: User | null): User[] {
  if (goal?.members?.length) return goal.members
  return user ? [user] : []
}

function pickAssignee(goal: Goal | undefined, preferred: string, user: User | null): string {
  const members = membersOf(goal, user)
  if (preferred && members.some((m) => m.id === preferred)) return preferred
  if (user && members.some((m) => m.id === user.id)) return user.id
  return members[0]?.id ?? ''
}

function normalizeWeekdays(days: number[]): string {
  return [...(days || [])].sort((a, b) => a - b).join(',')
}

interface TaskDrawerProps {
  mode: 'create' | 'edit'
  task?: TaskItem
  goals: Goal[]
  defaultGoalId?: string
  defaultStageId?: string
  defaultDate?: string
  defaultAssigneeId?: string
  defaultImportant?: boolean
  defaultUrgent?: boolean
  onClose: () => void
  onChanged: () => void | Promise<void>
}

type ConfirmAction = 'rule' | 'endLoop' | 'delete' | null

export function TaskDrawer({
  mode,
  task,
  goals,
  defaultGoalId,
  defaultStageId,
  defaultDate,
  defaultAssigneeId,
  defaultImportant,
  defaultUrgent,
  onClose,
  onChanged,
}: TaskDrawerProps) {
  const { user, toast } = useApp()
  const initialGoalId = task ? task.goalId : defaultGoalId || goals[0]?.id || ''
  const initialGoal = goals.find((g) => g.id === initialGoalId)
  const initialStageId = task ? task.stageId : defaultStageId || ''
  const initialDue = datePart(task?.dueDate || defaultDate || todayStr())
  const initialRecurring = task?.isRecurring ?? false
  const initialRec = task?.recurrence
  const initialFreq: Recurrence['freq'] =
    initialRec && initialRec.freq ? initialRec.freq : 'daily'
  const initialWeekdays =
    initialRec && initialRec.weekdays && initialRec.weekdays.length
      ? initialRec.weekdays
      : [isoWeekday(initialDue)]
  const initialDay = initialRec && initialRec.day ? initialRec.day : parseDate(initialDue).getDate()
  const initialEndDate = initialRec?.endDate || ''

  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [goalId, setGoalId] = useState(initialGoalId)
  const [stageId, setStageId] = useState(initialStageId)
  const [assigneeId, setAssigneeId] = useState(() =>
    task?.assigneeId || pickAssignee(initialGoal, defaultAssigneeId || user?.id || '', user),
  )
  const [startDate, setStartDate] = useState(datePart(task?.startDate ?? ''))
  const [startTime, setStartTime] = useState(timePart(task?.startDate ?? ''))
  const [dueDate, setDueDate] = useState(initialDue)
  const [dueTime, setDueTime] = useState(timePart(task?.dueDate || ''))
  const [isRecurring, setIsRecurring] = useState(initialRecurring)
  const [important, setImportant] = useState(task?.important ?? defaultImportant ?? true)
  const [urgent, setUrgent] = useState(task?.urgent ?? defaultUrgent ?? false)
  const [freq, setFreq] = useState<Recurrence['freq']>(initialFreq)
  const [weekdays, setWeekdays] = useState<number[]>(initialWeekdays)
  const [monthDay, setMonthDay] = useState<string>(String(initialDay))
  const [useEnd, setUseEnd] = useState(Boolean(initialEndDate))
  const [endDate, setEndDate] = useState(initialEndDate || '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)

  const selectedGoal = goals.find((g) => g.id === goalId)
  const stages = selectedGoal?.stages ?? []
  const members = membersOf(selectedGoal, user)
  const loopEnded = mode === 'edit' && task?.isRecurring === true && task?.status === 'ended'
  const schedulingDisabled = loopEnded
  const quadrantKey = quadrantOf(important, urgent)
  const quadrantMeta = QUADRANT_MAP[quadrantKey]

  const onGoalChange = (nextGoalId: string) => {
    setGoalId(nextGoalId)
    setStageId('')
    const g = goals.find((x) => x.id === nextGoalId)
    setAssigneeId((prev) => pickAssignee(g, prev, user))
  }

  const onDueDateChange = (v: string) => {
    setDueDate(v)
    if (v && freq === 'monthly') setMonthDay(String(parseDate(v).getDate()))
  }

  const toggleRecurring = (checked: boolean) => {
    setIsRecurring(checked)
    if (checked) {
      setDueTime('')
      if (!weekdays.length) setWeekdays([isoWeekday(dueDate)])
      if (freq === 'monthly') setMonthDay(String(parseDate(dueDate).getDate()))
    }
  }

  const toggleWeekday = (d: number) => {
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)))
  }

  const buildRecurrence = (): Recurrence | null => {
    if (!isRecurring) return null
    return {
      freq,
      weekdays: freq === 'weekly' ? [...weekdays].sort((a, b) => a - b) : [],
      day: freq === 'monthly' ? Number(monthDay) : 0,
      endDate: useEnd ? endDate : '',
    }
  }

  const validate = (): Record<string, string> => {
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 80) errs.title = '请输入 1-80 字的事项标题'
    if (description.length > 300) errs.description = '描述不能超过 300 字'
    if (goalId && stageId && !stages.some((s) => s.id === stageId)) errs.association = '关联的阶段不存在'
    if (!assigneeId) errs.assignee = '请选择负责人'
    if (!dueDate) errs.dueDate = isRecurring ? '请选择首次日期' : '请选择结束时间'
    else if (dueDate < todayStr() && (mode === 'create' || dueDate !== datePart(task?.dueDate || '')))
      errs.dueDate = isRecurring ? '首次日期不能早于今天' : '结束时间不能早于今天'
    if (
      startDate &&
      dueDate &&
      (startDate > dueDate || (startDate === dueDate && startTime && dueTime && startTime > dueTime))
    )
      errs.startDate = isRecurring ? '开始时间不能晚于首次日期' : '开始时间不能晚于结束时间'
    if (isRecurring && !schedulingDisabled) {
      if (freq === 'weekly' && !weekdays.length) errs.recurrence = '请至少选择一个星期'
      if (freq === 'monthly') {
        const n = Number(monthDay)
        if (!Number.isInteger(n) || n < 1 || n > 31) errs.recurrence = '请输入 1-31 之间的日期'
      }
      if (useEnd) {
        if (!endDate) errs.recurrence = '请选择循环结束日期'
        else if (endDate < todayStr()) errs.recurrence = '循环结束日期不能早于今天'
        else if (dueDate && endDate < dueDate) errs.recurrence = '循环结束日期不能早于首次日期'
      }
    }
    return errs
  }

  const scheduleChanged = (): boolean => {
    if (mode !== 'edit' || !task) return false
    const old = task.recurrence
    if (task.isRecurring !== isRecurring) return true
    if (!isRecurring) return false
    if (task.dueDate !== dueDate) return true
    if ((old?.freq || '') !== freq) return true
    if (freq === 'weekly' && normalizeWeekdays(old?.weekdays || []) !== normalizeWeekdays(weekdays))
      return true
    if (freq === 'monthly' && (old?.day || 0) !== Number(monthDay)) return true
    if ((old?.endDate || '') !== (useEnd ? endDate : '')) return true
    return false
  }

  const persist = async () => {
    setBusy(true)
    setFormError('')
    try {
      const payload = {
        goalId,
        stageId,
        title: title.trim(),
        description,
        assigneeId,
        startDate: joinDateTime(startDate, startTime),
        dueDate: joinDateTime(dueDate, isRecurring ? '' : dueTime),
        isRecurring,
        important,
        urgent,
        recurrence: buildRecurrence(),
      }
      if (mode === 'create') {
        await api.createTask(payload)
        toast('事项已创建')
      } else {
        await api.updateTask(task!.id, payload)
        toast('已保存')
      }
      await onChanged()
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (scheduleChanged()) {
      setConfirmAction('rule')
      return
    }
    void persist()
  }

  const doEndLoop = async () => {
    if (!task) return
    setBusy(true)
    setFormError('')
    try {
      await api.endLoop(task.id)
      toast('循环已结束')
      await onChanged()
      setConfirmAction(null)
      onClose()
    } catch (err) {
      setConfirmAction(null)
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('操作失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    if (!task) return
    setBusy(true)
    setFormError('')
    try {
      await api.deleteTask(task.id)
      toast('事项已删除')
      await onChanged()
      setConfirmAction(null)
      onClose()
    } catch (err) {
      setConfirmAction(null)
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('删除失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  if (confirmAction === 'rule') {
    return (
      <ConfirmDialog
        title="修改循环规则？"
        message="修改循环规则或首次日期后，当前未完成的一期将按新规则重新开始计算，已完成的历史记录会保留。"
        confirmLabel="确认修改"
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null)
          void persist()
        }}
      />
    )
  }

  if (confirmAction === 'endLoop') {
    return (
      <ConfirmDialog
        title="结束这个循环？"
        message="结束后不再生成新的周期，已完成的历史记录会保留。"
        confirmLabel="结束循环"
        danger
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void doEndLoop()}
      />
    )
  }

  if (confirmAction === 'delete') {
    return (
      <ConfirmDialog
        title="删除这个事项？"
        message={
          task?.isRecurring
            ? '删除后，该循环事项及其全部历史记录将一并删除，且无法恢复。'
            : '删除后无法恢复，确定要删除吗？'
        }
        confirmLabel="删除"
        danger
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void doDelete()}
      />
    )
  }

  return (
    <Drawer
      title={
        <span className="overlay-title-row">
          <span className="level-badge level-task">事项</span>
          {mode === 'create' ? '新建事项' : '编辑事项'}
        </span>
      }
      subtitle={
        mode === 'create'
          ? '事项服务于目标：关联到目标或阶段，临时杂事可建为独立事项'
          : task?.title
      }
      onClose={onClose}
      size="lg"
      footer={
        <div className="drawer-foot">
          {mode === 'edit' && task ? (
            <div className="drawer-foot-left">
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-danger-text"
                onClick={() => setConfirmAction('delete')}
                disabled={busy}
              >
                删除
              </button>
              {task.isRecurring && (task.status === 'pending' || task.status === 'doing') ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setConfirmAction('endLoop')}
                  disabled={busy}
                >
                  结束循环
                </button>
              ) : null}
            </div>
          ) : (
            <span />
          )}
          <div className="drawer-foot-right">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
              取消
            </button>
            <button type="submit" form="task-form" className="btn btn-primary" disabled={busy}>
              {busy ? '保存中…' : mode === 'create' ? '创建事项' : '保存修改'}
            </button>
          </div>
        </div>
      }
    >
      <form id="task-form" className="form" onSubmit={submit} noValidate>
        {formError ? <div className="form-error">{formError}</div> : null}
        {mode === 'edit' && task ? (
          task.status === 'ended' ? (
            <div className="form-note">这个循环已结束，仅可修改名称、描述、负责人与关联对象。</div>
          ) : task.status === 'done' ? (
            <div className="form-note">这个事项已完成。</div>
          ) : task.status === 'doing' ? (
            <div className="form-note">这个事项正在跟进中，再点一次勾选框即可完成。</div>
          ) : null
        ) : null}

        <label className="field">
          <span className="field-label">
            标题 <em>*</em>
          </span>
          <input
            className={`input ${errors.title ? 'has-error' : ''}`}
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：学习从句"
            autoFocus
          />
          {errors.title ? <span className="field-error">{errors.title}</span> : null}
        </label>

        <label className="field">
          <span className="field-label">描述</span>
          <textarea
            className={`input textarea ${errors.description ? 'has-error' : ''}`}
            value={description}
            rows={2}
            maxLength={320}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="补充说明（可选）"
          />
          <span className="field-count">{description.length} / 300</span>
          {errors.description ? <span className="field-error">{errors.description}</span> : null}
        </label>

        <div className="field">
          <span className="field-label">优先级</span>
          <div className="priority-row">
            <label className="check-line">
              <input
                type="checkbox"
                checked={important}
                onChange={(e) => setImportant(e.target.checked)}
              />
              <span>重要</span>
            </label>
            <label className="check-line">
              <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
              <span>紧急</span>
            </label>
            <span className={`quadrant-chip quadrant-${quadrantKey}`}>
              {quadrantMeta.label} · {quadrantMeta.hint}
            </span>
          </div>
          <span className="field-hint">重要＝值得长期投入；紧急＝需要尽快处理。两项组合决定四象限。</span>
        </div>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">关联目标（可选）</span>
            <select
              className={`input select ${errors.association ? 'has-error' : ''}`}
              value={goalId}
              onChange={(e) => onGoalChange(e.target.value)}
            >
              <option value="">不关联（独立事项）</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id} disabled={g.status === 'completed' && g.id !== initialGoalId}>
                  {g.title}
                  {g.status === 'completed' ? '（已完成）' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">关联阶段（可选）</span>
            <select
              className="input select"
              value={stageId}
              disabled={!goalId}
              onChange={(e) => setStageId(e.target.value)}
            >
              <option value="">{goalId ? '直接关联目标（不选阶段）' : '未关联目标时无需选择阶段'}</option>
              {stages.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                  disabled={s.status === 'completed' && s.id !== initialStageId}
                >
                  {s.title}
                  {s.status === 'completed' ? '（已完成）' : ''}
                </option>
              ))}
            </select>
            {errors.association ? <span className="field-error">{errors.association}</span> : null}
          </label>
        </div>
        {!goalId ? (
          <p className="field-hint">
            独立事项适合马上能做完的临时杂事，不归属任何目标或阶段。与目标相关的事项，建议关联到目标或阶段，完成它才能推动目标前进。
          </p>
        ) : null}
        {selectedGoal?.status === 'completed' ? (
          <p className="field-hint field-hint-warn">
            「{selectedGoal.title}」已完成，恢复进行中前不能在其下新增或移入事项（仅修改标题、描述等不受影响）。
          </p>
        ) : null}

        <label className="field">
          <span className="field-label">
            负责人 <em>*</em>
          </span>
          <select
            className="input select"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nickname}
                {user && m.id === user.id ? '（我）' : ''}
              </option>
            ))}
          </select>
          {errors.assignee ? <span className="field-error">{errors.assignee}</span> : null}
        </label>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">开始时间（可选）</span>
            <div className="date-time-row">
              <input
                type="date"
                className={`input ${errors.startDate ? 'has-error' : ''}`}
                value={startDate}
                disabled={schedulingDisabled}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="事项开始时间"
              />
              <input
                type="time"
                className="input"
                value={startTime}
                disabled={schedulingDisabled || !startDate}
                onChange={(e) => setStartTime(e.target.value)}
                aria-label="事项开始时分"
              />
            </div>
            {errors.startDate ? <span className="field-error">{errors.startDate}</span> : null}
          </label>
          <label className="field">
            <span className="field-label">
              {isRecurring ? '首次日期' : '结束时间'} <em>*</em>
            </span>
            {isRecurring ? (
              <input
                type="date"
                className={`input ${errors.dueDate ? 'has-error' : ''}`}
                value={dueDate}
                disabled={schedulingDisabled}
                onChange={(e) => onDueDateChange(e.target.value)}
                aria-label="事项首次日期"
              />
            ) : (
              <div className="date-time-row">
                <input
                  type="date"
                  className={`input ${errors.dueDate ? 'has-error' : ''}`}
                  value={dueDate}
                  disabled={schedulingDisabled}
                  onChange={(e) => onDueDateChange(e.target.value)}
                  aria-label="事项结束时间"
                />
                <input
                  type="time"
                  className="input"
                  value={dueTime}
                  disabled={schedulingDisabled}
                  onChange={(e) => setDueTime(e.target.value)}
                  aria-label="事项结束时分"
                />
              </div>
            )}
            {errors.dueDate ? <span className="field-error">{errors.dueDate}</span> : null}
          </label>
        </div>
        <p className="field-hint">
          {isRecurring
            ? '循环事项按日期排期；开始时间可选时分，日期不能晚于首次日期。'
            : '结束时间必填；开始与结束时间均可选时分，开始不能晚于结束。'}
        </p>

        <div className="recurrence-box">
          <label className="check-line check-line-strong">
            <input
              type="checkbox"
              checked={isRecurring}
              disabled={schedulingDisabled}
              onChange={(e) => toggleRecurring(e.target.checked)}
            />
            <span>设为循环事项</span>
          </label>
          {isRecurring ? (
            <div className="recurrence-body">
              <div className="segmented" role="group" aria-label="循环频率">
                {(
                  [
                    ['daily', '每天'],
                    ['weekly', '每周'],
                    ['monthly', '每月'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`segmented-btn ${freq === key ? 'is-active' : ''}`}
                    disabled={schedulingDisabled}
                    onClick={() => setFreq(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {freq === 'weekly' ? (
                <div className="weekday-row">
                  {WEEKDAY_OPTIONS.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      className={`weekday-chip ${weekdays.includes(w.value) ? 'is-active' : ''}`}
                      disabled={schedulingDisabled}
                      onClick={() => toggleWeekday(w.value)}
                      aria-pressed={weekdays.includes(w.value)}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              ) : null}
              {freq === 'monthly' ? (
                <label className="inline-field">
                  <span>每月</span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    className="input input-day"
                    value={monthDay}
                    disabled={schedulingDisabled}
                    onChange={(e) => setMonthDay(e.target.value)}
                  />
                  <span>日（当月没有该日时取当月最后一天）</span>
                </label>
              ) : null}
              <div className="end-date-row">
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={useEnd}
                    disabled={schedulingDisabled}
                    onChange={(e) => setUseEnd(e.target.checked)}
                  />
                  <span>设置循环结束日期（可选）</span>
                </label>
                {useEnd ? (
                  <input
                    type="date"
                    className="input"
                    value={endDate}
                    disabled={schedulingDisabled}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                ) : null}
              </div>
              {errors.recurrence ? <span className="field-error">{errors.recurrence}</span> : null}
              <p className="field-hint">
                {freq === 'daily'
                  ? '每天生成一期，完成后自动推进到下一期。'
                  : freq === 'weekly'
                    ? '在选中的星期生成每一期。'
                    : '每月在指定日期生成每一期。'}
                完成当天可撤销，逾期未完成的期不会补生成。
              </p>
            </div>
          ) : null}
        </div>
      </form>
    </Drawer>
  )
}
