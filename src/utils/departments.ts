import type { DepartmentView, Payment, RentalDatabase } from '../types/database'
import type { PillTone } from '../components/ui/StatusPill'
import { currentPeriod, paymentState, periodKey } from './format'

export interface DepartmentSummary {
  lastPaid: Payment | null
  nextPayment: Payment | null
  overdueCount: number
  payments: Payment[]
  pendingAmount: number
  pendingCount: number
  status: { label: string; tone: PillTone }
}

/** Situación de cobro de un departamento, incluidas las deudas de contratos anteriores. */
export function summarizeDepartment(department: DepartmentView, data: RentalDatabase | null): DepartmentSummary {
  const contractIds = new Set(
    data?.contracts.filter((contract) => contract.departmentId === department.id).map((contract) => contract.id),
  )
  const payments = data?.payments.filter((payment) => contractIds.has(payment.contractId)) ?? []
  const pending = payments
    .filter((payment) => ['late', 'due'].includes(paymentState(payment)))
    .sort((left, right) => left.period.localeCompare(right.period))
  const overdueCount = pending.filter((payment) => paymentState(payment) === 'late').length
  const paidThisMonth = payments.some(
    (payment) => payment.status === 'PAGADO' && periodKey(payment.period) === currentPeriod(),
  )
  const lastPaid = payments
    .filter((payment) => payment.status === 'PAGADO' && payment.paidAt)
    .sort((left, right) => (right.paidAt ?? '').localeCompare(left.paidAt ?? ''))[0] ?? null

  let status: DepartmentSummary['status']
  if (overdueCount) status = { label: `${overdueCount} atrasada${overdueCount === 1 ? '' : 's'}`, tone: 'late' }
  else if (pending.length) status = { label: 'Vence este mes', tone: 'due' }
  else if (department.contract) {
    status = paidThisMonth ? { label: 'Al día', tone: 'paid' } : { label: 'Sin mensualidad', tone: 'neutral' }
  } else if (department.status === 'ACTIVO') status = { label: 'Disponible', tone: 'neutral' }
  else status = { label: department.status === 'MANTENIMIENTO' ? 'En mantenimiento' : 'Inactivo', tone: 'neutral' }

  return {
    lastPaid,
    nextPayment: pending[0] ?? null,
    overdueCount,
    payments,
    pendingAmount: pending.reduce((total, payment) => total + payment.expectedAmount, 0),
    pendingCount: pending.length,
    status,
  }
}
