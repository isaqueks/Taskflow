interface LogoProps {
  /** icon square size class */
  iconClass?: string
  /** wordmark text size class */
  textClass?: string
  showText?: boolean
}

export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-500/30 ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[55%] w-[55%]" aria-hidden="true">
        <path
          d="M5 12.5L10 17.5L19 7.5"
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function Logo({ iconClass = 'h-9 w-9', textClass = 'text-lg', showText = true }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark className={iconClass} />
      {showText && (
        <span className={`font-bold tracking-tight text-white ${textClass}`}>
          Task<span className="text-indigo-400">Flow</span>
        </span>
      )}
    </div>
  )
}
