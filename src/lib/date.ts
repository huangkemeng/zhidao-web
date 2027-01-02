const pad = (n: number) => String(n).padStart(2, '0')

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

/** 取出 YYYY-MM-DD 或 YYYY-MM-DDTHH:MM 中的日期部分 */
export function datePart(s: string): string {
  if (!s) return ''
  return s.length > 10 && (s[10] === 'T' || s[10] === ' ') ? s.slice(0, 10) : s
}

/** 取出日期时间中的 HH:MM，纯日期返回空字符串 */
export function timePart(s: string): string {
  if (!s) return ''
  if (s.length > 10 && (s[10] === 'T' || s[10] === ' ')) return s.slice(11, 16)
  return ''
}

/** 合并日期与可选时间，时间留空时仅保留日期 */
export function joinDateTime(date: string, time: string): string {
  if (!date) return ''
  return time ? `${date}T${time}` : date
}

export function parseDate(s: string): Date {
  const [y, m, d] = datePart(s).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

/** 从今天起算的下一个周一（今天为周一时返回下周一） */
export function nextMonday(): string {
  const d = new Date()
  const diff = ((8 - d.getDay()) % 7) || 7
  return toDateStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff))
}

/** 某日所在周的周一（周一为一周的开始） */
export function weekStartOf(s: string): string {
  const d = parseDate(s)
  const offset = (d.getDay() + 6) % 7
  return toDateStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset))
}

export function diffDays(a: string, b: string): number {
  const da = Date.UTC(...(datePart(a).split('-').map(Number) as [number, number, number]))
  const db = Date.UTC(...(datePart(b).split('-').map(Number) as [number, number, number]))
  return Math.round((da - db) / 86400000)
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAYS_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function weekdayName(s: string, short = false): string {
  const d = parseDate(s)
  return short ? WEEKDAYS_SHORT[d.getDay()] : WEEKDAYS[d.getDay()]
}

export function formatMD(s: string): string {
  if (!s) return ''
  const d = parseDate(s)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function formatYMD(s: string): string {
  if (!s) return ''
  const d = parseDate(s)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

/** 显示为「M月D日 HH:MM」，无时分则仅日期 */
export function formatMDTime(s: string): string {
  if (!s) return ''
  const tm = timePart(s)
  const md = formatMD(s)
  return tm ? `${md} ${tm}` : md
}

/** 显示为「YYYY年M月D日 HH:MM」，无时分则仅日期 */
export function formatYMDTime(s: string): string {
  if (!s) return ''
  const tm = timePart(s)
  const ymd = formatYMD(s)
  return tm ? `${ymd} ${tm}` : ymd
}

export function formatFull(s: string): string {
  if (!s) return ''
  return `${formatYMD(s)} ${weekdayName(s)}`
}

export function relativeDue(s: string): string {
  const today = todayStr()
  if (!s) return ''
  const diff = diffDays(s, today)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  if (diff === -1) return '昨天'
  if (diff < 0) return `逾期 ${-diff} 天`
  return formatMD(s)
}

export function startOfMonth(year: number, monthIndex: number): Date {
  return new Date(year, monthIndex, 1)
}

export function monthTitle(year: number, monthIndex: number): string {
  return `${year}年 ${monthIndex + 1}月`
}

export interface CalendarCell {
  date: string
  day: number
  inMonth: boolean
}

/** 以周一为一周的开始，生成 6 行 × 7 列（42 天）的月历 */
export function monthMatrix(year: number, monthIndex: number): CalendarCell[] {
  const first = new Date(year, monthIndex, 1)
  const offset = (first.getDay() + 6) % 7
  const start = new Date(year, monthIndex, 1 - offset)
  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    cells.push({
      date: toDateStr(d),
      day: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
    })
  }
  return cells
}

export function weekDates(cursor: string): string[] {
  const d = parseDate(cursor)
  const offset = (d.getDay() + 6) % 7
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset)
  const out: string[] = []
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    out.push(toDateStr(cur))
  }
  return out
}

export function monthRange(year: number, monthIndex: number): { start: string; end: string } {
  const cells = monthMatrix(year, monthIndex)
  return { start: cells[0].date, end: cells[cells.length - 1].date }
}

export function nowTime(): string {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 将后端返回的 RFC3339 时间显示为「HH:mm」 */
export function formatTimeHM(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 显示为「M月D日 HH:mm」 */
export function formatDateTimeShort(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 将 RFC3339 时间转换成本地日期 YYYY-MM-DD */
export function localDateOfISO(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return toDateStr(d)
}
