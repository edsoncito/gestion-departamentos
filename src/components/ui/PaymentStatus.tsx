import type { Payment } from '../../types/database'
import { monthsLate, paymentState, periodKey } from '../../utils/format'
import { StatusPill } from './StatusPill'

export function PaymentStatus({ payment }: { payment: Payment }) {
  const state = paymentState(payment)
  if (state === 'paid') return <StatusPill tone="paid">Pagado</StatusPill>
  if (state === 'late') {
    const months = monthsLate(periodKey(payment.period))
    return <StatusPill tone="late">{`Atrasado ${months} ${months === 1 ? 'mes' : 'meses'}`}</StatusPill>
  }
  if (state === 'due') return <StatusPill tone="due">Vence este mes</StatusPill>
  return <StatusPill tone="neutral">{state === 'cancel' ? 'Cancelado' : 'Por vencer'}</StatusPill>
}
