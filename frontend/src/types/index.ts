// ===== API contract types (mirror the backend exactly) =====

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'

export interface User {
  id: string
  name: string
  email: string
  digestEnabled: boolean
  createdAt?: string
}

export interface AuthResponse {
  access_token: string
  user: User
}

export interface TaskStats {
  total: number
  pending: number
  completed: number
}

export interface Company {
  id: string
  name: string
  cnpj: string | null
  color: string
  createdAt: string
  updatedAt: string
  taskStats?: TaskStats
}

export interface CompanyRef {
  id: string
  name: string
  color: string
  cnpj: string | null
}

export interface Observation {
  id: string
  content: string
  taskId: string
  createdAt: string
}

export interface Task {
  id: string
  name: string
  description: string
  priority: Priority
  /** Plain 'YYYY-MM-DD' string. null = backlog. NEVER feed this to new Date() directly. */
  date: string | null
  completed: boolean
  completedAt: string | null
  companyId: string
  company?: CompanyRef
  observations?: Observation[]
  createdAt: string
  updatedAt: string
}

export const DAY_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type DayKey = (typeof DAY_KEYS)[number]
export type CellKey = DayKey | 'backlog'

export interface WeeklyRow {
  company: CompanyRef
  tasks: Record<CellKey, Task[]>
}

export interface WeeklyView {
  startDate: string
  endDate: string
  /** 7 strings 'YYYY-MM-DD', Monday..Sunday */
  days: string[]
  data: WeeklyRow[]
}

export interface Stats {
  today: { total: number; completed: number }
  overdue: number
  backlog: number
  week: { total: number; completed: number }
}

export interface TaskFilters {
  companyId?: string
  priority?: Priority
  completed?: boolean
  date?: string
  from?: string
  to?: string
  backlog?: boolean
  overdue?: boolean
  search?: string
}

export interface DigestPreview {
  subject: string
  html: string
}

export interface DigestSendResult {
  sent: string[]
  skipped: string | null
  message: string
}

// ===== DTOs =====

export interface RegisterDto {
  name: string
  email: string
  password: string
}

export interface LoginDto {
  email: string
  password: string
}

export interface UpdateMeDto {
  name?: string
  digestEnabled?: boolean
  currentPassword?: string
  newPassword?: string
}

export interface CreateCompanyDto {
  name: string
  cnpj?: string
  color?: string
}

export type UpdateCompanyDto = Partial<CreateCompanyDto>

export interface CreateTaskDto {
  name: string
  description?: string
  priority?: Priority
  date?: string | null
  companyId: string
}

export interface UpdateTaskDto extends Partial<CreateTaskDto> {
  completed?: boolean
}

export interface DeleteCompanyResult {
  message: string
  deletedTasks: number
}
