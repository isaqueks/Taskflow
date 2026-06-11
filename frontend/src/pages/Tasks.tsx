import { useMemo, useState, type MouseEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Checkbox } from '../components/ui/Checkbox'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { Skeleton } from '../components/ui/Skeleton'
import { TaskFormModal } from '../components/TaskFormModal'
import {
  ChatIcon,
  CheckCircleIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '../components/Icons'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { useCompanies, useDeleteTask, useTasks, useToggleTask } from '../hooks/queries'
import { useDebounce } from '../hooks/useDebounce'
import { getApiErrorMessage } from '../lib/api'
import { addDaysYMD, formatLongYMD, formatShortYMD, todayYMD } from '../lib/dates'
import { PRIORITY_META, PRIORITY_ORDER } from '../lib/priority'
import type { Priority, Task, TaskFilters } from '../types'

type ChipKey = 'all' | 'today' | 'overdue' | 'backlog' | 'completed'

const chips: { key: ChipKey; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'today', label: 'Hoje' },
  { key: 'overdue', label: 'Atrasadas' },
  { key: 'backlog', label: 'Backlog' },
  { key: 'completed', label: 'Concluídas' },
]

interface Group {
  key: string
  label: string
  tone: 'danger' | 'default' | 'muted'
  tasks: Task[]
}

function groupTasks(tasks: Task[], today: string): Group[] {
  const tomorrow = addDaysYMD(today, 1)
  const overdue: Task[] = []
  const todayList: Task[] = []
  const tomorrowList: Task[] = []
  const backlog: Task[] = []
  const completed: Task[] = []
  const future = new Map<string, Task[]>()

  for (const task of tasks) {
    if (task.completed) {
      completed.push(task)
    } else if (task.date === null) {
      backlog.push(task)
    } else if (task.date < today) {
      overdue.push(task)
    } else if (task.date === today) {
      todayList.push(task)
    } else if (task.date === tomorrow) {
      tomorrowList.push(task)
    } else {
      const list = future.get(task.date) ?? []
      list.push(task)
      future.set(task.date, list)
    }
  }

  const groups: Group[] = []
  if (overdue.length) groups.push({ key: 'overdue', label: 'Atrasadas', tone: 'danger', tasks: overdue })
  if (todayList.length) groups.push({ key: 'today', label: 'Hoje', tone: 'default', tasks: todayList })
  if (tomorrowList.length)
    groups.push({ key: 'tomorrow', label: 'Amanhã', tone: 'default', tasks: tomorrowList })
  for (const date of [...future.keys()].sort()) {
    groups.push({ key: date, label: formatLongYMD(date), tone: 'default', tasks: future.get(date)! })
  }
  if (backlog.length) groups.push({ key: 'backlog', label: 'Backlog', tone: 'default', tasks: backlog })
  if (completed.length)
    groups.push({ key: 'completed', label: 'Concluídas', tone: 'muted', tasks: completed })
  return groups
}

function TaskRow({ task, onEdit }: { task: Task; onEdit: (task: Task) => void }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const confirm = useConfirm()
  const toggleTask = useToggleTask()
  const deleteTask = useDeleteTask()
  const meta = PRIORITY_META[task.priority]
  const obsCount = task.observations?.length ?? 0

  const openDrawer = () => {
    const next = new URLSearchParams(searchParams)
    next.set('task', task.id)
    setSearchParams(next)
  }

  const handleDelete = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const ok = await confirm({
      title: 'Excluir tarefa?',
      description: `A tarefa "${task.name}" e suas observações serão excluídas permanentemente.`,
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    deleteTask.mutate(task.id, {
      onSuccess: () => toast.success('Tarefa excluída'),
      onError: (error) => toast.error(getApiErrorMessage(error, 'Não foi possível excluir.')),
    })
  }

  return (
    <div
      onClick={openDrawer}
      className={`group flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-slate-50/80 ${
        task.completed ? 'opacity-55' : ''
      }`}
    >
      <Checkbox
        checked={task.completed}
        onChange={(completed) =>
          toggleTask.mutate(
            { id: task.id, completed },
            {
              onError: (error) =>
                toast.error(getApiErrorMessage(error, 'Não foi possível atualizar a tarefa.')),
            },
          )
        }
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p
            className={`truncate text-sm font-medium ${
              task.completed ? 'text-slate-400' : 'text-slate-800'
            }`}
          >
            <span className={`strike-anim ${task.completed ? 'struck' : ''}`}>{task.name}</span>
          </p>
          <Badge className={meta.badge}>
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </Badge>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          {task.company && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: task.company.color }}
              />
              {task.company.name}
            </span>
          )}
          {task.date && <span>{formatShortYMD(task.date)}</span>}
          {obsCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <ChatIcon className="h-3.5 w-3.5" />
              {obsCount}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onEdit(task)
          }}
          className="rounded-lg p-2 text-slate-400 transition hover:bg-white hover:text-indigo-600 hover:shadow-sm"
          aria-label="Editar tarefa"
          title="Editar"
        >
          <PencilIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="rounded-lg p-2 text-slate-400 transition hover:bg-white hover:text-rose-600 hover:shadow-sm"
          aria-label="Excluir tarefa"
          title="Excluir"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function TasksPage() {
  const [, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [chip, setChip] = useState<ChipKey>('all')
  const [companyId, setCompanyId] = useState('')
  const [priority, setPriority] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const debouncedSearch = useDebounce(search, 300)

  const today = todayYMD()

  const filters = useMemo<TaskFilters>(() => {
    const f: TaskFilters = {}
    if (debouncedSearch.trim()) f.search = debouncedSearch.trim()
    if (companyId) f.companyId = companyId
    if (priority) f.priority = priority as Priority
    switch (chip) {
      case 'today':
        f.date = today
        f.completed = false
        break
      case 'overdue':
        f.overdue = true
        f.completed = false
        break
      case 'backlog':
        f.backlog = true
        f.completed = false
        break
      case 'completed':
        f.completed = true
        break
      case 'all':
        break
    }
    return f
  }, [debouncedSearch, chip, companyId, priority, today])

  const { data: tasks, isLoading } = useTasks(filters)
  const { data: companies } = useCompanies()

  const groups = useMemo(() => groupTasks(tasks ?? [], today), [tasks, today])
  const hasSearch = debouncedSearch.trim().length > 0

  const openEdit = (task: Task) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('task', task.id)
      next.set('edit', '1')
      return next
    })
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tarefas</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {tasks ? `${tasks.length} tarefa${tasks.length === 1 ? '' : 's'}` : 'Carregando…'}
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
          Nova tarefa
        </Button>
      </div>

      {/* Toolbar */}
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.06]">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-56 flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Buscar por nome ou descrição…"
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              aria-label="Filtrar por empresa"
            >
              <option value="">Todas as empresas</option>
              {(companies ?? []).map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-44">
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Filtrar por prioridade"
            >
              <option value="">Toda prioridade</option>
              {PRIORITY_ORDER.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setChip(item.key)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition active:scale-95 ${
                chip === item.key
                  ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/25'
                  : 'bg-slate-50 text-slate-600 ring-1 ring-slate-900/[0.06] hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
          {hasSearch ? (
            <EmptyState
              icon={SearchIcon}
              title={`Nada encontrado para "${debouncedSearch.trim()}"`}
              description="Tente buscar por outro termo ou limpe os filtros."
              action={
                <Button variant="secondary" onClick={() => setSearch('')}>
                  Limpar busca
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={CheckCircleIcon}
              title={
                chip === 'completed'
                  ? 'Nenhuma tarefa concluída ainda'
                  : chip === 'overdue'
                    ? 'Nenhuma tarefa atrasada'
                    : chip === 'backlog'
                      ? 'Backlog vazio'
                      : chip === 'today'
                        ? 'Nada para hoje'
                        : 'Nenhuma tarefa ainda'
              }
              description={
                chip === 'overdue'
                  ? 'Tudo em dia por aqui. Continue assim!'
                  : 'Crie uma tarefa para começar a organizar suas demandas.'
              }
              action={
                chip !== 'overdue' && chip !== 'completed' ? (
                  <Button onClick={() => setFormOpen(true)}>
                    <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
                    Nova tarefa
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.key}>
              <h2
                className={`mb-2 px-1 text-xs font-semibold uppercase tracking-wider ${
                  group.tone === 'danger'
                    ? 'text-rose-600'
                    : group.tone === 'muted'
                      ? 'text-slate-400'
                      : 'text-slate-500'
                }`}
              >
                {group.label}
                <span className="ml-1.5 font-medium text-slate-400">{group.tasks.length}</span>
              </h2>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
                {group.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} onEdit={openEdit} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <TaskFormModal open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  )
}
