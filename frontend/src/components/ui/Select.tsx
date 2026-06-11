import { forwardRef, type SelectHTMLAttributes } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { error = false, className = '', children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      className={`block w-full cursor-pointer appearance-none rounded-xl border-0 bg-white bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2024%2024%22%20stroke-width%3D%222%22%20stroke%3D%22%2394a3b8%22%3E%3Cpath%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20d%3D%22m19.5%208.25-7.5%207.5-7.5-7.5%22/%3E%3C/svg%3E')] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat py-2.5 pl-3.5 pr-10 text-sm text-slate-900 shadow-sm ring-1 transition focus:ring-2 focus:ring-inset ${
        error
          ? 'ring-rose-300 focus:ring-rose-500'
          : 'ring-slate-900/10 focus:ring-indigo-500'
      } ${className}`}
      {...rest}
    >
      {children}
    </select>
  )
})
