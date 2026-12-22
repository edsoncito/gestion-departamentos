import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Payment } from '../../types/database'
import { capitalize, formatDate, formatMoney, formatPeriod, monthsLate, paymentState, periodKey } from '../../utils/format'
import { StatusPill } from '../ui/StatusPill'

export interface TenantPaymentItem {
  payment: Payment
  departmentId: string
  departmentName: string
}

const INITIAL_COUNT = 6

const METHODS: Record<Payment['method'], string> = {
  QR: 'QR',
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  OTRO: 'Otro medio',
  '': 'Sin medio registrado',
}

/** Recibe solo mensualidades pagadas, atrasadas o del mes, de la más reciente a la más antigua. */
export function TenantPayments({ items }: { items: TenantPaymentItem[] }) {
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? items : items.slice(0, INITIAL_COUNT)

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="tenant-payments-title">
      <h3 id="tenant-payments-title" className="text-base font-semibold">Pagos</h3>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">Mensualidades de todos sus contratos hasta este mes.</p>
      <div className="mt-3">
        {visible.map(({ payment, departmentId, departmentName }) => {
          const state = paymentState(payment)
          const months = monthsLate(periodKey(payment.period))
          return (
            <div key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--border-soft)] py-3 first:border-t-0">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{capitalize(formatPeriod(payment.period))}</p>
                <p className="text-[13px] text-[var(--muted)]">
                  {departmentName}
                  {state === 'paid' ? ` · ${formatDate(payment.paidAt)} · ${METHODS[payment.method] ?? payment.method}` : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-semibold tabular-nums">{formatMoney(state === 'paid' ? payment.paidAmount ?? 0 : payment.expectedAmount)}</span>
                <StatusPill tone={state === 'paid' ? 'paid' : state === 'late' ? 'late' : 'due'}>
                  {state === 'paid' ? 'Pagado' : state === 'late' ? `Atrasado ${months} ${months === 1 ? 'mes' : 'meses'}` : 'Vence este mes'}
                </StatusPill>
                {state !== 'paid' ? (
                  <Link to={`/departamentos/${departmentId}?pago=${payment.id}`} className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-[13px] font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]">Registrar</Link>
                ) : null}
              </div>
            </div>
          )
        })}
        {!items.length ? <p className="py-4 text-sm text-[var(--muted)]">Todavía no tiene mensualidades registradas.</p> : null}
      </div>
      {items.length > INITIAL_COUNT ? (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-1 min-h-11 text-sm font-semibold text-[var(--primary)] hover:underline">
          {showAll ? 'Ver menos' : `Ver los ${items.length} pagos`}
        </button>
      ) : null}
    </section>
  )
}
