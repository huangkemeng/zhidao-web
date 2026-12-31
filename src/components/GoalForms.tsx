import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { datePart, joinDateTime, timePart, todayStr } from '../lib/date'
import { QUADRANTS } from '../lib/format'
import type { Goal, Stage } from '../lib/types'
import { useApp } from '../state/AppContext'
import { Drawer, Modal } from './ui'

interface QuadrantPickerProps {
  value: string
  onChange: (v: string) => void
}

export function QuadrantPicker({ value, onChange }: QuadrantPickerProps) {
  return (
    <div className="quadrant-picker" role="radiogroup" aria-label="四象限">
      {QUADRANTS.map((q) => (
        <button
          key={q.key}
          type="button"
          role="radio"
          aria-checked={value === q.key}
          className={`quadrant-option ${value === q.key ? 'is-active' : ''}`}
          onClick={() => onChange(q.key)}
        >
          <span className="quadrant-option-index">{q.index}</span>
          <span className="quadrant-option-text">
            <strong>{q.label}</strong>
            <small>{q.hint}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

function GoalDueDateField({
  enabled,
  onToggle,
  value,
  onChange,
}: {
  enabled: boolean
  onToggle: (v: boolean) => void
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="due-field">
      <label className="check-line">
        <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
        <span>设置达成时间（可选）</span>
      </label>
      {enabled ? (
        <input
          type="date"
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="达成时间"
        />
      ) : (
        <p className="field-hint">不设达成时间也可以，目标可以长期推进，之后再补上。</p>
      )}
    </div>
  )
}

interface GoalModalProps {
  mode: 'create' | 'edit'
  goal?: Goal
  defaultQuadrant?: string
  onClose: () => void
  onSaved: (goal: Goal) => void
}

export function GoalModal({ mode, goal, defaultQuadrant, onClose, onSaved }: GoalModalProps) {
  const { toast } = useApp()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [quadrant, setQuadrant] = useState(goal?.quadrant ?? defaultQuadrant ?? 'q2')
  const [useDue, setUseDue] = useState(Boolean(goal?.dueDate))
  const [dueDate, setDueDate] = useState(goal?.dueDate || todayStr())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 50) errs.title = '请输入 1-50 字的目标标题'
    if (description.length > 500) errs.description = '描述不能超过 500 字'
    if (useDue) {
      if (!dueDate) errs.dueDate = '请选择达成时间'
      else if (dueDate < todayStr()) errs.dueDate = '达成时间不能早于今天'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const body = {
        title: trimmed,
        description,
        quadrant,
        dueDate: useDue ? dueDate : '',
      }
      const res =
        mode === 'create' && !goal ? await api.createGoal(body) : await api.updateGoal(goal!.id, body)
      toast(mode === 'create' ? '目标已创建' : '已保存')
      onSaved(res.goal)
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={
        <span className="overlay-title-row">
          <span className="level-badge level-goal">目标</span>
          {mode === 'create' ? '新建目标' : '编辑目标'}
        </span>
      }
      subtitle="目标是你想长期达成的结果，不循环，只需设定一个达成时间即可"
      onClose={onClose}
      size="md"
    >
      <form className="form" onSubmit={submit} noValidate>
        {formError ? <div className="form-error">{formError}</div> : null}
        <label className="field">
          <span className="field-label">
            标题 <em>*</em>
          </span>
          <input
            className={`input ${errors.title ? 'has-error' : ''}`}
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：能熟练使用英语交流"
            autoFocus
          />
          {errors.title ? <span className="field-error">{errors.title}</span> : null}
          <span className="field-hint">
            写下想长期达成的结果，而不是某个具体动作；之后可以再拆成阶段和事项。
          </span>
        </label>
        <label className="field">
          <span className="field-label">描述</span>
          <textarea
            className={`input textarea ${errors.description ? 'has-error' : ''}`}
            value={description}
            rows={3}
            maxLength={520}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="为什么这件事重要？达成它意味着什么？"
          />
          <span className="field-count">{description.length} / 500</span>
          {errors.description ? <span className="field-error">{errors.description}</span> : null}
        </label>
        <div className="field">
          <span className="field-label">
            四象限（即优先级） <em>*</em>
          </span>
          <QuadrantPicker value={quadrant} onChange={setQuadrant} />
        </div>
        <div className="field">
          <span className="field-label">达成时间</span>
          <GoalDueDateField enabled={useDue} onToggle={setUseDue} value={dueDate} onChange={setDueDate} />
          {errors.dueDate ? <span className="field-error">{errors.dueDate}</span> : null}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : mode === 'create' ? '创建目标' : '保存修改'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

interface StageDrawerProps {
  mode: 'create' | 'edit'
  goal: Goal
  stage?: Stage
  onClose: () => void
  onSaved: (stage: Stage) => void
}

export function StageDrawer({ mode, goal, stage, onClose, onSaved }: StageDrawerProps) {
  const { toast } = useApp()
  const [title, setTitle] = useState(stage?.title ?? '')
  const [description, setDescription] = useState(stage?.description ?? '')
  const [quadrant, setQuadrant] = useState(stage?.quadrant ?? goal.quadrant)
  const [startDate, setStartDate] = useState(datePart(stage?.startDate || ''))
  const [startTime, setStartTime] = useState(timePart(stage?.startDate || ''))
  const [dueDate, setDueDate] = useState(datePart(stage?.dueDate || ''))
  const [dueTime, setDueTime] = useState(timePart(stage?.dueDate || ''))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 40) errs.title = '请输入 1-40 字的阶段标题'
    if (description.length > 300) errs.description = '描述不能超过 300 字'
    if (dueDate) {
      if (dueDate < todayStr() && (mode === 'create' || dueDate !== datePart(stage?.dueDate || '')))
        errs.dueDate = '结束时间不能早于今天'
      else if (goal.dueDate && dueDate > goal.dueDate)
        errs.dueDate = `阶段结束时间不能晚于目标达成时间（${goal.dueDate}）`
    }
    if (startDate) {
      if (
        dueDate &&
        (startDate > dueDate || (startDate === dueDate && startTime && dueTime && startTime > dueTime))
      )
        errs.startDate = '开始时间不能晚于结束时间'
      else if (goal.dueDate && startDate > goal.dueDate)
        errs.startDate = `阶段开始时间不能晚于目标达成时间（${goal.dueDate}）`
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const body = {
        title: trimmed,
        description,
        quadrant,
        startDate: joinDateTime(startDate, startTime),
        dueDate: joinDateTime(dueDate, dueTime),
      }
      const res =
        mode === 'create'
          ? await api.createStage(goal.id, body)
          : await api.updateStage(stage!.id, body)
      toast(mode === 'create' ? '阶段已创建' : '已保存')
      onSaved(res.stage)
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      title={
        <span className="overlay-title-row">
          <span className="level-badge level-stage">阶段</span>
          {mode === 'create' ? '新建阶段' : '编辑阶段'}
        </span>
      }
      subtitle={`属于：${goal.title}`}
      onClose={onClose}
      size="md"
    >
      <form className="form" onSubmit={submit} noValidate>
        {formError ? <div className="form-error">{formError}</div> : null}
        <label className="field">
          <span className="field-label">
            标题 <em>*</em>
          </span>
          <input
            className={`input ${errors.title ? 'has-error' : ''}`}
            value={title}
            maxLength={50}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：考四级"
            autoFocus
          />
          {errors.title ? <span className="field-error">{errors.title}</span> : null}
          <span className="field-hint">阶段是通往目标的关键一步，例如「考四级」「考六级」。</span>
        </label>
        <label className="field">
          <span className="field-label">描述</span>
          <textarea
            className={`input textarea ${errors.description ? 'has-error' : ''}`}
            value={description}
            rows={3}
            maxLength={320}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="这个阶段要达成什么？"
          />
          <span className="field-count">{description.length} / 300</span>
          {errors.description ? <span className="field-error">{errors.description}</span> : null}
        </label>
        <div className="field">
          <span className="field-label">
            四象限 <em>*</em>
          </span>
          <QuadrantPicker value={quadrant} onChange={setQuadrant} />
          <span className="field-hint">默认继承目标的四象限，可单独调整。</span>
        </div>
        <div className="field">
          <span className="field-label">阶段时间（可选）</span>
          <div className="field-grid">
            <label className="field">
              <span className="field-label field-label-sub">开始时间</span>
              <div className="date-time-row">
                <input
                  type="date"
                  className={`input ${errors.startDate ? 'has-error' : ''}`}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  aria-label="阶段开始时间"
                />
                <input
                  type="time"
                  className="input"
                  value={startTime}
                  disabled={!startDate}
                  onChange={(e) => setStartTime(e.target.value)}
                  aria-label="阶段开始时分"
                />
              </div>
              {errors.startDate ? <span className="field-error">{errors.startDate}</span> : null}
            </label>
            <label className="field">
              <span className="field-label field-label-sub">结束时间</span>
              <div className="date-time-row">
                <input
                  type="date"
                  className={`input ${errors.dueDate ? 'has-error' : ''}`}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  aria-label="阶段结束时间"
                />
                <input
                  type="time"
                  className="input"
                  value={dueTime}
                  disabled={!dueDate}
                  onChange={(e) => setDueTime(e.target.value)}
                  aria-label="阶段结束时分"
                />
              </div>
              {errors.dueDate ? <span className="field-error">{errors.dueDate}</span> : null}
            </label>
          </div>
          <span className="field-hint">
            {goal.dueDate
              ? `可以只填一个或留空；开始与结束时间均可选时分；日期不能晚于目标达成时间：${goal.dueDate}`
              : '可以只填一个或留空；开始与结束时间均可选时分，结束日期不能早于今天。'}
          </span>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : mode === 'create' ? '创建阶段' : '保存修改'}
          </button>
        </div>
      </form>
    </Drawer>
  )
}
