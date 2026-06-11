import type { Priority } from '../types'

export interface PriorityMeta {
  label: string
  /** solid dot color */
  dot: string
  /** left border color for cards */
  border: string
  /** soft badge classes */
  badge: string
}

export const PRIORITY_META: Record<Priority, PriorityMeta> = {
  HIGH: {
    label: 'Alta',
    dot: 'bg-rose-500',
    border: 'border-l-rose-500',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  MEDIUM: {
    label: 'Média',
    dot: 'bg-amber-500',
    border: 'border-l-amber-500',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  LOW: {
    label: 'Baixa',
    dot: 'bg-emerald-500',
    border: 'border-l-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
}

export const PRIORITY_ORDER: Priority[] = ['HIGH', 'MEDIUM', 'LOW']

/** Initials for avatars: "Acme Corp" -> "AC". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
