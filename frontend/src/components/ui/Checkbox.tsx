import { CheckIcon } from '../Icons'

interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  size?: 'sm' | 'lg'
  label?: string
}

/** Round "circle check" checkbox with gradient fill and animated check. */
export function Checkbox({ checked, onChange, size = 'sm', label }: CheckboxProps) {
  const dim = size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'
  const iconDim = size === 'lg' ? 'h-4 w-4' : 'h-3 w-3'
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? (checked ? 'Marcar como pendente' : 'Marcar como concluída')}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`group/check flex ${dim} shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 active:scale-90 ${
        checked
          ? 'border-transparent bg-gradient-to-br from-indigo-500 to-violet-500 shadow-sm shadow-indigo-500/30'
          : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50'
      }`}
    >
      {checked ? (
        <CheckIcon className={`${iconDim} animate-check-pop text-white`} strokeWidth={3} />
      ) : (
        <CheckIcon
          className={`${iconDim} text-indigo-300 opacity-0 transition-opacity group-hover/check:opacity-100`}
          strokeWidth={3}
        />
      )}
    </button>
  )
}
