export interface User {
  id: string
  nickname: string
  email: string
  createdAt: string
}

export interface Progress {
  done: number
  total: number
}

export interface Recurrence {
  freq: 'daily' | 'weekly' | 'monthly'
  weekdays: number[]
  day: number
  endDate: string
}

export interface Stage {
  id: string
  goalId: string
  title: string
  description: string
  startDate: string
  dueDate: string
  status: 'active' | 'completed'
  sortOrder: number
  createdAt: string
  completedAt: string
  progress: Progress
  taskCount: number
}

export interface TaskItem {
  id: string
  key: string
  goalId: string
  goalTitle: string
  stageId: string
  stageTitle: string
  title: string
  description: string
  assigneeId: string
  assigneeName: string
  startDate: string
  dueDate: string
  isRecurring: boolean
  recurrence: Recurrence
  important: boolean
  urgent: boolean
  quadrant: string
  status: 'pending' | 'doing' | 'done' | 'ended'
  sortOrder: number
  completed: boolean
  overdue: boolean
  completedAt: string
  completedBy: string
  completedByName: string
  occurDate: string
  createdAt: string
}

export interface Goal {
  id: string
  title: string
  description: string
  dueDate: string
  status: 'active' | 'completed'
  creatorId: string
  createdAt: string
  completedAt: string
  shared: boolean
  members: User[]
  stages: Stage[]
  progress: Progress
  taskCount: number
  tasks: TaskItem[]
}

export interface AuthResp {
  token: string
  user: User
}

export interface GoalListResp {
  goals: Goal[]
}

export interface GoalResp {
  goal: Goal
}

export interface StageResp {
  stage: Stage
}

export interface TaskResp {
  task: TaskItem
}

export interface OkResp {
  message: string
}

export interface TodayResp {
  date: string
  overdue: TaskItem[]
  today: TaskItem[]
  unplanned: TaskItem[]
  completed: TaskItem[]
}

export interface CalendarResp {
  items: TaskItem[]
}

export interface TeamResp {
  assigned: TaskItem[]
  sharedGoals: Goal[]
}

export interface ReviewGoal {
  id: string
  title: string
  dueDate: string
  status: 'active' | 'completed'
  progress: Progress
}

export interface ReviewWeekResp {
  start: string
  end: string
  completed: TaskItem[]
  overdue: TaskItem[]
  goals: ReviewGoal[]
}

export interface TaskPayload {
  goalId: string
  stageId: string
  title: string
  description: string
  assigneeId: string
  startDate: string
  dueDate: string
  isRecurring: boolean
  important: boolean
  urgent: boolean
  recurrence: Recurrence | null
}
