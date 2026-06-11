import { forwardRef, type InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { error = false, className = '', ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={`block w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 transition placeholder:text-slate-400 focus:ring-2 focus:ring-inset disabled:bg-slate-50 disabled:text-slate-500 ${
        error
          ? 'ring-rose-300 focus:ring-rose-500'
          : 'ring-slate-900/10 focus:ring-indigo-500'
      } ${className}`}
      {...rest}
    />
  )
})
