import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'

type Tone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default'

interface KpiCardProps {
  title: string
  value: string | number | null
  unit?: string
  subtitle?: string
  icon?: ReactNode
  trend?: number       // % change vs previous period
  color?: Tone
  loading?: boolean
  onClick?: () => void
}

const TONE: Record<Tone, { accent: string; glow: string; icon: string }> = {
  primary: { accent: 'bg-brand-500', glow: 'bg-brand-500/15', icon: 'bg-brand-50 text-brand-600' },
  info:    { accent: 'bg-sky-500', glow: 'bg-sky-500/15', icon: 'bg-sky-50 text-sky-600' },
  success: { accent: 'bg-emerald-500', glow: 'bg-emerald-500/15', icon: 'bg-emerald-50 text-emerald-600' },
  warning: { accent: 'bg-amber-500', glow: 'bg-amber-500/15', icon: 'bg-amber-50 text-amber-600' },
  error:   { accent: 'bg-red-500', glow: 'bg-red-500/15', icon: 'bg-red-50 text-red-600' },
  default: { accent: 'bg-slate-400', glow: 'bg-slate-400/15', icon: 'bg-slate-100 text-slate-600' },
}

export function KpiCard({ title, value, unit, subtitle, icon, trend, color = 'primary', loading, onClick }: KpiCardProps) {
  const tone = TONE[color]
  const trendUp = trend !== undefined && trend > 5
  const trendDown = trend !== undefined && trend < -5

  return (
    <Card
      onClick={onClick}
      className={cn(
        'group relative h-full overflow-hidden p-5 transition-all duration-300',
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-14px_rgba(11,99,206,.28)]',
      )}
    >
      <span className={cn('absolute inset-x-0 top-0 h-1', tone.accent)} />
      <span className={cn('pointer-events-none absolute -right-10 -top-10 size-28 rounded-full blur-2xl', tone.glow)} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-400">{title}</p>
          {loading ? (
            <div className="mt-3 h-9 w-28 animate-pulse rounded-lg bg-slate-200/70" />
          ) : (
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-[28px] font-extrabold leading-none tracking-tight text-ink-900 dark:text-white">
                {value ?? '—'}
              </span>
              {unit && <span className="text-xs font-semibold text-ink-400">{unit}</span>}
            </div>
          )}
          {subtitle && <p className="mt-2 text-xs text-ink-400">{subtitle}</p>}
        </div>

        <div className="flex flex-col items-end gap-2">
          {icon && (
            <span className={cn('grid size-10 place-items-center rounded-lg [&_svg]:size-5', tone.icon)}>{icon}</span>
          )}
          {trend !== undefined && (
            <span
              title={`${trend > 0 ? '+' : ''}${trend.toFixed(1)}% vs previous period`}
              className={cn(
                'rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset',
                trendUp && 'bg-red-50 text-red-600 ring-red-200',
                trendDown && 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                !trendUp && !trendDown && 'bg-slate-100 text-slate-600 ring-slate-200',
              )}
            >
              {trend > 0 ? '▲' : trend < 0 ? '▼' : '▬'} {Math.abs(trend).toFixed(1)}%
            </span>
          )}
        </div>
      </div>
    </Card>
  )
}
