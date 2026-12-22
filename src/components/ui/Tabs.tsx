import type { KeyboardEvent, ReactNode } from 'react'

interface TabsProps<T extends string> {
  children: ReactNode
  current: T
  label: string
  onChange: (id: T) => void
  tabs: Array<{ id: T; label: string; count?: number }>
}

export function Tabs<T extends string>({ children, current, label, onChange, tabs }: TabsProps<T>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const index = (tabs.findIndex((tab) => tab.id === current) + step + tabs.length) % tabs.length
    onChange(tabs[index].id)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-[var(--border)]">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" id={`tab-${tab.id}`} aria-controls="tab-panel" aria-selected={tab.id === current} tabIndex={tab.id === current ? 0 : -1} onClick={() => onChange(tab.id)} className="tab !mb-0">
            {tab.label}
            {tab.count == null ? null : <span className="text-xs tabular-nums text-[var(--muted)]">{tab.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${current}`} className="mt-5">{children}</div>
    </div>
  )
}
