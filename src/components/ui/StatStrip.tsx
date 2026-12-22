import type { ReactNode } from 'react'

export interface Stat {
  label: string
  value: string
  detail: ReactNode
  alert?: boolean
  progress?: number
}

/** Franja única de indicadores; `columns` define la distribución en escritorio. */
export function StatStrip({ columns = 'lg:grid-cols-4', stats }: { columns?: string; stats: Stat[] }) {
  return (
    <dl className={`panel grid grid-cols-2 gap-px !bg-[var(--border-soft)] ${columns}`}>
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-[var(--surface)] px-4 py-3 max-lg:last:odd:col-span-2">
          <dt className="text-[12.5px] text-[var(--muted)]">{stat.label}</dt>
          <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${stat.alert ? 'text-[var(--danger-text)]' : ''}`}>{stat.value}</dd>
          {stat.progress == null ? null : (
            <dd className="my-1.5 h-1 overflow-hidden rounded-full bg-[var(--sunk)]" aria-hidden="true">
              <span className="block h-full bg-[var(--primary)]" style={{ width: `${Math.min(stat.progress, 100)}%` }} />
            </dd>
          )}
          <dd className="text-[12.5px] text-[var(--muted)]">{stat.detail}</dd>
        </div>
      ))}
    </dl>
  )
}
