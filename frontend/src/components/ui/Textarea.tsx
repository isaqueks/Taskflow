import { forwardRef, type TextareaHTMLAttributes } from 'react'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { error = false, className = '', ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={`block w-full resize-none rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 transition placeholder:text-slate-400 focus:ring-2 focus:ring-inset scrollbar-thin ${
        error
          ? 'ring-rose-300 focus:ring-rose-500'
          : 'ring-slate-900/10 focus:ring-indigo-500'
      } ${className}`}
      {...rest}
    />
  )
})
