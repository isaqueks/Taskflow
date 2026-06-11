import { format, formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/**
 * CRITICAL RULE: task dates are plain 'YYYY-MM-DD' strings end to end.
 * NEVER call new Date('YYYY-MM-DD') — it parses as UTC midnight and shifts
 * a day backwards in negative-offset timezones (off-by-one bug from v1).
 */
export function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toYMD(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayYMD(): string {
  return toYMD(new Date())
}

export function addDaysYMD(ymd: string, days: number): string {
  const date = parseLocalDate(ymd)
  date.setDate(date.getDate() + days)
  return toYMD(date)
}

/** Monday of the week containing `ymd` (or today when omitted). */
export function mondayOfWeekYMD(ymd?: string): string {
  const date = ymd ? parseLocalDate(ymd) : new Date()
  const day = date.getDay() // 0 = Sunday ... 6 = Saturday
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  return toYMD(date)
}

/** Formats a 'YYYY-MM-DD' string with a date-fns pattern in pt-BR. */
export function formatYMD(ymd: string, pattern: string): string {
  return format(parseLocalDate(ymd), pattern, { locale: ptBR })
}

/** e.g. "quinta-feira, 18 de junho" */
export function formatLongYMD(ymd: string): string {
  return formatYMD(ymd, "EEEE, d 'de' MMMM")
}

/** e.g. "18 de jun." */
export function formatShortYMD(ymd: string): string {
  return formatYMD(ymd, "d 'de' MMM")
}

/** e.g. "qui 18" */
export function formatTinyYMD(ymd: string): string {
  return formatYMD(ymd, 'EEEEEE d')
}

/** e.g. "9 a 15 de junho de 2025" — week range header. */
export function formatWeekRange(startYMD: string, endYMD: string): string {
  const start = parseLocalDate(startYMD)
  const end = parseLocalDate(endYMD)
  if (start.getMonth() === end.getMonth()) {
    return `${format(start, 'd', { locale: ptBR })} a ${format(end, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}`
  }
  return `${format(start, "d 'de' MMM", { locale: ptBR })} a ${format(end, "d 'de' MMM 'de' yyyy", { locale: ptBR })}`
}

/** Relative time for ISO timestamps (createdAt etc.), e.g. "há 5 minutos". */
export function relativeFromISO(iso: string): string {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ptBR })
}

/** Absolute pt-BR timestamp for ISO strings, e.g. "18/06/2025 às 14:30". */
export function absoluteFromISO(iso: string): string {
  return format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
}
