import { formatMoney } from '../../utils/format'

interface DepartmentPaymentItem {
  amount: number
  id: string
  name: string
  paymentCount: number
}

interface DepartmentPaymentsChartProps {
  items: DepartmentPaymentItem[]
}

export function DepartmentPaymentsChart({ items }: DepartmentPaymentsChartProps) {
  const maxAmount = Math.max(0, ...items.map((item) => item.amount))

  return (
    <section className="panel" aria-labelledby="hist-title">
      <div className="panel-header">
        <h3 id="hist-title" className="panel-title">Cobrado por departamento</h3>
        <p className="text-[12.5px] text-[var(--muted)]">Histórico</p>
      </div>
      <ul className="space-y-3.5 p-4">
        {items.map((item) => (
          <li key={item.id}>
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="truncate" title={item.name}>{item.name}</span>
              <span className="shrink-0 tabular-nums">
                <span className="mr-2 text-[12.5px] text-[var(--muted)]">{item.paymentCount} pago{item.paymentCount === 1 ? '' : 's'}</span>
                <b className="font-medium">{formatMoney(item.amount)}</b>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 bg-[var(--sunk)]" aria-hidden="true">
              <div className="h-full bg-[var(--primary)]" style={{ width: `${maxAmount ? (item.amount / maxAmount) * 100 : 0}%` }} />
            </div>
          </li>
        ))}
        {!items.length ? <li className="text-[var(--muted)]">Todavía no hay departamentos para comparar.</li> : null}
      </ul>
    </section>
  )
}
