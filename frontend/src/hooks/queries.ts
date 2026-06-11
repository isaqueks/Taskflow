import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { api } from '../lib/api'
import {
  DAY_KEYS,
  type CellKey,
  type Company,
  type CreateCompanyDto,
  type CreateTaskDto,
  type DeleteCompanyResult,
  type DigestPreview,
  type DigestSendResult,
  type Observation,
  type Stats,
  type Task,
  type TaskFilters,
  type UpdateCompanyDto,
  type UpdateMeDto,
  type UpdateTaskDto,
  type User,
  type WeeklyView,
} from '../types'

// ===================== Query keys =====================

export const keys = {
  companies: ['companies'] as const,
  tasks: (filters: TaskFilters) => ['tasks', filters] as const,
  weekly: (weekStartYMD: string) => ['weekly', weekStartYMD] as const,
  stats: ['stats'] as const,
  task: (id: string) => ['task', id] as const,
  observations: (taskId: string) => ['observations', taskId] as const,
  me: ['me'] as const,
}

function invalidateTaskRelated(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ['tasks'] })
  qc.invalidateQueries({ queryKey: ['weekly'] })
  qc.invalidateQueries({ queryKey: ['stats'] })
  qc.invalidateQueries({ queryKey: ['companies'] })
}

// ===================== Cache helpers (optimistic updates) =====================

type TaskPatch = Partial<Task>

function patchTaskInList(list: Task[], id: string, patch: TaskPatch): Task[] {
  return list.map((t) => (t.id === id ? { ...t, ...patch } : t))
}

/** Patches a task in place inside the weekly grid (no cell move). */
function patchTaskInWeekly(view: WeeklyView, id: string, patch: TaskPatch): WeeklyView {
  const cells: CellKey[] = [...DAY_KEYS, 'backlog']
  return {
    ...view,
    data: view.data.map((row) => {
      const tasks = { ...row.tasks }
      let changed = false
      for (const key of cells) {
        if (tasks[key]?.some((t) => t.id === id)) {
          tasks[key] = patchTaskInList(tasks[key], id, patch)
          changed = true
        }
      }
      return changed ? { ...row, tasks } : row
    }),
  }
}

/** Moves a task across cells/rows of the weekly grid (date and/or company change). */
function moveTaskInWeekly(
  view: WeeklyView,
  id: string,
  patch: { date?: string | null; companyId?: string },
): WeeklyView {
  const cells: CellKey[] = [...DAY_KEYS, 'backlog']

  let found: Task | undefined = undefined
  // Remove from current cell
  const data = view.data.map((row) => {
    const tasks = { ...row.tasks }
    let changed = false
    for (const key of cells) {
      const arr = tasks[key] ?? []
      const hit = arr.find((t) => t.id === id)
      if (hit) {
        found = hit
        tasks[key] = arr.filter((t) => t.id !== id)
        changed = true
      }
    }
    return changed ? { ...row, tasks } : row
  })

  // TS não enxerga atribuições feitas dentro do callback do map — cast necessário
  const foundTask = found as Task | undefined
  if (!foundTask) return view

  const nextDate = patch.date !== undefined ? patch.date : foundTask.date
  const nextCompanyId = patch.companyId ?? foundTask.companyId
  const targetRowIndex = data.findIndex((row) => row.company.id === nextCompanyId)
  if (targetRowIndex === -1) return { ...view, data }

  let targetCell: CellKey | null = null
  if (nextDate === null) {
    targetCell = 'backlog'
  } else {
    const dayIndex = view.days.indexOf(nextDate)
    if (dayIndex >= 0) targetCell = DAY_KEYS[dayIndex]
  }
  // Date moved outside this week — just remove from the grid.
  if (!targetCell) return { ...view, data }

  const targetRow = data[targetRowIndex]
  const moved: Task = {
    ...foundTask,
    date: nextDate,
    companyId: nextCompanyId,
    company: targetRow.company,
  }
  const nextData = [...data]
  nextData[targetRowIndex] = {
    ...targetRow,
    tasks: {
      ...targetRow.tasks,
      [targetCell]: [...(targetRow.tasks[targetCell] ?? []), moved],
    },
  }
  return { ...view, data: nextData }
}

type Snapshot = Array<[QueryKey, unknown]>

async function snapshotAndPatch(
  qc: QueryClient,
  id: string,
  patch: TaskPatch,
  mode: 'patch' | 'move',
): Promise<Snapshot> {
  await Promise.all([
    qc.cancelQueries({ queryKey: ['tasks'] }),
    qc.cancelQueries({ queryKey: ['weekly'] }),
    qc.cancelQueries({ queryKey: ['task', id] }),
  ])

  const snapshot: Snapshot = [
    ...qc.getQueriesData({ queryKey: ['tasks'] }),
    ...qc.getQueriesData({ queryKey: ['weekly'] }),
    ...qc.getQueriesData({ queryKey: ['task', id] }),
  ]

  qc.setQueriesData<Task[]>({ queryKey: ['tasks'] }, (old) =>
    old ? patchTaskInList(old, id, patch) : old,
  )
  qc.setQueriesData<WeeklyView>({ queryKey: ['weekly'] }, (old) => {
    if (!old) return old
    return mode === 'move'
      ? moveTaskInWeekly(old, id, { date: patch.date, companyId: patch.companyId })
      : patchTaskInWeekly(old, id, patch)
  })
  qc.setQueryData<Task>(['task', id], (old) => (old ? { ...old, ...patch } : old))

  return snapshot
}

function rollback(qc: QueryClient, snapshot?: Snapshot) {
  snapshot?.forEach(([key, data]) => qc.setQueryData(key, data))
}

// ===================== Queries =====================

export function useCompanies() {
  return useQuery({
    queryKey: keys.companies,
    queryFn: async () => (await api.get<Company[]>('/companies')).data,
  })
}

export function useTasks(filters: TaskFilters) {
  return useQuery({
    queryKey: keys.tasks(filters),
    queryFn: async () => (await api.get<Task[]>('/tasks', { params: filters })).data,
    placeholderData: keepPreviousData,
  })
}

export function useWeekly(weekStartYMD: string) {
  return useQuery({
    queryKey: keys.weekly(weekStartYMD),
    queryFn: async () =>
      (await api.get<WeeklyView>('/tasks/weekly', { params: { startDate: weekStartYMD } })).data,
    placeholderData: keepPreviousData,
  })
}

export function useStats() {
  return useQuery({
    queryKey: keys.stats,
    queryFn: async () => (await api.get<Stats>('/tasks/stats')).data,
  })
}

export function useTask(id: string | null) {
  return useQuery({
    queryKey: keys.task(id ?? ''),
    queryFn: async () => (await api.get<Task>(`/tasks/${id}`)).data,
    enabled: id !== null,
  })
}

export function useObservations(taskId: string | null) {
  return useQuery({
    queryKey: keys.observations(taskId ?? ''),
    queryFn: async () =>
      (await api.get<Observation[]>(`/tasks/${taskId}/observations`)).data,
    enabled: taskId !== null,
  })
}

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => (await api.get<User>('/auth/me')).data,
  })
}

// ===================== Task mutations =====================

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (dto: CreateTaskDto) => (await api.post<Task>('/tasks', dto)).data,
    onSettled: () => invalidateTaskRelated(qc),
  })
}

export function useUpdateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, dto }: { id: string; dto: UpdateTaskDto }) =>
      (await api.patch<Task>(`/tasks/${id}`, dto)).data,
    onSettled: (_data, _error, { id }) => {
      invalidateTaskRelated(qc)
      qc.invalidateQueries({ queryKey: ['task', id] })
    },
  })
}

/** Optimistic completion toggle — instant UI, rollback on error. */
export function useToggleTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) =>
      (await api.patch<Task>(`/tasks/${id}`, { completed })).data,
    onMutate: async ({ id, completed }) => {
      const snapshot = await snapshotAndPatch(
        qc,
        id,
        { completed, completedAt: completed ? new Date().toISOString() : null },
        'patch',
      )
      return { snapshot }
    },
    onError: (_error, _vars, context) => rollback(qc, context?.snapshot),
    onSettled: (_data, _error, { id }) => {
      invalidateTaskRelated(qc)
      qc.invalidateQueries({ queryKey: ['task', id] })
    },
  })
}

/** Optimistic date/company move — used by drag & drop and quick date pills. */
export function useMoveTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      date,
      companyId,
    }: {
      id: string
      date?: string | null
      companyId?: string
    }) => {
      const dto: UpdateTaskDto = {}
      if (date !== undefined) dto.date = date
      if (companyId !== undefined) dto.companyId = companyId
      return (await api.patch<Task>(`/tasks/${id}`, dto)).data
    },
    onMutate: async ({ id, date, companyId }) => {
      const patch: TaskPatch = {}
      if (date !== undefined) patch.date = date
      if (companyId !== undefined) patch.companyId = companyId
      const snapshot = await snapshotAndPatch(qc, id, patch, 'move')
      return { snapshot }
    },
    onError: (_error, _vars, context) => rollback(qc, context?.snapshot),
    onSettled: (_data, _error, { id }) => {
      invalidateTaskRelated(qc)
      qc.invalidateQueries({ queryKey: ['task', id] })
    },
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.delete<{ message: string }>(`/tasks/${id}`)).data,
    onSettled: () => invalidateTaskRelated(qc),
  })
}

// ===================== Company mutations =====================

export function useCreateCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (dto: CreateCompanyDto) =>
      (await api.post<Company>('/companies', dto)).data,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['weekly'] })
    },
  })
}

export function useUpdateCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, dto }: { id: string; dto: UpdateCompanyDto }) =>
      (await api.patch<Company>(`/companies/${id}`, dto)).data,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['weekly'] })
      qc.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}

export function useDeleteCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.delete<DeleteCompanyResult>(`/companies/${id}`)).data,
    onSettled: () => invalidateTaskRelated(qc),
  })
}

// ===================== Observation mutations =====================

export function useCreateObservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ taskId, content }: { taskId: string; content: string }) =>
      (await api.post<Observation>(`/tasks/${taskId}/observations`, { content })).data,
    onSettled: (_data, _error, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['observations', taskId] })
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['weekly'] })
    },
  })
}

export function useUpdateObservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      taskId,
      id,
      content,
    }: {
      taskId: string
      id: string
      content: string
    }) =>
      (await api.patch<Observation>(`/tasks/${taskId}/observations/${id}`, { content })).data,
    onSettled: (_data, _error, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['observations', taskId] })
      qc.invalidateQueries({ queryKey: ['task', taskId] })
    },
  })
}

export function useDeleteObservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ taskId, id }: { taskId: string; id: string }) =>
      (await api.delete<{ message: string }>(`/tasks/${taskId}/observations/${id}`)).data,
    onSettled: (_data, _error, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['observations', taskId] })
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['weekly'] })
    },
  })
}

// ===================== Profile / digest mutations =====================

export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (dto: UpdateMeDto) => (await api.patch<User>('/auth/me', dto)).data,
    onSettled: () => qc.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function useDigestPreview() {
  return useMutation({
    mutationFn: async (type: 'agenda' | 'summary') =>
      (await api.get<DigestPreview>('/digest/preview', { params: { type } })).data,
  })
}

export function useDigestSendNow() {
  return useMutation({
    mutationFn: async () => (await api.post<DigestSendResult>('/digest/send-now')).data,
  })
}
