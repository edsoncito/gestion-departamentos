import type { ReactNode } from 'react'

export type PillTone = 'paid' | 'due' | 'late' | 'neutral'

const TONES: Record<PillTone, string> = {
  paid: 'bg-[var(--success-bg)] text-[var(--success-text)]',
  due: 'bg-[var(--warning-bg)] text-[var(--warning-text)]',
  late: 'bg-[var(--danger-soft)] text-[var(--danger-text)]',
  neutral: 'bg-[var(--neutral-bg)] text-[var(--neutral-text)]',
}

export function StatusPill({ children, tone }: { children: ReactNode; tone: PillTone }) {
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[4px] px-1.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  )
}
