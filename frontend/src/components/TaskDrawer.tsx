import { Fragment, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Dialog, DialogPanel, Transition, TransitionChild } from '@headlessui/react'
import { useForm } from 'react-hook-form'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { Checkbox } from './ui/Checkbox'
import { Field } from './ui/Field'
import { Input } from './ui/Input'
import { Select } from './ui/Select'
import { Skeleton } from './ui/Skeleton'
import { Textarea } from './ui/Textarea'
import { PencilIcon, SendIcon, TrashIcon, XIcon } from './Icons'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import {
  useCompanies,
  useCreateObservation,
  useDeleteObservation,
  useDeleteTask,
  useMoveTask,
  useObservations,
  useTask,
  useToggleTask,
  useUpdateObservation,
  useUpdateTask,
} from '../hooks/queries'
import { getApiErrorMessage } from '../lib/api'
import {
  absoluteFromISO,
  addDaysYMD,
  formatLongYMD,
  relativeFromISO,
  todayYMD,
} from '../lib/dates'
import { PRIORITY_META, PRIORITY_ORDER } from '../lib/priority'
import type { Observation, Priority, Task } from '../types'

// ---------- Edit form ----------

interface EditFormValues {
  name: string
  description: string
  companyId: string
  priority: Priority
  date: string
}

function DrawerEditForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const toast = useToast()
  const { data: companies } = useCompanies()
  const updateTask = useUpdateTask()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EditFormValues>({
    defaultValues: {
      name: task.name,
      description: task.description ?? '',
      companyId: task.companyId,
      priority: task.priority,
      date: task.date ?? '',
    },
  })

  const priority = watch('priority')

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateTask.mutateAsync({
        id: task.id,
        dto: {
          name: values.name.trim(),
          description: values.description,
          companyId: values.companyId,
          priority: values.priority,
          date: values.date === '' ? null : values.date,
        },
      })
      toast.success('Tarefa atualizada')
      onDone()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Não foi possível salvar a tarefa.'))
    }
  })

  return (
    <form onSubmit={onSubmit} className="space-y-4 p-6">
      <Field label="Nome" error={errors.name?.message}>
        <Input
          autoFocus
          error={!!errors.name}
          {...register('name', { required: 'Informe o nome da tarefa' })}
        />
      </Field>
      <Field label="Descrição">
        <Textarea rows={4} {...register('description')} />
      </Field>
      <Field label="Empresa" error={errors.companyId?.message}>
        <Select error={!!errors.companyId} {...register('companyId', { required: 'Selecione a empresa' })}>
          {(companies ?? []).map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Prioridade">
        <div className="grid grid-cols-3 gap-2">
          {PRIORITY_ORDER.map((p) => {
            const meta = PRIORITY_META[p]
            const active = priority === p
            return (
              <button
                key={p}
                type="button"
                onClick={() => setValue('priority', p)}
                className={`flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-medium ring-1 transition-all active:scale-[0.98] ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500'
                    : 'bg-white text-slate-600 ring-slate-900/10 hover:bg-slate-50'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </button>
            )
          })}
        </div>
      </Field>
      <Field label="Data" hint="Sem data = backlog">
        <Input type="date" {...register('date')} />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

// ---------- Observations ----------

function ObservationItem({ observation, taskId }: { observation: Observation; taskId: string }) {
  const toast = useToast()
  const confirm = useConfirm()
  const updateObservation = useUpdateObservation()
  const deleteObservation = useDeleteObservation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(observation.content)

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Excluir observação?',
      description: 'Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    deleteObservation.mutate(
      { taskId, id: observation.id },
      {
        onSuccess: () => toast.success('Observação excluída'),
        onError: (error) => toast.error(getApiErrorMessage(error, 'Não foi possível excluir.')),
      },
    )
  }

  const handleSave = () => {
    const content = draft.trim()
    if (!content) return
    updateObservation.mutate(
      { taskId, id: observation.id, content },
      {
        onSuccess: () => {
          toast.success('Observação atualizada')
          setEditing(false)
        },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Não foi possível salvar.')),
      },
    )
  }

  return (
    <div className="group relative rounded-r-xl border-l-2 border-indigo-400 bg-slate-50/80 py-2.5 pl-4 pr-3 transition hover:bg-slate-50">
      {editing ? (
        <div className="space-y-2">
          <Textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              className="px-3 py-1.5 text-xs"
              onClick={() => {
                setDraft(observation.content)
                setEditing(false)
              }}
            >
              Cancelar
            </Button>
            <Button
              className="px-3 py-1.5 text-xs"
              loading={updateObservation.isPending}
              onClick={handleSave}
            >
              Salvar
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
            {observation.content}
          </p>
          <p
            className="mt-1 text-[11px] text-slate-400"
            title={absoluteFromISO(observation.createdAt)}
          >
            {relativeFromISO(observation.createdAt)}
          </p>
          <div className="absolute right-2 top-2 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-indigo-600"
              aria-label="Editar observação"
            >
              <PencilIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-rose-600"
              aria-label="Excluir observação"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function ObservationsSection({ taskId }: { taskId: string }) {
  const toast = useToast()
  const { data: observations, isLoading } = useObservations(taskId)
  const createObservation = useCreateObservation()
  const [content, setContent] = useState('')

  const handleAdd = () => {
    const trimmed = content.trim()
    if (!trimmed) return
    createObservation.mutate(
      { taskId, content: trimmed },
      {
        onSuccess: () => {
          setContent('')
          toast.success('Observação adicionada')
        },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Não foi possível adicionar.')),
      },
    )
  }

  return (
    <div className="border-t border-slate-100 p-6">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Observações
      </h3>
      <div className="mt-3 space-y-2">
        <Textarea
          rows={2}
          placeholder="Adicionar observação… (Ctrl+Enter para enviar)"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              handleAdd()
            }
          }}
        />
        <div className="flex justify-end">
          <Button
            className="px-3 py-1.5 text-xs"
            loading={createObservation.isPending}
            disabled={content.trim() === ''}
            onClick={handleAdd}
          >
            <SendIcon className="h-3.5 w-3.5" />
            Adicionar
          </Button>
        </div>
      </div>
      <div className="mt-4 space-y-2.5">
        {isLoading ? (
          <>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </>
        ) : (observations ?? []).length === 0 ? (
          <p className="py-2 text-center text-sm text-slate-400">Nenhuma observação ainda.</p>
        ) : (
          (observations ?? []).map((obs) => (
            <ObservationItem key={obs.id} observation={obs} taskId={taskId} />
          ))
        )}
      </div>
    </div>
  )
}

// ---------- Drawer ----------

function DrawerSkeleton() {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-7 rounded-full" />
        <Skeleton className="h-6 w-2/3" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-32 rounded-full" />
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

export function TaskDrawer() {
  const [searchParams, setSearchParams] = useSearchParams()
  const taskId = searchParams.get('task')
  const open = taskId !== null

  const toast = useToast()
  const confirm = useConfirm()
  const { data: task, isLoading, isError, error } = useTask(taskId)
  const toggleTask = useToggleTask()
  const moveTask = useMoveTask()
  const deleteTask = useDeleteTask()
  const [editing, setEditing] = useState(false)

  const close = () => {
    setEditing(false)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('task')
        return next
      },
      { replace: true },
    )
  }

  // 404 / load error: notify and close.
  useEffect(() => {
    if (open && isError) {
      toast.error(getApiErrorMessage(error, 'Tarefa não encontrada.'))
      close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isError])

  useEffect(() => {
    if (!open) setEditing(false)
  }, [open])

  // Deep-link to edit mode: ?task=<id>&edit=1 (used by the Tasks list edit action).
  const wantsEdit = searchParams.get('edit') === '1'
  useEffect(() => {
    if (open && wantsEdit) {
      setEditing(true)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('edit')
          return next
        },
        { replace: true },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, wantsEdit])

  const handleDelete = async () => {
    if (!task) return
    const ok = await confirm({
      title: 'Excluir tarefa?',
      description: `A tarefa "${task.name}" e suas observações serão excluídas permanentemente.`,
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    deleteTask.mutate(task.id, {
      onSuccess: () => {
        toast.success('Tarefa excluída')
        close()
      },
      onError: (err) => toast.error(getApiErrorMessage(err, 'Não foi possível excluir.')),
    })
  }

  const quickDate = (date: string | null, label: string) => {
    if (!task) return
    moveTask.mutate(
      { id: task.id, date },
      {
        onSuccess: () => toast.success(label),
        onError: (err) => toast.error(getApiErrorMessage(err, 'Não foi possível mover.')),
      },
    )
  }

  const today = todayYMD()
  const priorityMeta = task ? PRIORITY_META[task.priority] : null

  return (
    <Transition show={open} as={Fragment}>
      <Dialog onClose={close} className="relative z-50">
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px]" aria-hidden="true" />
        </TransitionChild>

        <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
          <TransitionChild
            as={Fragment}
            enter="transform transition ease-out duration-250"
            enterFrom="translate-x-full"
            enterTo="translate-x-0"
            leave="transform transition ease-in duration-200"
            leaveFrom="translate-x-0"
            leaveTo="translate-x-full"
          >
            <DialogPanel className="flex h-full w-screen max-w-md flex-col bg-white shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Detalhes da tarefa
                </span>
                <div className="flex items-center gap-1">
                  {task && !editing && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                        aria-label="Editar tarefa"
                        title="Editar"
                      >
                        <PencilIcon className="h-4.5 w-4.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"
                        aria-label="Excluir tarefa"
                        title="Excluir"
                      >
                        <TrashIcon className="h-4.5 w-4.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Fechar"
                  >
                    <XIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto scrollbar-thin">
                {isLoading || !task ? (
                  <DrawerSkeleton />
                ) : editing ? (
                  <DrawerEditForm task={task} onDone={() => setEditing(false)} />
                ) : (
                  <>
                    <div className="p-6">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          size="lg"
                          checked={task.completed}
                          onChange={(completed) =>
                            toggleTask.mutate(
                              { id: task.id, completed },
                              {
                                onError: (err) =>
                                  toast.error(
                                    getApiErrorMessage(err, 'Não foi possível atualizar.'),
                                  ),
                              },
                            )
                          }
                        />
                        <h2
                          className={`text-xl font-semibold tracking-tight transition-colors ${
                            task.completed ? 'text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          <span className={`strike-anim ${task.completed ? 'struck' : ''}`}>
                            {task.name}
                          </span>
                        </h2>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {task.company && (
                          <Badge className="bg-white text-slate-700 ring-slate-200">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: task.company.color }}
                            />
                            {task.company.name}
                          </Badge>
                        )}
                        {priorityMeta && (
                          <Badge className={priorityMeta.badge}>
                            <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dot}`} />
                            {priorityMeta.label}
                          </Badge>
                        )}
                        {task.date ? (
                          <Badge className="bg-indigo-50 text-indigo-700 ring-indigo-200">
                            {formatLongYMD(task.date)}
                          </Badge>
                        ) : (
                          <Badge className="bg-violet-50 text-violet-700 ring-violet-200">
                            Backlog
                          </Badge>
                        )}
                      </div>

                      {/* Quick date actions */}
                      <div className="mt-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Mover para
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[
                            { label: 'Hoje', date: today as string | null, toast: 'Movida para hoje' },
                            {
                              label: 'Amanhã',
                              date: addDaysYMD(today, 1) as string | null,
                              toast: 'Movida para amanhã',
                            },
                            {
                              label: '+1 semana',
                              date: addDaysYMD(task.date ?? today, 7) as string | null,
                              toast: 'Movida em uma semana',
                            },
                            { label: 'Backlog', date: null, toast: 'Movida para o backlog' },
                          ].map((action) => (
                            <button
                              key={action.label}
                              type="button"
                              disabled={task.date === action.date}
                              onClick={() => quickDate(action.date, action.toast)}
                              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-900/10 transition hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-200 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Description */}
                      <div className="mt-6">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Descrição
                        </p>
                        {task.description ? (
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                            {task.description}
                          </p>
                        ) : (
                          <p className="mt-2 text-sm italic text-slate-400">Sem descrição</p>
                        )}
                      </div>
                    </div>

                    <ObservationsSection taskId={task.id} />
                  </>
                )}
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  )
}
