import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'

interface PageHeaderProps {
  title: string
  actions?: ReactNode
  back?: { label: string; to: string }
  leading?: ReactNode
  meta?: ReactNode
}

export function PageHeader({ actions, back, leading, meta, title }: PageHeaderProps) {
  return (
    <div>
      {back ? (
        <Link to={back.to} className="mb-1 inline-flex min-h-10 items-center gap-1 text-[13px] font-medium text-[var(--muted)] md:hidden">
          <Icon name="back" size={15} />
          {back.label}
        </Link>
      ) : null}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          {leading}
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold leading-tight tracking-[-0.01em]">{title}</h2>
            {meta ? <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--muted)]">{meta}</div> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2 max-sm:[&>*]:flex-1">{actions}</div> : null}
      </header>
    </div>
  )
}
