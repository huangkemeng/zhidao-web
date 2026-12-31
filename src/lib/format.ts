import type { Recurrence, Stage, TaskItem } from './types'
import { datePart, formatMD, formatMDTime, timePart } from './date'

export interface QuadrantMeta {
  key: string
  label: string
  hint: string
  index: string
}

export const QUADRANTS: QuadrantMeta[] = [
  { key: 'q1', label: '重要且紧急', hint: '马上做', index: '01' },
  { key: 'q2', label: '重要不紧急', hint: '安排时间', index: '02' },
  { key: 'q3', label: '紧急不重要', hint: '尽快处理', index: '03' },
  { key: 'q4', label: '不重要不紧急', hint: '有空再说', index: '04' },
]

export const QUADRANT_MAP: Record<string, QuadrantMeta> = Object.fromEntries(
  QUADRANTS.map((q) => [q.key, q]),
)

/** 由「重要」「紧急」两个勾选推导四象限，与后端 quadrantOf 保持一致 */
export function quadrantOf(important: boolean, urgent: boolean): string {
  if (important && urgent) return 'q1'
  if (important) return 'q2'
  if (urgent) return 'q3'
  return 'q4'
}

/** 取事项象限；后端已给出派生值时优先使用 */
export function quadrantOfTask(task: { quadrant?: string; important: boolean; urgent: boolean }): string {
  return task.quadrant || quadrantOf(task.important, task.urgent)
}

// 先紧急后重要：q1(重要且紧急) → q3(紧急不重要) → q2(重要不紧急) → q4(都不)
const QUADRANT_ORDER: Record<string, number> = { q1: 0, q3: 1, q2: 2, q4: 3 }

export function quadrantOrder(key: string): number {
  return QUADRANT_ORDER[key] ?? 4
}

/** 排序时间：开始时间优先，未设置时用结束时间 */
export function sortTimeOf(startDate: string, dueDate: string): string {
  return startDate || dueDate
}

/** 比较两个时间串：空的排最后，其余按字符串升序 */
export function compareSortTime(a: string, b: string): number {
  if (a === b) return 0
  if (!a) return 1
  if (!b) return -1
  return a < b ? -1 : 1
}

/** 同一分组内的事项排序：先时间，时间相同或都未设置时按象限 */
export function compareTaskOrder(a: TaskItem, b: TaskItem): number {
  const diff = compareSortTime(
    sortTimeOf(a.startDate, a.dueDate),
    sortTimeOf(b.startDate, b.dueDate),
  )
  if (diff !== 0) return diff
  return quadrantOrder(quadrantOfTask(a)) - quadrantOrder(quadrantOfTask(b))
}

/** 事项排序：未完成（待跟进/跟进中）在前、已完成在后，组内按 compareTaskOrder */
export function sortTasks(tasks: TaskItem[]): TaskItem[] {
  const isOpen = (t: TaskItem) => t.status === 'pending' || t.status === 'doing'
  return [
    ...tasks.filter(isOpen).sort(compareTaskOrder),
    ...tasks.filter((t) => !isOpen(t)).sort(compareTaskOrder),
  ]
}

export const WEEKDAY_OPTIONS = [
  { value: 1, label: '周一', short: '一' },
  { value: 2, label: '周二', short: '二' },
  { value: 3, label: '周三', short: '三' },
  { value: 4, label: '周四', short: '四' },
  { value: 5, label: '周五', short: '五' },
  { value: 6, label: '周六', short: '六' },
  { value: 7, label: '周日', short: '日' },
]

export function describeRecurrence(rec: Recurrence | null | undefined): string {
  if (!rec || !rec.freq) return ''
  let base = ''
  if (rec.freq === 'daily') base = '每天'
  else if (rec.freq === 'weekly') {
    const labels = WEEKDAY_OPTIONS.filter((w) => rec.weekdays?.includes(w.value)).map((w) => w.short)
    base = `每周${labels.join('、')}`
  } else if (rec.freq === 'monthly') base = `每月 ${rec.day} 日`
  else base = ''
  if (rec.endDate) base += ` · 至 ${formatMD(rec.endDate)}`
  return base
}

export function stageCompactTime(startDate: string, dueDate: string): string {
  if (startDate && dueDate) return `${formatMDTime(startDate)}–${formatMDTime(dueDate)}`
  if (startDate) return `起 ${formatMDTime(startDate)}`
  if (dueDate) return `止 ${formatMDTime(dueDate)}`
  return '不设时间'
}

// 阶段比较键：只有日期时，开始按当天 00:00、结束按当天 23:59 参与比较。
function stageStartKey(stage: Stage): string {
  if (!stage.startDate) return ''
  return timePart(stage.startDate) ? stage.startDate : `${datePart(stage.startDate)}T00:00`
}

function stageEndKey(stage: Stage): string {
  if (!stage.dueDate) return ''
  return timePart(stage.dueDate) ? stage.dueDate : `${datePart(stage.dueDate)}T23:59`
}

/**
 * 看板默认展开哪个阶段：只在进行中阶段里挑。
 * 优先覆盖当前时间的（取最早结束的）；否则取最近的未来阶段；都在过去时取最近结束的。
 * nowKey 形如 YYYY-MM-DDTHH:MM。
 */
export function defaultOpenStageId(stages: Stage[], nowKey: string): string {
  const active = stages.filter((s) => s.status === 'active')
  if (active.length === 0) return ''

  const current: Stage[] = []
  const future: Stage[] = []
  const past: Stage[] = []
  const undated: Stage[] = []
  for (const stage of active) {
    const start = stageStartKey(stage)
    const end = stageEndKey(stage)
    if (!start && !end) {
      undated.push(stage)
      continue
    }
    if ((!start || start <= nowKey) && (!end || end >= nowKey)) current.push(stage)
    else if ((start || end) > nowKey) future.push(stage)
    else past.push(stage)
  }

  const byStart = (a: Stage, b: Stage) =>
    compareSortTime(stageStartKey(a) || stageEndKey(a), stageStartKey(b) || stageEndKey(b))
  const byEnd = (a: Stage, b: Stage) =>
    compareSortTime(stageEndKey(a) || stageStartKey(a), stageEndKey(b) || stageStartKey(b))

  if (current.length > 0) return [...current].sort(byEnd)[0].id
  if (future.length > 0) return [...future].sort(byStart)[0].id
  if (past.length > 0) return [...past].sort(byEnd)[past.length - 1].id
  return undated[0]?.id ?? ''
}

export function avatarTone(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997
  return hash % 6
}

const GOAL_ACCENTS = ['#6C5CE7', '#D9772B', '#0E9F98', '#B0487A', '#3F6FB5', '#7A8B2F']

export function goalAccent(goalId: string): string {
  let hash = 0
  for (let i = 0; i < goalId.length; i++) hash = (hash * 33 + goalId.charCodeAt(i)) % 100003
  return GOAL_ACCENTS[hash % GOAL_ACCENTS.length]
}
