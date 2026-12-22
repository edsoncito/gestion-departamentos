import type { Contract, Payment } from '../types/database'

/** Días de anticipación con los que se avisa que un contrato está por vencer. */
export const EXPIRY_NOTICE_DAYS = 30

const DAY_IN_MS = 86_400_000

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function utcDay(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

/** Primer día de cada mes comprendido entre ambas fechas, inclusive. */
export function monthlyPeriods(startDate: string, endDate: string) {
  const [startYear, startMonth] = startDate.split('-').map(Number)
  const [endYear, endMonth] = endDate.split('-').map(Number)
  const periods: string[] = []
  let year = startYear
  let month = startMonth

  while (year < endYear || (year === endYear && month <= endMonth)) {
    periods.push(`${year}-${pad(month)}-01`)
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
  }

  return periods
}

/** Días hasta el vencimiento; negativo si el contrato ya venció. */
export function daysUntilExpiry(contract: Contract, comparison = new Date()) {
  const today = Date.UTC(comparison.getFullYear(), comparison.getMonth(), comparison.getDate())
  return Math.round((utcDay(contract.endDate) - today) / DAY_IN_MS)
}

export function needsRenewal(contract: Contract, comparison = new Date()) {
  return contract.status === 'ACTIVO' && daysUntilExpiry(contract, comparison) <= EXPIRY_NOTICE_DAYS
}

export function expiryLabel(contract: Contract, comparison = new Date()) {
  const days = daysUntilExpiry(contract, comparison)
  if (days === 0) return 'Vence hoy'
  const count = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'día' : 'días'}`
  return days > 0 ? `Vence en ${count}` : `Venció hace ${count}`
}

/** Propone un año más, conservando el día y ajustándolo si el mes es más corto. */
export function suggestedRenewalEnd(contract: Contract, comparison = new Date()) {
  const [endYear, month, day] = contract.endDate.split('-').map(Number)
  let year = endYear
  let candidate: string
  do {
    year += 1
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
    candidate = `${year}-${pad(month)}-${pad(Math.min(day, lastDay))}`
  } while (daysUntilExpiry({ ...contract, endDate: candidate }, comparison) < 0)
  return candidate
}

/** Mensualidades que faltan crear para cubrir el contrato hasta la nueva fecha. */
export function renewalPeriods(contract: Contract, payments: Payment[], newEndDate: string) {
  const lastPeriod = payments
    .filter((payment) => payment.contractId === contract.id)
    .reduce((latest, payment) => (payment.period > latest ? payment.period : latest), '')
  return monthlyPeriods(contract.startDate, newEndDate).filter((period) => period > lastPeriod)
}
