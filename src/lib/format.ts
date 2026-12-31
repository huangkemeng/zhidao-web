import type { Goal, Recurrence, Stage, TaskItem } from './types'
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

// 布尔比较：勾选（true）的排在前面，字段缺失按未勾选处理。
function compareBoolFirst(a = false, b = false): number {
  if (a === b) return 0
  return a ? -1 : 1
}

/** 通用排序字段：目标只有结束时间，阶段有开始与结束时间，事项另有紧急与重要 */
export interface SortableItem {
  startDate?: string
  dueDate?: string
  urgent?: boolean
  important?: boolean
  createdAt?: string
}

/**
 * 目标 / 阶段 / 事项共用的显示排序：
 * 开始时间 → 结束时间 → 紧急 → 重要 → 创建时间。
 * 没有开始时间时用结束时间顶上；时间为空、时间为空的排最后。
 */
export function compareCommonOrder(a: SortableItem, b: SortableItem): number {
  const timeDiff = compareSortTime(
    sortTimeOf(a.startDate || '', a.dueDate || ''),
    sortTimeOf(b.startDate || '', b.dueDate || ''),
  )
  if (timeDiff !== 0) return timeDiff
  const dueDiff = compareSortTime(a.dueDate || '', b.dueDate || '')
  if (dueDiff !== 0) return dueDiff
  const urgentDiff = compareBoolFirst(a.urgent, b.urgent)
  if (urgentDiff !== 0) return urgentDiff
  const importantDiff = compareBoolFirst(a.important, b.important)
  if (importantDiff !== 0) return importantDiff
  return compareSortTime(a.createdAt || '', b.createdAt || '')
}

/** 目标排序：进行中在前、已完成在后，组内按通用排序 */
export function sortGoals(goals: Goal[]): Goal[] {
  const isOpen = (g: Goal) => g.status === 'active'
  return [
    ...goals.filter(isOpen).sort(compareCommonOrder),
    ...goals.filter((g) => !isOpen(g)).sort(compareCommonOrder),
  ]
}

/** 阶段排序：进行中在前、已完成在后，组内按通用排序 */
export function sortStages(stages: Stage[]): Stage[] {
  const isOpen = (s: Stage) => s.status === 'active'
  return [
    ...stages.filter(isOpen).sort(compareCommonOrder),
    ...stages.filter((s) => !isOpen(s)).sort(compareCommonOrder),
  ]
}

/** 事项排序：未完成（待跟进/跟进中）在前、已完成在后，组内按通用排序 */
export function sortTasks(tasks: TaskItem[]): TaskItem[] {
  const isOpen = (t: TaskItem) => t.status === 'pending' || t.status === 'doing'
  return [
    ...tasks.filter(isOpen).sort(compareCommonOrder),
    ...tasks.filter((t) => !isOpen(t)).sort(compareCommonOrder),
  ]
}

export interface CalendarStageGroup {
  id: string
  title: string
  startDate: string
  dueDate: string
  tasks: TaskItem[]
}

export interface CalendarGoalGroup {
  id: string
  title: string
  dueDate: string
  stages: CalendarStageGroup[]
  /** 事项只挂目标、未指定阶段（stageId 为空或阶段已不存在） */
  directTasks: TaskItem[]
}

export interface CalendarDayGroups {
  goals: CalendarGoalGroup[]
  /** 不属于任何目标、阶段的独立事项 */
  standalone: TaskItem[]
}

/** 阶段排序键：只有日期时，开始按当天 00:00、结束按当天 23:59 参与比较 */
function stageStartKey(startDate: string): string {
  if (!startDate) return ''
  return timePart(startDate) ? startDate : `${datePart(startDate)}T00:00`
}

function stageEndKey(dueDate: string): string {
  if (!dueDate) return ''
  return timePart(dueDate) ? dueDate : `${datePart(dueDate)}T23:59`
}

/**
 * 把某天的事项整理成「目标 → 阶段 → 事项」三层分组。
 * 目标、阶段与组内事项均按通用排序比较；不属于目标或阶段的独立事项单独成组。
 */
export function groupCalendarDay(goals: Goal[], items: TaskItem[]): CalendarDayGroups {
  if (items.length === 0) return { goals: [], standalone: [] }

  const goalMap = new Map(goals.map((g) => [g.id, g]))
  const goalGroups = new Map<string, CalendarGoalGroup>()
  const standalone: TaskItem[] = []

  for (const item of items) {
    if (!item.goalId) {
      standalone.push(item)
      continue
    }
    let group = goalGroups.get(item.goalId)
    if (!group) {
      group = {
        id: item.goalId,
        title: item.goalTitle || '未命名目标',
        dueDate: goalMap.get(item.goalId)?.dueDate || '',
        stages: [],
        directTasks: [],
      }
      goalGroups.set(item.goalId, group)
    }
    const stage = item.stageId
      ? goalMap.get(item.goalId)?.stages.find((s) => s.id === item.stageId)
      : undefined
    if (!stage) {
      group.directTasks.push(item)
      continue
    }
    let stageGroup = group.stages.find((sg) => sg.id === stage.id)
    if (!stageGroup) {
      stageGroup = {
        id: stage.id,
        title: stage.title,
        startDate: stage.startDate,
        dueDate: stage.dueDate,
        tasks: [],
      }
      group.stages.push(stageGroup)
    }
    stageGroup.tasks.push(item)
  }

  const sortedGoals = [...goalGroups.values()]
    .map((group) => ({
      ...group,
      stages: group.stages
        .map((sg) => ({ ...sg, tasks: sortTasks(sg.tasks) }))
        .sort(compareCommonOrder),
      directTasks: sortTasks(group.directTasks),
    }))
    .sort(compareCommonOrder)

  return { goals: sortedGoals, standalone: sortTasks(standalone) }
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
    const start = stageStartKey(stage.startDate)
    const end = stageEndKey(stage.dueDate)
    if (!start && !end) {
      undated.push(stage)
      continue
    }
    if ((!start || start <= nowKey) && (!end || end >= nowKey)) current.push(stage)
    else if ((start || end) > nowKey) future.push(stage)
    else past.push(stage)
  }

  const byStart = (a: Stage, b: Stage) =>
    compareSortTime(stageStartKey(a.startDate) || stageEndKey(a.dueDate), stageStartKey(b.startDate) || stageEndKey(b.dueDate))
  const byEnd = (a: Stage, b: Stage) =>
    compareSortTime(stageEndKey(a.dueDate) || stageStartKey(a.startDate), stageEndKey(b.dueDate) || stageStartKey(b.startDate))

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
