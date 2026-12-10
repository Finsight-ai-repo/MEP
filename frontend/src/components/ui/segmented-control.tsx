import { cn } from '@/lib/utils'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  hint?: string
}

interface SegmentedControlProps<T extends string> {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label?: string
  className?: string
}

/** Pill-style single-select, used for building/site scope switching. */
export function SegmentedControl<T extends string>({ value, options, onChange, label, className }: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex flex-wrap gap-1 rounded-xl bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/80 dark:bg-white/5 dark:ring-white/10', className)}>
      {options.map(opt => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200',
              active
                ? 'bg-white text-brand-600 shadow-[0_4px_14px_-4px_rgba(11,99,206,.35)] ring-1 ring-brand-100 dark:bg-brand-500 dark:text-white'
                : 'text-ink-600 hover:text-ink-900 dark:text-slate-400 dark:hover:text-slate-100',
            )}
          >
            <span className={cn('size-2 rounded-full transition-colors', active ? 'bg-brand-500 dark:bg-white' : 'bg-slate-300')} />
            {opt.label}
            {opt.hint && <span className="text-[11px] font-medium text-ink-400">{opt.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}
