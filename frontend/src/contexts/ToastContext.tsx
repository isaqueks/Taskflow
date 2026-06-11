import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertIcon, CheckCircleIcon, InfoIcon, XIcon } from '../components/Icons'

type ToastType = 'success' | 'error' | 'info'

interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastItem {
  id: number
  type: ToastType
  message: string
  action?: ToastAction
}

interface ToastOptions {
  action?: ToastAction
  /** auto-dismiss delay in ms (default 4000) */
  duration?: number
}

interface ToastApi {
  success: (message: string, options?: ToastOptions) => void
  error: (message: string, options?: ToastOptions) => void
  info: (message: string, options?: ToastOptions) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const typeStyles: Record<ToastType, { icon: typeof CheckCircleIcon; accent: string }> = {
  success: { icon: CheckCircleIcon, accent: 'text-emerald-500' },
  error: { icon: AlertIcon, accent: 'text-rose-500' },
  info: { icon: InfoIcon, accent: 'text-indigo-500' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const idRef = useRef(0)
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
  }, [])

  const push = useCallback(
    (type: ToastType, message: string, options?: ToastOptions) => {
      const id = ++idRef.current
      setToasts((current) => [...current.slice(-4), { id, type, message, action: options?.action }])
      const timer = setTimeout(() => dismiss(id), options?.duration ?? 4000)
      timersRef.current.set(id, timer)
    },
    [dismiss],
  )

  const api = useMemo<ToastApi>(
    () => ({
      success: (message, options) => push('success', message, options),
      error: (message, options) => push('error', message, options),
      info: (message, options) => push('info', message, options),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Stack — top right */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => {
          const { icon: Icon, accent } = typeStyles[toast.type]
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-900/[0.08]"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${accent}`} />
              <p className="flex-1 text-sm font-medium text-slate-800">{toast.message}</p>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick()
                    dismiss(toast.id)
                  }}
                  className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Fechar notificação"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
