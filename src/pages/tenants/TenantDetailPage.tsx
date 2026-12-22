import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { RenewContractSheet } from '../../components/contracts/RenewContractSheet'
import { TenantAvatar } from '../../components/tenants/TenantAvatar'
import { TenantDataCard } from '../../components/tenants/TenantDataCard'
import { TenantDocuments } from '../../components/tenants/TenantDocuments'
import { TenantPayments } from '../../components/tenants/TenantPayments'
import { ResponsiveSheet } from '../../components/ui/ResponsiveSheet'
import { StatusPill } from '../../components/ui/StatusPill'
import { useRentalData } from '../../context/RentalDataContext'
import { useTenantDocuments } from '../../hooks/useTenantDocuments'
import type { ContractInput } from '../../types/database'
import { daysUntilExpiry, expiryLabel, needsRenewal } from '../../utils/contracts'
import { formatDate, formatMoney, paymentState, toDateInputValue } from '../../utils/format'

function defaultEndDate() {
  const today = new Date()
  const year = today.getMonth() === 11 && today.getDate() === 31
    ? today.getFullYear() + 1
    : today.getFullYear()
  return `${year}-12-31`
}

export function TenantDetailPage() {
  const { tenantId } = useParams()
  const { assignTenant, data, finalizeContract, loading } = useRentalData()
  const tenant = data?.tenants.find((item) => item.id === tenantId)
  const documents = useTenantDocuments(tenant)
  const contracts = useMemo(
    () => [...(data?.contracts.filter((item) => item.tenantId === tenantId) ?? [])]
      .sort((left, right) => right.startDate.localeCompare(left.startDate)),
    [data, tenantId],
  )
  const activeContract = contracts.find((contract) => contract.status === 'ACTIVO')
  const currentDepartment = data?.departments.find((item) => item.id === activeContract?.departmentId)
  const occupiedDepartmentIds = new Set(
    data?.contracts.filter((item) => item.status === 'ACTIVO').map((item) => item.departmentId),
  )
  const availableDepartments = data?.departments.filter(
    (department) => department.status === 'ACTIVO' && !occupiedDepartmentIds.has(department.id),
  ) ?? []

  const [showAssignment, setShowAssignment] = useState(false)
  const [showRenewal, setShowRenewal] = useState(false)
  const [showFinalize, setShowFinalize] = useState(false)
  const [assignment, setAssignment] = useState<ContractInput>({
    tenantId: tenantId ?? '',
    departmentId: '',
    startDate: toDateInputValue(),
    endDate: defaultEndDate(),
    monthlyAmount: 0,
    notes: 'El alquiler vence el último día de cada mes.',
  })
  const [exitDate, setExitDate] = useState(toDateInputValue())
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  if (!data && loading) {
    return <p className="panel p-6 text-sm text-[var(--muted)]">Cargando el perfil…</p>
  }

  if (!tenant) {
    return (
      <section className="py-16 text-center">
        <h2 className="text-2xl font-bold">Inquilino no encontrado</h2>
        <Link to="/inquilinos" className="mt-5 inline-block font-bold text-[var(--primary)] hover:underline">Volver</Link>
      </section>
    )
  }

  const contractById = new Map(contracts.map((contract) => [contract.id, contract]))
  const payments = (data?.payments ?? [])
    .filter((payment) => contractById.has(payment.contractId) && ['paid', 'late', 'due'].includes(paymentState(payment)))
    .sort((left, right) => right.period.localeCompare(left.period))
    .map((payment) => {
      const departmentId = contractById.get(payment.contractId)?.departmentId ?? ''
      return {
        payment,
        departmentId,
        departmentName: data?.departments.find((item) => item.id === departmentId)?.name ?? departmentId,
      }
    })
  const pending = payments.filter(({ payment }) => payment.status === 'PENDIENTE')
  const paid = payments.filter(({ payment }) => payment.status === 'PAGADO')
  const lateCount = pending.filter(({ payment }) => paymentState(payment) === 'late').length
  const debt = pending.reduce((total, { payment }) => total + payment.expectedAmount, 0)
  const totalPaid = paid.reduce((total, { payment }) => total + (payment.paidAmount ?? 0), 0)
  const lastPaidAt = paid.reduce<string | null>(
    (latest, { payment }) => (payment.paidAt && payment.paidAt > (latest ?? '') ? payment.paidAt : latest),
    null,
  )
  const firstContract = contracts[contracts.length - 1]
  const phoneHref = tenant.phone.replace(/[^\d+]/g, '')
  const stats = [
    { label: 'Debe hasta hoy', value: formatMoney(debt), detail: pending.length ? `${pending.length} pendiente${pending.length === 1 ? '' : 's'}${lateCount ? ` · ${lateCount} atrasada${lateCount === 1 ? '' : 's'}` : ''}` : 'Está al día', late: lateCount > 0 },
    { label: 'Total pagado', value: formatMoney(totalPaid), detail: `${paid.length} pago${paid.length === 1 ? '' : 's'}`, late: false },
    { label: 'Último pago', value: formatDate(lastPaidAt), detail: lastPaidAt ? 'Fecha real de pago' : 'Aún no hay pagos', late: false },
    { label: 'Inquilino desde', value: formatDate(firstContract?.startDate ?? null), detail: `${contracts.length} contrato${contracts.length === 1 ? '' : 's'}`, late: false },
  ]

  const openAssignment = () => {
    setAssignment({
      tenantId: tenant.id,
      departmentId: availableDepartments[0]?.id ?? '',
      startDate: toDateInputValue(),
      endDate: defaultEndDate(),
      monthlyAmount: 0,
      notes: 'El alquiler vence el último día de cada mes.',
    })
    setSaveError(null)
    setShowAssignment(true)
  }

  const submitAssignment = async () => {
    if (!assignment.departmentId || !assignment.startDate || !assignment.endDate || assignment.monthlyAmount <= 0) {
      setSaveError('Seleccioná un departamento y completá las fechas y el monto mensual.')
      return
    }
    if (assignment.endDate < assignment.startDate) {
      setSaveError('El vencimiento previsto no puede ser anterior al ingreso.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await assignTenant(assignment)
      setShowAssignment(false)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo asignar el departamento.')
    } finally {
      setSaving(false)
    }
  }

  const submitFinalize = async () => {
    if (!activeContract || !exitDate) return
    if (exitDate < activeContract.startDate) {
      setSaveError('La salida real no puede ser anterior al ingreso.')
      return
    }
    if (exitDate > toDateInputValue()) {
      setSaveError('La salida real no puede estar en el futuro.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await finalizeContract(activeContract, exitDate)
      setShowFinalize(false)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo finalizar el alquiler.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-7">
      <Link to="/inquilinos" className="inline-flex text-sm font-bold text-[var(--primary)] hover:underline">← Volver a inquilinos</Link>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <TenantAvatar key={tenant.id} documents={documents} tenant={tenant} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{tenant.id}</p>
          <h2 className="mt-1 break-words text-[1.75rem] font-semibold leading-tight tracking-[-0.02em]">{tenant.fullName}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusPill tone={activeContract ? 'paid' : 'neutral'}>{activeContract ? 'Alquilando' : 'Sin alquiler activo'}</StatusPill>
            {lateCount ? <StatusPill tone="late">{`${lateCount} atrasada${lateCount === 1 ? '' : 's'}`}</StatusPill> : null}
          </div>
        </div>
        {phoneHref ? <a href={`tel:${phoneHref}`} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold hover:border-[var(--primary)]">Llamar</a> : null}
      </header>

      {documents.photoError ? <p role="alert" className="rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{documents.photoError}</p> : null}

      <dl className="panel grid grid-cols-2 gap-px bg-[var(--border-soft)] lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="min-w-0 bg-[var(--surface)] p-4 sm:p-5">
            <dt className="text-[13px] text-[var(--muted)]">{stat.label}</dt>
            <dd className={`mt-1 text-lg font-semibold tabular-nums ${stat.late ? 'text-[var(--danger-text)]' : ''}`}>{stat.value}</dd>
            <dd className="mt-0.5 text-[12.5px] text-[var(--muted)]">{stat.detail}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <TenantDataCard key={tenant.id} tenant={tenant} />
        <div className="min-w-0 space-y-5">
          <section className="panel p-5 sm:p-6">
            <div className="flex flex-col gap-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">Alquiler actual</p>
                <h3 className="mt-1 text-xl font-bold">{currentDepartment?.name ?? 'Sin departamento asignado'}</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {activeContract
                    ? `Desde ${formatDate(activeContract.startDate)} · ${formatMoney(activeContract.monthlyAmount)} mensuales · previsto hasta ${formatDate(activeContract.endDate)}`
                    : 'El inquilino está disponible para una nueva asignación.'}
                </p>
                {activeContract && needsRenewal(activeContract) ? (
                  <p className="mt-2"><StatusPill tone={daysUntilExpiry(activeContract) < 0 ? 'late' : 'due'}>{expiryLabel(activeContract)}</StatusPill></p>
                ) : null}
              </div>
              <div className="grid w-full gap-3 sm:flex sm:w-auto sm:flex-wrap">
                {activeContract && currentDepartment ? (
                  <>
                    <button type="button" onClick={() => setShowRenewal(true)} className="min-h-11 bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]">Renovar contrato</button>
                    <Link to={`/departamentos/${currentDepartment.id}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-bold hover:border-[var(--primary)]">Ver departamento</Link>
                    <button type="button" onClick={() => { setExitDate(toDateInputValue()); setSaveError(null); setShowFinalize(true) }} className="min-h-11 bg-[var(--danger-bg)] px-4 text-sm font-bold text-[var(--danger-text)] hover:outline hover:outline-1 hover:outline-[var(--danger-border)]">Finalizar alquiler</button>
                  </>
                ) : (
                  <button type="button" onClick={openAssignment} disabled={!availableDepartments.length} className="min-h-11 bg-[var(--primary)] px-5 text-sm font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:bg-[var(--disabled)]">
                    {availableDepartments.length ? 'Asignar departamento' : 'No hay departamentos disponibles'}
                  </button>
                )}
              </div>
            </div>
          </section>
          <TenantPayments key={tenant.id} items={payments} />
          <TenantDocuments key={`documents-${tenant.id}`} state={documents} />
        </div>
      </div>

      <section>
        <div className="mb-3">
          <h3 className="text-lg font-bold">Historial de alquileres</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">Los contratos finalizados se conservan junto con sus pagos.</p>
        </div>
        <div className="space-y-3 md:hidden">
          {contracts.map((contract) => {
            const department = data?.departments.find((item) => item.id === contract.departmentId)
            return (
              <article key={contract.id} className="panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[var(--muted)]">Departamento</p>
                    <p className="mt-1 font-bold">{department?.name ?? contract.departmentId}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${contract.status === 'ACTIVO' ? 'bg-[var(--success-bg)] text-[var(--success-text)]' : 'bg-[var(--neutral-bg)] text-[var(--neutral-text)]'}`}>{contract.status}</span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--border-soft)] pt-4 text-sm">
                  <div><dt className="text-[11px] uppercase text-[var(--muted)]">Ingreso</dt><dd className="mt-1">{formatDate(contract.startDate)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-[var(--muted)]">Fin previsto</dt><dd className="mt-1">{formatDate(contract.endDate)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-[var(--muted)]">Salida real</dt><dd className="mt-1">{formatDate(contract.actualExitDate)}</dd></div>
                  <div><dt className="text-[11px] uppercase text-[var(--muted)]">Mensual</dt><dd className="mt-1 font-bold">{formatMoney(contract.monthlyAmount)}</dd></div>
                </dl>
              </article>
            )
          })}
          {!contracts.length ? <p className="panel p-6 text-center text-sm text-[var(--muted)]">Todavía no tiene contratos registrados.</p> : null}
        </div>
        <div className="hidden panel overflow-x-auto md:block">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="bg-[var(--sunk)] text-xs uppercase tracking-wide text-[var(--muted)]"><tr><th className="px-4 py-3 font-semibold">Departamento</th><th className="px-4 py-3 font-semibold">Ingreso</th><th className="px-4 py-3 font-semibold">Vencimiento previsto</th><th className="px-4 py-3 font-semibold">Salida real</th><th className="px-4 py-3 font-semibold">Mensual</th><th className="px-4 py-3 font-semibold">Estado</th></tr></thead>
            <tbody>
              {contracts.map((contract) => {
                const department = data?.departments.find((item) => item.id === contract.departmentId)
                return <tr key={contract.id} className="border-t border-[var(--border-soft)] even:bg-[var(--surface-elevated)]"><td className="px-4 py-3 font-bold">{department?.name ?? contract.departmentId}</td><td className="px-4 py-3">{formatDate(contract.startDate)}</td><td className="px-4 py-3">{formatDate(contract.endDate)}</td><td className="px-4 py-3">{formatDate(contract.actualExitDate)}</td><td className="px-4 py-3">{formatMoney(contract.monthlyAmount)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${contract.status === 'ACTIVO' ? 'bg-[var(--success-bg)] text-[var(--success-text)]' : 'bg-[var(--neutral-bg)] text-[var(--neutral-text)]'}`}>{contract.status}</span></td></tr>
              })}
              {!contracts.length ? <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">Todavía no tiene contratos registrados.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      {showAssignment ? (
        <ResponsiveSheet titleId="assign-title" onClose={() => setShowAssignment(false)}>
            <p className="text-xs font-bold uppercase text-[var(--muted)]">Nuevo contrato</p><h3 id="assign-title" className="mt-1 text-2xl font-bold">Asignar departamento</h3>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-bold">Departamento<select value={assignment.departmentId} onChange={(event) => setAssignment({ ...assignment, departmentId: event.target.value })} className="field-input mt-2"><option value="">Seleccionar</option>{availableDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-bold">Fecha de ingreso<input type="date" value={assignment.startDate} onChange={(event) => setAssignment({ ...assignment, startDate: event.target.value })} className="field-input mt-2" /></label><label className="block text-sm font-bold">Vencimiento previsto<input type="date" value={assignment.endDate} onChange={(event) => setAssignment({ ...assignment, endDate: event.target.value })} className="field-input mt-2" /></label></div>
              <label className="block text-sm font-bold">Alquiler mensual (Bs)<input type="number" min="1" step="1" value={assignment.monthlyAmount || ''} onChange={(event) => setAssignment({ ...assignment, monthlyAmount: Number(event.target.value) })} className="field-input mt-2" /></label>
              <label className="block text-sm font-bold">Observaciones<textarea rows={3} value={assignment.notes} onChange={(event) => setAssignment({ ...assignment, notes: event.target.value })} className="field-input mt-2 min-h-0 resize-y" /></label>
            </div>
            <p className="mt-4 rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning-text)]">Se crearán automáticamente las mensualidades desde el mes de ingreso hasta el vencimiento previsto.</p>
            {saveError ? <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
            <div className="mt-6 grid grid-cols-2 gap-3"><button type="button" disabled={saving} onClick={() => setShowAssignment(false)} className="min-h-11 border border-[var(--border)] font-bold">Cancelar</button><button type="button" disabled={saving} onClick={() => void submitAssignment()} className="min-h-11 bg-[var(--primary)] font-bold text-[var(--on-primary)] disabled:bg-[var(--disabled)]">{saving ? 'Asignando…' : 'Crear contrato'}</button></div>
        </ResponsiveSheet>
      ) : null}

      {showRenewal && activeContract ? (
        <RenewContractSheet contract={activeContract} onClose={() => setShowRenewal(false)} />
      ) : null}

      {showFinalize && activeContract ? (
        <ResponsiveSheet titleId="finalize-title" onClose={() => setShowFinalize(false)}>
            <p className="text-xs font-bold uppercase text-[var(--danger-text)]">Cerrar contrato</p><h3 id="finalize-title" className="mt-1 text-2xl font-bold">Finalizar alquiler</h3>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Se conservarán los pagos realizados y las deudas ya vencidas. Las mensualidades cuyo vencimiento sea posterior a la salida quedarán canceladas.</p>
            <label className="mt-5 block text-sm font-bold">Fecha real de salida<input type="date" min={activeContract.startDate} max={toDateInputValue()} value={exitDate} onChange={(event) => setExitDate(event.target.value)} className="field-input mt-2" /></label>
            {saveError ? <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
            <div className="mt-6 grid grid-cols-2 gap-3"><button type="button" disabled={saving} onClick={() => setShowFinalize(false)} className="min-h-11 border border-[var(--border)] font-bold">Volver</button><button type="button" disabled={saving} onClick={() => void submitFinalize()} className="min-h-11 bg-[var(--danger-text)] font-bold text-white disabled:bg-[var(--disabled)]">{saving ? 'Finalizando…' : 'Finalizar alquiler'}</button></div>
        </ResponsiveSheet>
      ) : null}
    </section>
  )
}
