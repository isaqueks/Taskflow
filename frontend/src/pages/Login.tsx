import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useAuth } from '../contexts/AuthContext'
import { getApiErrorMessage } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { Input } from '../components/ui/Input'
import { LogoMark } from '../components/Logo'
import { AlertIcon, CalendarDaysIcon, CheckCircleIcon, MailIcon } from '../components/Icons'

interface FormValues {
  name: string
  email: string
  password: string
}

const highlights = [
  { icon: CalendarDaysIcon, text: 'Visão semanal por empresa' },
  { icon: MailIcon, text: 'Resumo diário no seu e-mail às 7:00' },
  { icon: CheckCircleIcon, text: 'Tudo em um só lugar' },
]

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [apiError, setApiError] = useState<string | null>(null)
  const { login, register: registerUser } = useAuth()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ defaultValues: { name: '', email: '', password: '' } })

  const isRegister = mode === 'register'

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null)
    try {
      if (isRegister) {
        await registerUser(values.name.trim(), values.email.trim(), values.password)
      } else {
        await login(values.email.trim(), values.password)
      }
      navigate('/', { replace: true })
    } catch (error) {
      setApiError(getApiErrorMessage(error, 'Não foi possível autenticar. Tente novamente.'))
    }
  })

  return (
    <div className="flex min-h-screen">
      {/* Left brand panel */}
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 lg:flex lg:flex-col lg:justify-center lg:px-16 xl:px-24">
        <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <LogoMark className="h-14 w-14" />
            <span className="text-3xl font-bold tracking-tight text-white">
              Task<span className="text-indigo-400">Flow</span>
            </span>
          </div>
          <h1 className="mt-10 max-w-md text-3xl font-semibold leading-snug tracking-tight text-white xl:text-4xl">
            Organize as demandas de todos os seus clientes em um só lugar
          </h1>
          <ul className="mt-10 space-y-4">
            {highlights.map((item) => (
              <li key={item.text} className="flex items-center gap-3 text-slate-300">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-indigo-300 ring-1 ring-white/10">
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex w-full items-center justify-center bg-[#f6f7fb] px-4 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-10 w-10" />
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                Task<span className="text-indigo-600">Flow</span>
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-900/[0.06]">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              {isRegister ? 'Crie sua conta' : 'Bem-vindo de volta'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isRegister
                ? 'Comece a organizar suas demandas em minutos.'
                : 'Entre para acessar suas tarefas.'}
            </p>

            {apiError && (
              <div className="mt-5 flex animate-slide-down items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-700 ring-1 ring-rose-200">
                <AlertIcon className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                <span>{apiError}</span>
              </div>
            )}

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              {isRegister && (
                <Field label="Nome" htmlFor="name" error={errors.name?.message}>
                  <Input
                    id="name"
                    placeholder="Seu nome"
                    autoComplete="name"
                    error={!!errors.name}
                    {...register('name', {
                      required: 'Informe seu nome',
                      minLength: { value: 2, message: 'O nome deve ter pelo menos 2 caracteres' },
                    })}
                  />
                </Field>
              )}
              <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
                <Input
                  id="email"
                  type="email"
                  placeholder="voce@exemplo.com"
                  autoComplete="email"
                  error={!!errors.email}
                  {...register('email', {
                    required: 'Informe seu e-mail',
                    pattern: { value: /^\S+@\S+\.\S+$/, message: 'E-mail inválido' },
                  })}
                />
              </Field>
              <Field label="Senha" htmlFor="password" error={errors.password?.message}>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  error={!!errors.password}
                  {...register('password', {
                    required: 'Informe sua senha',
                    minLength: { value: 6, message: 'A senha deve ter pelo menos 6 caracteres' },
                  })}
                />
              </Field>
              <Button type="submit" loading={isSubmitting} className="w-full py-2.5">
                {isRegister ? 'Criar conta' : 'Entrar'}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            {isRegister ? 'Já tem conta?' : 'Não tem conta?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(isRegister ? 'login' : 'register')
                setApiError(null)
              }}
              className="font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              {isRegister ? 'Entrar' : 'Cadastre-se'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
