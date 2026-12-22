import { useState } from 'react'
import { useRentalData } from '../../context/RentalDataContext'
import type { Contract } from '../../types/database'
import { renewalPeriods, suggestedRenewalEnd } from '../../utils/contracts'
import { formatDate, formatMoney, formatPeriod } from '../../utils/format'
import { ResponsiveSheet } from '../ui/ResponsiveSheet'

interface RenewContractSheetProps {
  contract: Contract
  onClose: () => void
}

export function RenewContractSheet({ contract, onClose }: RenewContractSheetProps) {
  const { data, renewContract } = useRentalData()
  const [endDate, setEndDate] = useState(() => suggestedRenewalEnd(contract))
  const [monthlyAmount, setMonthlyAmount] = useState(String(contract.monthlyAmount))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const tenant = data?.tenants.find((item) => item.id === contract.tenantId)
  const department = data?.departments.find((item) => item.id === contract.departmentId)
  const amount = Number(monthlyAmount)
  const validDate = endDate > contract.endDate
  const periods = validDate ? renewalPeriods(contract, data?.payments ?? [], endDate) : []

  const close = () => {
    if (!saving) onClose()
  }

  const submit = async () => {
    if (!validDate) {
      setSaveError(`La nueva fecha debe ser posterior al ${formatDate(contract.endDate)}.`)
      return
    }
    if (!(amount > 0)) {
      setSaveError('Ingresá un alquiler mensual mayor a cero.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await renewContract(contract, { endDate, monthlyAmount: amount })
      onClose()
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo renovar el contrato.')
      setSaving(false)
    }
  }

  return (
    <ResponsiveSheet titleId="renew-title" onClose={close}>
      <p className="eyebrow">{department?.name ?? contract.departmentId}</p>
      <h3 id="renew-title" className="mt-1 text-2xl font-bold">Renovar contrato</h3>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {tenant?.fullName ?? contract.tenantId} · hoy previsto hasta {formatDate(contract.endDate)}
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-bold">Nuevo vencimiento
          <input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setSaveError(null) }} className="field-input mt-2" />
        </label>
        <label className="block text-sm font-bold">Alquiler mensual (Bs)
          <input type="number" min="1" step="1" value={monthlyAmount} onChange={(event) => { setMonthlyAmount(event.target.value); setSaveError(null) }} className="field-input mt-2" />
        </label>
      </div>
      {validDate ? (
        <p className="mt-4 rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs leading-5 text-[var(--warning-text)]">
          {periods.length
            ? `Se ${periods.length === 1 ? 'creará 1 mensualidad' : `crearán ${periods.length} mensualidades`} de ${formatMoney(amount || 0)}: ${periods.length === 1 ? formatPeriod(periods[0]) : `de ${formatPeriod(periods[0])} a ${formatPeriod(periods[periods.length - 1])}`}. Las anteriores conservan su monto.`
            : 'Solo cambiará la fecha: ese mes ya tiene su mensualidad creada.'}
        </p>
      ) : null}
      {saveError ? <p role="alert" className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" disabled={saving} onClick={close} className="min-h-11 border border-[var(--border)] font-bold">Cancelar</button>
        <button type="button" disabled={saving} onClick={() => void submit()} className="min-h-11 bg-[var(--primary)] font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:bg-[var(--disabled)]">{saving ? 'Renovando…' : 'Renovar'}</button>
      </div>
    </ResponsiveSheet>
  )
}
