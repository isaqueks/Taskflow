import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { Field } from './ui/Field'
import { Input } from './ui/Input'
import { Textarea } from './ui/Textarea'
import { Select } from './ui/Select'
import { useToast } from '../contexts/ToastContext'
import { useCompanies, useCreateTask, useUpdateTask } from '../hooks/queries'
import { getApiErrorMessage } from '../lib/api'
import { addDaysYMD, todayYMD } from '../lib/dates'
import { PRIORITY_META, PRIORITY_ORDER } from '../lib/priority'
import type { Priority, Task } from '../types'

interface TaskFormModalProps {
  open: boolean
  onClose: () => void
  /** when present, edits instead of creating */
  task?: Task | null
  /** quick-add defaults (grid cell "+", etc.) */
  defaults?: { companyId?: string; date?: string | null }
}

interface FormValues {
  name: string
  description: string
  companyId: string
  priority: Priority
  /** '' = backlog */
  date: string
}

export function TaskFormModal({ open, onClose, task, defaults }: TaskFormModalProps) {
  const toast = useToast()
  const { data: companies } = useCompanies()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const isEditing = !!task

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: { name: '', description: '', companyId: '', priority: 'MEDIUM', date: '' },
  })

  const priority = watch('priority')
  const date = watch('date')

  useEffect(() => {
    if (!open) return
    if (task) {
      reset({
        name: task.name,
        description: task.description ?? '',
        companyId: task.companyId,
        priority: task.priority,
        date: task.date ?? '',
      })
    } else {
      reset({
        name: '',
        description: '',
        companyId: defaults?.companyId ?? '',
        priority: 'MEDIUM',
        date: defaults?.date ?? '',
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id])

  const onSubmit = handleSubmit(async (values) => {
    const dto = {
      name: values.name.trim(),
      description: values.description,
      companyId: values.companyId,
      priority: values.priority,
      date: values.date === '' ? null : values.date,
    }
    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, dto })
        toast.success('Tarefa atualizada')
      } else {
        await createTask.mutateAsync(dto)
        toast.success('Tarefa criada')
      }
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Não foi possível salvar a tarefa.'))
    }
  })

  const today = todayYMD()

  return (
    <Modal open={open} onClose={onClose} title={isEditing ? 'Editar tarefa' : 'Nova tarefa'}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nome" htmlFor="task-name" error={errors.name?.message}>
          <Input
            id="task-name"
            autoFocus
            placeholder="O que precisa ser feito?"
            error={!!errors.name}
            {...register('name', {
              required: 'Informe o nome da tarefa',
              validate: (v) => v.trim().length > 0 || 'Informe o nome da tarefa',
            })}
          />
        </Field>

        <Field label="Descrição" htmlFor="task-description" hint="Opcional">
          <Textarea
            id="task-description"
            rows={3}
            placeholder="Detalhes, contexto, links…"
            {...register('description')}
          />
        </Field>

        <Field label="Empresa" htmlFor="task-company" error={errors.companyId?.message}>
          <Select
            id="task-company"
            error={!!errors.companyId}
            {...register('companyId', { required: 'Selecione a empresa' })}
          >
            <option value="">Selecione…</option>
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
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ring-1 transition-all active:scale-[0.98] ${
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
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44 flex-none">
              <Input type="date" {...register('date')} />
            </div>
            <div className="flex gap-1.5">
              {[
                { label: 'Hoje', value: today },
                { label: 'Amanhã', value: addDaysYMD(today, 1) },
                { label: 'Backlog', value: '' },
              ].map((shortcut) => (
                <button
                  key={shortcut.label}
                  type="button"
                  onClick={() => setValue('date', shortcut.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition active:scale-95 ${
                    date === shortcut.value
                      ? 'bg-indigo-600 text-white ring-indigo-600'
                      : 'bg-white text-slate-600 ring-slate-900/10 hover:bg-slate-50'
                  }`}
                >
                  {shortcut.label}
                </button>
              ))}
            </div>
          </div>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEditing ? 'Salvar alterações' : 'Criar tarefa'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
