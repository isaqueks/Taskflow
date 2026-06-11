import { useEffect, useState } from 'react'
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import { useForm } from 'react-hook-form'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Field } from '../components/ui/Field'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Skeleton } from '../components/ui/Skeleton'
import {
  BuildingIcon,
  CheckIcon,
  DotsIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import {
  useCompanies,
  useCreateCompany,
  useDeleteCompany,
  useUpdateCompany,
} from '../hooks/queries'
import { getApiErrorMessage } from '../lib/api'
import { initials } from '../lib/priority'
import type { Company } from '../types'

const COLOR_SWATCHES = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#64748b',
  '#1e293b',
]

/** Auto-format CNPJ as 00.000.000/0000-00 while typing (no lib). */
function maskCnpj(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14)
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

// ---------- Form modal ----------

interface CompanyFormValues {
  name: string
  cnpj: string
}

function CompanyFormModal({
  open,
  onClose,
  company,
}: {
  open: boolean
  onClose: () => void
  company?: Company | null
}) {
  const toast = useToast()
  const createCompany = useCreateCompany()
  const updateCompany = useUpdateCompany()
  const [color, setColor] = useState(COLOR_SWATCHES[0])

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CompanyFormValues>({ defaultValues: { name: '', cnpj: '' } })

  useEffect(() => {
    if (!open) return
    if (company) {
      reset({ name: company.name, cnpj: company.cnpj ?? '' })
      setColor(company.color)
    } else {
      reset({ name: '', cnpj: '' })
      setColor(COLOR_SWATCHES[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, company?.id])

  const onSubmit = handleSubmit(async (values) => {
    const dto = { name: values.name.trim(), cnpj: values.cnpj || undefined, color }
    try {
      if (company) {
        await updateCompany.mutateAsync({ id: company.id, dto })
        toast.success('Empresa atualizada')
      } else {
        await createCompany.mutateAsync(dto)
        toast.success('Empresa criada')
      }
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Não foi possível salvar a empresa.'))
    }
  })

  return (
    <Modal open={open} onClose={onClose} title={company ? 'Editar empresa' : 'Nova empresa'}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nome" htmlFor="company-name" error={errors.name?.message}>
          <Input
            id="company-name"
            autoFocus
            placeholder="Nome da empresa ou cliente"
            error={!!errors.name}
            {...register('name', { required: 'Informe o nome da empresa' })}
          />
        </Field>

        <Field label="CNPJ" htmlFor="company-cnpj" hint="Opcional">
          <Input
            id="company-cnpj"
            placeholder="00.000.000/0000-00"
            inputMode="numeric"
            {...register('cnpj', {
              onChange: (e) => setValue('cnpj', maskCnpj(e.target.value)),
            })}
          />
        </Field>

        <Field label="Cor">
          <div className="flex flex-wrap gap-2.5">
            {COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Cor ${swatch}`}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-all active:scale-90 ${
                  color === swatch
                    ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110'
                    : 'hover:scale-110'
                }`}
                style={{ backgroundColor: swatch }}
              >
                {color === swatch && (
                  <CheckIcon className="h-4 w-4 animate-check-pop text-white" strokeWidth={3} />
                )}
              </button>
            ))}
          </div>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {company ? 'Salvar alterações' : 'Criar empresa'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Card ----------

function CompanyCard({ company, onEdit }: { company: Company; onEdit: (company: Company) => void }) {
  const toast = useToast()
  const confirm = useConfirm()
  const deleteCompany = useDeleteCompany()

  const stats = company.taskStats ?? { total: 0, pending: 0, completed: 0 }
  const percent = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir ${company.name}?`,
      description:
        stats.total > 0
          ? `Isso excluirá também ${stats.total} tarefa${stats.total > 1 ? 's' : ''} desta empresa. Essa ação não pode ser desfeita.`
          : 'Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    deleteCompany.mutate(company.id, {
      onSuccess: (result) =>
        toast.success(
          result.deletedTasks > 0
            ? `Empresa excluída junto com ${result.deletedTasks} tarefa${result.deletedTasks > 1 ? 's' : ''}`
            : 'Empresa excluída',
        ),
      onError: (error) => toast.error(getApiErrorMessage(error, 'Não foi possível excluir.')),
    })
  }

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-900/[0.06] transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-sm"
            style={{ backgroundColor: company.color }}
          >
            {initials(company.name)}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold tracking-tight text-slate-900">
              {company.name}
            </h3>
            <p className="text-xs text-slate-400">{company.cnpj || '—'}</p>
          </div>
        </div>
        <Menu as="div" className="relative">
          <MenuButton
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Opções da empresa"
          >
            <DotsIcon className="h-5 w-5" />
          </MenuButton>
          <MenuItems
            transition
            anchor="bottom end"
            className="z-50 mt-1 w-40 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-slate-900/[0.08] transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0 focus:outline-none"
          >
            <MenuItem>
              <button
                type="button"
                onClick={() => onEdit(company)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition data-[focus]:bg-slate-50"
              >
                <PencilIcon className="h-4 w-4 text-slate-400" />
                Editar
              </button>
            </MenuItem>
            <MenuItem>
              <button
                type="button"
                onClick={handleDelete}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition data-[focus]:bg-rose-50"
              >
                <TrashIcon className="h-4 w-4" />
                Excluir
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-500">
            {stats.completed} de {stats.total} concluída{stats.total === 1 ? '' : 's'}
          </span>
          <span className="font-semibold text-slate-700">{percent}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2.5 text-xs text-slate-400">
          {stats.pending === 0
            ? 'Nenhuma pendência'
            : `${stats.pending} pendente${stats.pending > 1 ? 's' : ''}`}
        </p>
      </div>
    </div>
  )
}

// ---------- Page ----------

export function CompaniesPage() {
  const { data: companies, isLoading } = useCompanies()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Company | null>(null)

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (company: Company) => {
    setEditing(company)
    setModalOpen(true)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Empresas</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {companies
              ? `${companies.length} empresa${companies.length === 1 ? '' : 's'} cadastrada${companies.length === 1 ? '' : 's'}`
              : 'Carregando…'}
          </p>
        </div>
        <Button onClick={openCreate}>
          <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
          Nova empresa
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : (companies ?? []).length === 0 ? (
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
          <EmptyState
            icon={BuildingIcon}
            title="Nenhuma empresa ainda"
            description="Cadastre as empresas para as quais você trabalha e organize as tarefas de cada uma."
            action={
              <Button onClick={openCreate}>
                <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
                Cadastrar primeira empresa
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(companies ?? []).map((company) => (
            <CompanyCard key={company.id} company={company} onEdit={openEdit} />
          ))}
          <button
            type="button"
            onClick={openCreate}
            className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-500 active:scale-[0.99]"
          >
            <PlusIcon className="h-7 w-7" />
            <span className="text-sm font-semibold">Nova empresa</span>
          </button>
        </div>
      )}

      <CompanyFormModal open={modalOpen} onClose={() => setModalOpen(false)} company={editing} />
    </div>
  )
}
