import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Modal } from '../components/ui/Modal'
import { Button } from '../components/ui/Button'
import { AlertIcon } from '../components/Icons'

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<((value: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((opts) => {
    setOptions(opts)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  const settle = useCallback((value: boolean) => {
    resolverRef.current?.(value)
    resolverRef.current = null
    setOptions(null)
  }, [])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={options !== null} onClose={() => settle(false)} size="max-w-md">
        {options && (
          <div className="flex items-start gap-4">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                options.danger !== false ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'
              }`}
            >
              <AlertIcon className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold tracking-tight text-slate-900">
                {options.title}
              </h3>
              {options.description && (
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  {options.description}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => settle(false)}>
                  {options.cancelLabel ?? 'Cancelar'}
                </Button>
                <Button
                  variant={options.danger !== false ? 'danger' : 'primary'}
                  onClick={() => settle(true)}
                  autoFocus
                >
                  {options.confirmLabel ?? 'Confirmar'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider')
  return ctx
}
