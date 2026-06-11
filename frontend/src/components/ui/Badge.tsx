import type { ReactNode } from 'react'

interface BadgeProps {
  children: ReactNode
  className?: string
}

/** Soft pill badge. Pass color classes like "bg-rose-50 text-rose-700 ring-rose-200". */
export function Badge({ children, className = 'bg-slate-50 text-slate-600 ring-slate-200' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  )
}
