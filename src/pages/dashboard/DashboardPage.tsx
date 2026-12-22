import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RenewContractSheet } from '../../components/contracts/RenewContractSheet'
import { DepartmentPaymentsChart } from '../../components/dashboard/DepartmentPaymentsChart'
import { ContractStatusPill } from '../../components/ui/ContractStatusPill'
import { PageHeader } from '../../components/ui/PageHeader'
import { PaymentStatus } from '../../components/ui/PaymentStatus'
import { StatStrip } from '../../components/ui/StatStrip'
import { StatusPill } from '../../components/ui/StatusPill'
import { useRentalData } from '../../context/RentalDataContext'
import type { Contract, Payment } from '../../types/database'
import { needsRenewal } from '../../utils/contracts'
import { summarizeDepartment } from '../../utils/departments'
import {
  capitalize,
  currentPeriod,
  formatDate,
  formatMoney,
  formatPeriod,
  isSameMonth,
  paymentState,
  periodKey,
} from '../../utils/format'

const sum = <T,>(items: T[], pick: (item: T) => number) => items.reduce((total, item) => total + pick(item), 0)

export function DashboardPage() {
  const { data, departmentViews, loading } = useRentalData()
  const [renewing, setRenewing] = useState<Contract | null>(null)

  if (!data) {
    return (
      <section className="space-y-5">
        <PageHeader title="Resumen" />
        <p className="panel p-5 text-[var(--muted)]">
          {loading ? 'Cargando la información de tus departamentos…' : 'No hay datos disponibles. Revisá la conexión con Google Sheets y volvé a intentar.'}
        </p>
      </section>
    )
  }

  const { contracts, departments, payments, tenants } = data
  const thisMonth = currentPeriod()
  const contractById = new Map(contracts.map((contract) => [contract.id, contract]))
  const departmentById = new Map(departments.map((department) => [department.id, department]))
  const tenantById = new Map(tenants.map((tenant) => [tenant.id, tenant]))
  const departmentOf = (payment: Payment) => departmentById.get(contractById.get(payment.contractId)?.departmentId ?? '')
  const tenantOf = (payment: Payment) => tenantById.get(contractById.get(payment.contractId)?.tenantId ?? '')

  const currentPayments = payments.filter((payment) => periodKey(payment.period) === thisMonth && payment.status !== 'CANCELADO')
  const expected = sum(currentPayments, (payment) => payment.expectedAmount)
  const collectedPeriod = sum(currentPayments.filter((payment) => payment.status === 'PAGADO'), (payment) => payment.paidAmount ?? 0)
  const percent = expected ? Math.round((collectedPeriod / expected) * 100) : 0
  const latePayments = payments.filter((payment) => paymentState(payment) === 'late')
  const lateDepartmentCount = new Set(latePayments.map((payment) => departmentOf(payment)?.id)).size
  const paidPayments = payments.filter((payment) => payment.status === 'PAGADO')
  const collectedMonth = sum(paidPayments.filter((payment) => isSameMonth(payment.paidAt)), (payment) => payment.paidAmount ?? 0)
  const occupied = departmentViews.filter((department) => department.contract).length
  const todo = payments
    .filter((payment) => ['late', 'due'].includes(paymentState(payment)))
    .sort((left, right) => left.period.localeCompare(right.period))
  const paymentsByDepartment = departments
    .map((department) => {
      const paid = paidPayments.filter((payment) => departmentOf(payment)?.id === department.id)
      return { amount: sum(paid, (payment) => payment.paidAmount ?? 0), id: department.id, name: department.name, paymentCount: paid.length }
    })
    .sort((left, right) => right.amount - left.amount || left.name.localeCompare(right.name))
  const expiring = contracts
    .filter((contract) => needsRenewal(contract))
    .sort((left, right) => left.endDate.localeCompare(right.endDate))

  return (
    <section className="space-y-5">
      <PageHeader title="Resumen" />

      <StatStrip
        columns="lg:grid-cols-5"
        stats={[
          {
            label: capitalize(formatPeriod(`${thisMonth}-01`)),
            value: formatMoney(collectedPeriod),
            progress: percent,
            detail: expected ? `${percent}% de ${formatMoney(expected)}` : 'Sin mensualidades programadas',
          },
          {
            label: 'Atrasado',
            value: formatMoney(sum(latePayments, (payment) => payment.expectedAmount)),
            alert: latePayments.length > 0,
            detail: latePayments.length
              ? `${latePayments.length} mensualidad${latePayments.length === 1 ? '' : 'es'}, ${lateDepartmentCount} departamento${lateDepartmentCount === 1 ? '' : 's'}`
              : 'Sin atrasos',
          },
          { label: 'Ingresos del mes', value: formatMoney(collectedMonth), detail: 'Según fecha de pago' },
          {
            label: 'Ocupación',
            value: `${occupied} de ${departments.length}`,
            detail: departments.length - occupied ? `${departments.length - occupied} sin alquiler activo` : 'Todos con alquiler',
          },
          { label: 'Total histórico', value: formatMoney(sum(paidPayments, (payment) => payment.paidAmount ?? 0)), detail: `${paidPayments.length} pagos registrados` },
        ]}
      />

      {expiring.length ? (
        <section className="panel" aria-labelledby="expiring-title">
          <div className="panel-header">
            <h3 id="expiring-title" className="panel-title">Contratos por renovar</h3>
            <p className="text-[12.5px] text-[var(--muted)]">Sin renovación no se crean las mensualidades siguientes</p>
          </div>
          <table className="data-table">
            <thead><tr><th>Departamento</th><th>Inquilino</th><th>Vencimiento</th><th className="num">Mensual</th><th>Estado</th><th><span className="sr-only">Acción</span></th></tr></thead>
            <tbody>
              {expiring.map((contract) => (
                <tr key={contract.id}>
                  <td className="cell-wide"><Link to={`/departamentos/${contract.departmentId}`} className="font-medium hover:underline">{departmentById.get(contract.departmentId)?.name ?? contract.departmentId}</Link></td>
                  <td data-label="Inquilino"><Link to={`/inquilinos/${contract.tenantId}`} className="hover:underline">{tenantById.get(contract.tenantId)?.fullName ?? contract.tenantId}</Link></td>
                  <td data-label="Vencimiento">{formatDate(contract.endDate)}</td>
                  <td data-label="Mensual" className="num">{formatMoney(contract.monthlyAmount)}</td>
                  <td data-label="Estado"><ContractStatusPill contract={contract} /></td>
                  <td className="num cell-wide"><button type="button" onClick={() => setRenewing(contract)} className="btn btn-secondary btn-sm @max-[640px]:w-full">Renovar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <section className="panel" aria-labelledby="todo-title">
          <div className="panel-header">
            <h3 id="todo-title" className="panel-title">Por cobrar</h3>
            <p className="text-[13px] text-[var(--muted)]">Total <b className="font-semibold tabular-nums text-[var(--text)]">{formatMoney(sum(todo, (payment) => payment.expectedAmount))}</b></p>
          </div>
          {todo.length ? (
            <table className="data-table">
              <thead><tr><th>Periodo</th><th>Departamento</th><th>Inquilino</th><th className="num">Monto</th><th>Estado</th><th><span className="sr-only">Acción</span></th></tr></thead>
              <tbody>
                {todo.map((payment) => (
                  <tr key={payment.id}>
                    <td className="cell-wide whitespace-nowrap font-medium">{capitalize(formatPeriod(payment.period))}</td>
                    <td data-label="Departamento">{departmentOf(payment)?.name ?? '—'}</td>
                    <td data-label="Inquilino">{tenantOf(payment)?.fullName ?? '—'}</td>
                    <td data-label="Monto" className="num">{formatMoney(payment.expectedAmount)}</td>
                    <td data-label="Estado"><PaymentStatus payment={payment} /></td>
                    <td className="num cell-wide"><Link to={`/departamentos/${departmentOf(payment)?.id}?pago=${payment.id}`} className="btn btn-secondary btn-sm @max-[640px]:w-full">Registrar pago</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="p-5 text-[var(--muted)]">No hay mensualidades por cobrar.</p>}
        </section>

        <DepartmentPaymentsChart items={paymentsByDepartment} />
      </div>

      <section className="panel" aria-labelledby="departments-title">
        <div className="panel-header">
          <h3 id="departments-title" className="panel-title">Situación por departamento</h3>
          <Link to="/departamentos" className="link text-[13px]">Ver todos</Link>
        </div>
        {departmentViews.length ? (
          <table className="data-table">
            <thead><tr><th>Departamento</th><th>Inquilino</th><th>Último pago</th><th>Contrato hasta</th><th className="num">Deuda</th><th>Estado</th></tr></thead>
            <tbody>
              {departmentViews.map((department) => {
                const summary = summarizeDepartment(department, data)
                return (
                  <tr key={department.id}>
                    <td className="cell-wide"><Link to={`/departamentos/${department.id}`} className="font-medium hover:underline">{department.name}</Link></td>
                    <td data-label="Inquilino">{department.tenant ? <Link to={`/inquilinos/${department.tenant.id}`} className="hover:underline">{department.tenant.fullName}</Link> : <span className="text-[var(--muted)]">Sin inquilino</span>}</td>
                    <td data-label="Último pago">{formatDate(summary.lastPaid?.paidAt ?? null)}</td>
                    <td data-label="Contrato hasta">{formatDate(department.contract?.endDate ?? null)}</td>
                    <td data-label="Deuda" className={`num ${summary.overdueCount ? 'font-medium text-[var(--danger-text)]' : ''}`}>{formatMoney(summary.pendingAmount)}</td>
                    <td data-label="Estado"><StatusPill tone={summary.status.tone}>{summary.status.label}</StatusPill></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <p className="p-5 text-[var(--muted)]">Todavía no hay departamentos registrados.</p>}
      </section>

      {renewing ? <RenewContractSheet contract={renewing} onClose={() => setRenewing(null)} /> : null}
    </section>
  )
}
