import { Link } from 'react-router-dom'
import type { Payment } from '../../types/database'
import { PAYMENT_METHODS, capitalize, formatDate, formatMoney, formatPeriod } from '../../utils/format'
import { PaymentStatus } from '../ui/PaymentStatus'

export interface TenantPaymentItem {
  payment: Payment
  departmentId: string
  departmentName: string
}

/** Recibe solo mensualidades pagadas, atrasadas o del mes, de la más reciente a la más antigua. */
export function TenantPayments({ items, onShowAll, title, total }: { items: TenantPaymentItem[]; onShowAll?: () => void; title: string; total: number }) {
  return (
    <section className="panel" aria-labelledby="tenant-payments-title">
      <div className="panel-header">
        <h3 id="tenant-payments-title" className="panel-title">{title}</h3>
        {onShowAll && total > items.length ? <button type="button" onClick={onShowAll} className="link min-h-10 text-[13px] md:min-h-8">Ver los {total}</button> : null}
      </div>
      {items.length ? (
        <table className="data-table">
          <thead><tr><th>Periodo</th><th>Departamento</th><th className="num">Monto</th><th>Fecha</th><th className="@min-[640px]:@max-[820px]:hidden">Método</th><th>Estado</th><th><span className="sr-only">Acción</span></th></tr></thead>
          <tbody>
            {items.map(({ payment, departmentId, departmentName }) => {
              const paid = payment.status === 'PAGADO'
              return (
                <tr key={payment.id}>
                  <td className="cell-wide whitespace-nowrap font-medium">{capitalize(formatPeriod(payment.period))}</td>
                  <td data-label="Departamento">{departmentName}</td>
                  <td data-label="Monto" className="num">{formatMoney(paid ? payment.paidAmount ?? 0 : payment.expectedAmount)}</td>
                  <td data-label="Fecha" className={`whitespace-nowrap ${paid ? '' : '@max-[640px]:hidden'}`}>{formatDate(payment.paidAt)}</td>
                  <td data-label="Método" className={paid ? '@min-[640px]:@max-[820px]:hidden' : '@max-[820px]:hidden'}>{PAYMENT_METHODS[payment.method] ?? payment.method}</td>
                  <td data-label="Estado"><PaymentStatus payment={payment} /></td>
                  <td className="num">{paid ? null : <Link to={`/departamentos/${departmentId}?pago=${payment.id}`} className="btn btn-secondary btn-sm">Registrar</Link>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : <p className="p-5 text-[var(--muted)]">Todavía no tiene mensualidades registradas.</p>}
    </section>
  )
}
