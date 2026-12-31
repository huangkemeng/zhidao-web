import type { Recurrence } from './types'
import { formatMD, formatMDTime } from './date'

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

export function quadrantLabel(key: string): string {
  return QUADRANT_MAP[key]?.label || '重要不紧急'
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

export function stageTimeText(startDate: string, dueDate: string): string {
  if (startDate && dueDate) return `开始 ${formatMDTime(startDate)} · 结束 ${formatMDTime(dueDate)}`
  if (startDate) return `开始 ${formatMDTime(startDate)}`
  if (dueDate) return `结束 ${formatMDTime(dueDate)}`
  return ''
}

export function stageCompactTime(startDate: string, dueDate: string): string {
  if (startDate && dueDate) return `${formatMDTime(startDate)}–${formatMDTime(dueDate)}`
  if (startDate) return `起 ${formatMDTime(startDate)}`
  if (dueDate) return `止 ${formatMDTime(dueDate)}`
  return '不设时间'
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
