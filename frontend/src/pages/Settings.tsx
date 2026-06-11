import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Switch } from '../components/ui/Switch'
import { EyeIcon, MailIcon, SendIcon } from '../components/Icons'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useDigestPreview, useDigestSendNow, useUpdateMe } from '../hooks/queries'
import { getApiErrorMessage } from '../lib/api'
import type { DigestPreview } from '../types'

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-900/[0.06] transition hover:shadow-md">
      <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

// ---------- Profile ----------

function ProfileCard() {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const updateMe = useUpdateMe()
  const [name, setName] = useState(user?.name ?? '')

  const dirty = name.trim() !== (user?.name ?? '') && name.trim().length >= 2

  const handleSave = () => {
    updateMe.mutate(
      { name: name.trim() },
      {
        onSuccess: (data) => {
          updateUser(data)
          toast.success('Perfil atualizado')
        },
        onError: (error) =>
          toast.error(getApiErrorMessage(error, 'Não foi possível atualizar o perfil.')),
      },
    )
  }

  return (
    <SettingsCard title="Perfil" description="Como você aparece no TaskFlow.">
      <div className="space-y-4">
        <Field label="Nome" htmlFor="profile-name">
          <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="E-mail" htmlFor="profile-email" hint="O e-mail não pode ser alterado.">
          <Input id="profile-email" value={user?.email ?? ''} readOnly disabled />
        </Field>
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={!dirty} loading={updateMe.isPending}>
            Salvar
          </Button>
        </div>
      </div>
    </SettingsCard>
  )
}

// ---------- Digest ----------

function DigestCard() {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const updateMe = useUpdateMe()
  const digestPreview = useDigestPreview()
  const sendNow = useDigestSendNow()
  const [preview, setPreview] = useState<DigestPreview | null>(null)
  const [loadingType, setLoadingType] = useState<'agenda' | 'summary' | null>(null)

  const enabled = user?.digestEnabled ?? false

  const handleToggle = (next: boolean) => {
    if (!user) return
    const previous = user
    // Optimistic: flip immediately, rollback on error.
    updateUser({ ...user, digestEnabled: next })
    updateMe.mutate(
      { digestEnabled: next },
      {
        onSuccess: (data) => {
          updateUser(data)
          toast.success(next ? 'Resumo diário ativado' : 'Resumo diário desativado')
        },
        onError: (error) => {
          updateUser(previous)
          toast.error(getApiErrorMessage(error, 'Não foi possível atualizar a preferência.'))
        },
      },
    )
  }

  const handlePreview = (type: 'agenda' | 'summary') => {
    setLoadingType(type)
    digestPreview.mutate(type, {
      onSuccess: (data) => setPreview(data),
      onError: (error) =>
        toast.error(getApiErrorMessage(error, 'Não foi possível gerar a prévia.')),
      onSettled: () => setLoadingType(null),
    })
  }

  const handleSendNow = () => {
    sendNow.mutate(undefined, {
      onSuccess: (result) => {
        if (result.skipped === 'smtp_not_configured') {
          toast.info(
            result.message ||
              'O envio de e-mails não está configurado no servidor (SMTP ausente).',
          )
        } else {
          toast.success(result.message || 'E-mails de teste enviados')
        }
      },
      onError: (error) =>
        toast.error(getApiErrorMessage(error, 'Não foi possível enviar os e-mails.')),
    })
  }

  return (
    <SettingsCard title="Resumo diário por e-mail">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <MailIcon className="h-5 w-5" />
          </div>
          <p className="text-sm leading-relaxed text-slate-500">
            Todo dia às 7:00 você recebe a agenda do dia e o resumo do que concluiu ontem.
          </p>
        </div>
        <Switch checked={enabled} onChange={handleToggle} label="Ativar resumo diário" />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => handlePreview('agenda')}
          loading={loadingType === 'agenda'}
        >
          <EyeIcon className="h-4 w-4" />
          Visualizar agenda
        </Button>
        <Button
          variant="secondary"
          onClick={() => handlePreview('summary')}
          loading={loadingType === 'summary'}
        >
          <EyeIcon className="h-4 w-4" />
          Visualizar resumo
        </Button>
        <Button variant="secondary" onClick={handleSendNow} loading={sendNow.isPending}>
          <SendIcon className="h-4 w-4" />
          Enviar e-mails de teste
        </Button>
      </div>

      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.subject ?? 'Prévia'}
        size="max-w-3xl"
      >
        {preview && (
          <iframe
            title={preview.subject}
            srcDoc={preview.html}
            className="h-[60vh] w-full rounded-xl bg-white ring-1 ring-slate-900/[0.06]"
          />
        )}
      </Modal>
    </SettingsCard>
  )
}

// ---------- Password ----------

interface PasswordFormValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

function PasswordCard() {
  const toast = useToast()
  const updateMe = useUpdateMe()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormValues>({
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const newPassword = watch('newPassword')

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateMe.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      })
      toast.success('Senha alterada com sucesso')
      reset()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Não foi possível alterar a senha.'))
    }
  })

  return (
    <SettingsCard title="Alterar senha" description="Use uma senha com pelo menos 6 caracteres.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Senha atual" htmlFor="current-password" error={errors.currentPassword?.message}>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            error={!!errors.currentPassword}
            {...register('currentPassword', { required: 'Informe sua senha atual' })}
          />
        </Field>
        <Field label="Nova senha" htmlFor="new-password" error={errors.newPassword?.message}>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            error={!!errors.newPassword}
            {...register('newPassword', {
              required: 'Informe a nova senha',
              minLength: { value: 6, message: 'A senha deve ter pelo menos 6 caracteres' },
            })}
          />
        </Field>
        <Field
          label="Confirmar nova senha"
          htmlFor="confirm-password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            error={!!errors.confirmPassword}
            {...register('confirmPassword', {
              required: 'Confirme a nova senha',
              validate: (value) => value === newPassword || 'As senhas não coincidem',
            })}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={isSubmitting}>
            Alterar senha
          </Button>
        </div>
      </form>
    </SettingsCard>
  )
}

// ---------- Page ----------

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Ajustes</h1>
        <p className="mt-0.5 text-sm text-slate-500">Preferências da sua conta.</p>
      </div>
      <ProfileCard />
      <DigestCard />
      <PasswordCard />
    </div>
  )
}
