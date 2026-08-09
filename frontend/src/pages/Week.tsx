import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Checkbox } from '../components/ui/Checkbox'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { TaskFormModal } from '../components/TaskFormModal'
import {
  AlertIcon,
  BuildingIcon,
  CalendarDaysIcon,
  ChatIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InboxIcon,
  PlusIcon,
} from '../components/Icons'
import { useToast } from '../contexts/ToastContext'
import { useMoveTask, useStats, useToggleTask, useWeekly } from '../hooks/queries'
import { getApiErrorMessage } from '../lib/api'
import {
  addDaysYMD,
  formatTinyYMD,
  formatWeekRange,
  formatYMD,
  mondayOfWeekYMD,
  todayYMD,
} from '../lib/dates'
import { initials, PRIORITY_META } from '../lib/priority'
import { DAY_KEYS, type CellKey, type Task, type WeeklyRow } from '../types'

// ---------- Stats strip ----------

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof CalendarDaysIcon
  label: string
  value: string
  tone: 'indigo' | 'rose' | 'violet' | 'emerald'
}) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    rose: 'bg-rose-50 text-rose-600',
    violet: 'bg-violet-50 text-violet-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.06] transition hover:shadow-md">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <p className="text-lg font-semibold tracking-tight text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function StatsStrip() {
  const { data: stats, isLoading } = useStats()

  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[72px] rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatCard
        icon={CalendarDaysIcon}
        label="Para hoje"
        value={`${stats.today.completed}/${stats.today.total}`}
        tone="indigo"
      />
      <StatCard icon={AlertIcon} label="Atrasadas" value={String(stats.overdue)} tone="rose" />
      <StatCard icon={InboxIcon} label="No backlog" value={String(stats.backlog)} tone="violet" />
      <StatCard
        icon={CheckCircleIcon}
        label="Semana"
        value={`${stats.week.completed}/${stats.week.total}`}
        tone="emerald"
      />
    </div>
  )
}

// ---------- Grid cells ----------

interface CellTarget {
  companyId: string
  companyName: string
  date: string | null
}

function WeekTaskCard({
  task,
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  task: Task
  isDragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const toggleTask = useToggleTask()
  const meta = PRIORITY_META[task.priority]
  const obsCount = task.observations?.length ?? 0

  const openDrawer = () => {
    const next = new URLSearchParams(searchParams)
    next.set('task', task.id)
    setSearchParams(next)
  }

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onClick={(e) => {
        e.stopPropagation()
        openDrawer()
      }}
      className={`group/card cursor-grab rounded-lg border-l-[3px] bg-white p-2 shadow-sm ring-1 ring-slate-900/[0.06] transition-shadow duration-150 hover:shadow-md active:cursor-grabbing ${meta.border} ${
        isDragging ? 'opacity-40' : ''
      } ${task.completed ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-2">
        <div className="pt-px">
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
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`line-clamp-2 text-xs font-medium leading-snug ${
              task.completed ? 'text-slate-400' : 'text-slate-700'
            }`}
          >
            <span className={`strike-anim ${task.completed ? 'struck' : ''}`}>{task.name}</span>
          </p>
          {obsCount > 0 && (
            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
              <ChatIcon className="h-3 w-3" />
              {obsCount}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function GridCell({
  target,
  tasks,
  isToday,
  isDragOver,
  hasDrag,
  onDragOver,
  onDragLeave,
  onDrop,
  onQuickAdd,
  draggingTaskId,
  onTaskDragStart,
  onTaskDragEnd,
}: {
  target: CellTarget
  tasks: Task[]
  isToday: boolean
  isDragOver: boolean
  hasDrag: boolean
  onDragOver: () => void
  onDragLeave: () => void
  onDrop: () => void
  onQuickAdd: () => void
  draggingTaskId: string | null
  onTaskDragStart: (task: Task) => void
  onTaskDragEnd: () => void
}) {
  const baseBg = isToday ? 'bg-indigo-50/30' : ''
  return (
    <div
      onDragOver={(e) => {
        if (!hasDrag) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        onDragOver()
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault()
        onDrop()
      }}
      onClick={() => {
        if (hasDrag) return
        onQuickAdd()
      }}
      className={`group/cell relative min-h-[132px] cursor-pointer border-l border-t border-slate-100 p-1.5 transition-colors ${baseBg} ${
        isDragOver ? 'bg-indigo-50 outline-dashed outline-2 -outline-offset-2 outline-indigo-400' : ''
      }`}
    >
      <div className="flex flex-col gap-1.5">
        {tasks.map((task) => (
          <WeekTaskCard
            key={task.id}
            task={task}
            isDragging={draggingTaskId === task.id}
            onDragStart={() => onTaskDragStart(task)}
            onDragEnd={onTaskDragEnd}
          />
        ))}
        {tasks.length > 0 && !hasDrag && (
          // Sem onClick próprio: o clique borbulha para a célula, que já dispara o quick add.
          <button
            type="button"
            aria-label={`Nova tarefa para ${target.companyName}`}
            className="hidden items-center justify-center rounded-lg border border-dashed border-transparent py-1 text-slate-300 opacity-0 transition-all hover:border-indigo-200 hover:bg-white hover:text-indigo-500 hover:shadow-sm group-hover/cell:opacity-100 lg:flex"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        )}
      </div>
      {tasks.length === 0 && !hasDrag && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-1.5 hidden items-center justify-center rounded-lg text-slate-300 opacity-0 transition-all group-hover/cell:bg-white group-hover/cell:text-indigo-500 group-hover/cell:opacity-100 group-hover/cell:shadow-sm group-hover/cell:ring-1 group-hover/cell:ring-indigo-200 lg:flex"
        >
          <PlusIcon className="h-5 w-5" />
        </div>
      )}
    </div>
  )
}

// ---------- Grid ----------

const GRID_COLS = 'grid grid-cols-[190px_repeat(7,minmax(180px,1fr))] min-w-[1450px]'

function WeekGridSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
      <div className="space-y-3 p-5">
        <Skeleton className="h-10 w-full" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    </div>
  )
}

function CompanyRow({
  row,
  days,
  today,
  dragTask,
  overCellKey,
  setOverCellKey,
  onDrop,
  onQuickAdd,
  onTaskDragStart,
  onTaskDragEnd,
}: {
  row: WeeklyRow
  days: string[]
  today: string
  dragTask: Task | null
  overCellKey: string | null
  setOverCellKey: (key: string | null) => void
  onDrop: (target: CellTarget) => void
  onQuickAdd: (target: CellTarget) => void
  onTaskDragStart: (task: Task) => void
  onTaskDragEnd: () => void
}) {
  const pending = ([...DAY_KEYS, 'backlog'] as CellKey[]).reduce(
    (sum, key) => sum + (row.tasks[key] ?? []).filter((t) => !t.completed).length,
    0,
  )

  const cellFor = (date: string, tasks: Task[]) => {
    const key = `${row.company.id}:${date}`
    const target: CellTarget = { companyId: row.company.id, companyName: row.company.name, date }
    return (
      <GridCell
        key={key}
        target={target}
        tasks={tasks}
        isToday={date === today}
        hasDrag={dragTask !== null}
        isDragOver={overCellKey === key}
        onDragOver={() => setOverCellKey(key)}
        onDragLeave={() => {
          if (overCellKey === key) setOverCellKey(null)
        }}
        onDrop={() => onDrop(target)}
        onQuickAdd={() => onQuickAdd(target)}
        draggingTaskId={dragTask?.id ?? null}
        onTaskDragStart={onTaskDragStart}
        onTaskDragEnd={onTaskDragEnd}
      />
    )
  }

  return (
    <div className={`${GRID_COLS} group/row grow`}>
      {/* Sticky company cell */}
      <div className="sticky left-0 z-10 flex items-center gap-2.5 border-t border-slate-100 bg-white p-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm"
          style={{ backgroundColor: row.company.color }}
        >
          {initials(row.company.name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{row.company.name}</p>
          <p className="text-xs text-slate-400">
            {pending === 0 ? 'Tudo em dia' : `${pending} pendente${pending > 1 ? 's' : ''}`}
          </p>
        </div>
      </div>
      {days.map((day, i) => cellFor(day, row.tasks[DAY_KEYS[i]] ?? []))}
    </div>
  )
}

// ---------- Page ----------

export function WeekPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [weekStart, setWeekStart] = useState(() => mondayOfWeekYMD())
  const { data: weekly, isLoading, isFetching, isPlaceholderData, isError, refetch } = useWeekly(weekStart)
  const moveTask = useMoveTask()

  const [dragTask, setDragTask] = useState<Task | null>(null)
  const [overCellKey, setOverCellKey] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [companyFilter, setCompanyFilter] = useState('')
  const [formDefaults, setFormDefaults] = useState<
    { companyId?: string; date?: string | null } | undefined
  >(undefined)
  const weekInputRef = useRef<HTMLInputElement>(null)

  const today = todayYMD()
  const isCurrentWeek = weekStart === mondayOfWeekYMD()
  const days = weekly?.days ?? Array.from({ length: 7 }, (_, i) => addDaysYMD(weekStart, i))
  const endDate = weekly?.endDate ?? addDaysYMD(weekStart, 6)

  const companies = weekly?.data.map((row) => row.company) ?? []
  const visibleRows = companyFilter
    ? (weekly?.data.filter((row) => row.company.id === companyFilter) ?? [])
    : (weekly?.data ?? [])

  const openWeekPicker = () => {
    const input = weekInputRef.current
    if (!input) return
    // showPicker() abre o calendário nativo de forma confiável (clicar no input
    // sobreposto nem sempre dispara o popup). Fallback para focus em navegadores antigos.
    if (typeof input.showPicker === 'function') {
      input.showPicker()
    } else {
      input.focus()
    }
  }

  const handleDrop = (target: CellTarget) => {
    setOverCellKey(null)
    const task = dragTask
    setDragTask(null)
    if (!task) return

    const sameDate = (task.date ?? null) === target.date
    const sameCompany = task.companyId === target.companyId
    if (sameDate && sameCompany) return

    const previous = { date: task.date ?? null, companyId: task.companyId }

    moveTask.mutate(
      {
        id: task.id,
        date: target.date,
        companyId: sameCompany ? undefined : target.companyId,
      },
      {
        onError: (error) =>
          toast.error(getApiErrorMessage(error, 'Não foi possível mover a tarefa.')),
      },
    )

    const message =
      target.date === null
        ? 'Movida para o backlog'
        : `Movida para ${target.companyName} · ${formatTinyYMD(target.date)}`

    toast.success(message, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          moveTask.mutate(
            { id: task.id, date: previous.date, companyId: previous.companyId },
            {
              onError: (error) =>
                toast.error(getApiErrorMessage(error, 'Não foi possível desfazer.')),
            },
          ),
      },
    })
  }

  const handleQuickAdd = (target: CellTarget) => {
    setFormDefaults({ companyId: target.companyId, date: target.date })
    setFormOpen(true)
  }

  const showProgress = isFetching && isPlaceholderData

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Minha Semana</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {formatWeekRange(weekStart, endDate)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-full bg-white shadow-sm ring-1 ring-slate-900/10">
            <button
              type="button"
              onClick={() => setWeekStart(addDaysYMD(weekStart, -7))}
              className="rounded-l-full p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
              aria-label="Semana anterior"
            >
              <ChevronLeftIcon className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(mondayOfWeekYMD())}
              className={`px-3 py-1.5 text-sm font-semibold transition hover:bg-slate-50 ${
                isCurrentWeek ? 'text-indigo-600' : 'text-slate-700'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(addDaysYMD(weekStart, 7))}
              className="rounded-r-full p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
              aria-label="Próxima semana"
            >
              <ChevronRightIcon className="h-4.5 w-4.5" />
            </button>
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={openWeekPicker}
              title="Ir para uma semana específica"
              className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-3 pr-3.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/10 transition hover:bg-slate-50"
            >
              <CalendarDaysIcon className="h-4.5 w-4.5 text-slate-500" />
              <span className="hidden sm:inline">Escolher semana</span>
            </button>
            <input
              ref={weekInputRef}
              type="date"
              value={weekStart}
              onChange={(e) => {
                if (e.target.value) setWeekStart(mondayOfWeekYMD(e.target.value))
              }}
              aria-label="Escolher semana específica"
              tabIndex={-1}
              className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
            />
          </div>
          {companies.length > 0 && (
            <div className="relative">
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                aria-label="Filtrar por empresa"
                className={`cursor-pointer appearance-none rounded-full bg-white py-1.5 pl-9 pr-8 text-sm font-semibold shadow-sm ring-1 ring-slate-900/10 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  companyFilter ? 'text-indigo-600' : 'text-slate-700'
                }`}
              >
                <option value="">Todas as empresas</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
              <BuildingIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          )}
          <Button
            onClick={() => {
              setFormDefaults(undefined)
              setFormOpen(true)
            }}
          >
            <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
            Nova tarefa
          </Button>
        </div>
      </div>

      <StatsStrip />

      {/* Weekly grid */}
      {isLoading ? (
        <WeekGridSkeleton />
      ) : isError ? (
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
          <EmptyState
            icon={AlertIcon}
            title="Não foi possível carregar a semana"
            description="Verifique sua conexão e tente novamente."
            action={<Button onClick={() => refetch()}>Tentar novamente</Button>}
          />
        </div>
      ) : weekly && weekly.data.length === 0 ? (
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
          <EmptyState
            icon={BuildingIcon}
            title="Nenhuma empresa ainda"
            description="Cadastre sua primeira empresa para começar a organizar as tarefas da semana."
            action={
              <Button onClick={() => navigate('/companies')}>
                <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
                Cadastrar primeira empresa
              </Button>
            }
          />
        </div>
      ) : (
        weekly && (
          <div className="relative flex min-h-[calc(100vh-26rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06] lg:min-h-[calc(100vh-17rem)]">
            {/* Thin progress bar while navigating between weeks */}
            {showProgress && (
              <div className="absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden bg-indigo-100">
                <div className="h-full animate-progress rounded-full bg-indigo-500" />
              </div>
            )}
            <div className="flex flex-1 flex-col overflow-x-auto scrollbar-thin">
              <div className="flex flex-1 flex-col pb-1">
                {/* Header row */}
                <div className={GRID_COLS}>
                  <div className="sticky left-0 z-20 bg-white p-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Empresas
                    </span>
                  </div>
                  {days.map((day) => {
                    const isToday = day === today
                    return (
                      <div
                        key={day}
                        className={`flex items-center justify-center gap-1.5 border-l border-slate-100 p-3 ${
                          isToday ? 'bg-indigo-50/30' : ''
                        }`}
                      >
                        <span
                          className={`text-xs font-medium capitalize ${
                            isToday ? 'text-indigo-600' : 'text-slate-400'
                          }`}
                        >
                          {formatYMD(day, 'EEE').replace('.', '')}
                        </span>
                        {isToday ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white shadow-sm shadow-indigo-500/30">
                            {formatYMD(day, 'd')}
                          </span>
                        ) : (
                          <span className="text-sm font-semibold text-slate-700">
                            {formatYMD(day, 'd')}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Company rows */}
                {visibleRows.map((row) => (
                  <CompanyRow
                    key={row.company.id}
                    row={row}
                    days={days}
                    today={today}
                    dragTask={dragTask}
                    overCellKey={overCellKey}
                    setOverCellKey={setOverCellKey}
                    onDrop={handleDrop}
                    onQuickAdd={handleQuickAdd}
                    onTaskDragStart={setDragTask}
                    onTaskDragEnd={() => {
                      setDragTask(null)
                      setOverCellKey(null)
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )
      )}

      <TaskFormModal open={formOpen} onClose={() => setFormOpen(false)} defaults={formDefaults} />
    </div>
  )
}
