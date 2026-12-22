import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { RenewContractSheet } from '../../components/contracts/RenewContractSheet'
import { TenantAvatar } from '../../components/tenants/TenantAvatar'
import { TenantDataCard } from '../../components/tenants/TenantDataCard'
import { TenantDocuments } from '../../components/tenants/TenantDocuments'
import { TenantPayments } from '../../components/tenants/TenantPayments'
import { ContractStatusPill } from '../../components/ui/ContractStatusPill'
import { PageHeader } from '../../components/ui/PageHeader'
import { ResponsiveSheet } from '../../components/ui/ResponsiveSheet'
import { StatStrip } from '../../components/ui/StatStrip'
import { StatusPill } from '../../components/ui/StatusPill'
import { Tabs } from '../../components/ui/Tabs'
import { useRentalData } from '../../context/RentalDataContext'
import { useTenantDocuments } from '../../hooks/useTenantDocuments'
import type { ContractInput } from '../../types/database'
import { formatDate, formatMoney, paymentState, toDateInputValue } from '../../utils/format'

const TAB_IDS = ['general', 'pagos', 'contratos', 'documentos'] as const

function defaultEndDate() {
  const today = new Date()
  const year = today.getMonth() === 11 && today.getDate() === 31
    ? today.getFullYear() + 1
    : today.getFullYear()
  return `${year}-12-31`
}

export function TenantDetailPage() {
  const { tenantId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TAB_IDS.find((id) => id === searchParams.get('ver')) ?? 'general'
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
    <section className="space-y-5">
      <PageHeader
        back={{ label: 'Inquilinos', to: '/inquilinos' }}
        leading={<TenantAvatar key={tenant.id} documents={documents} tenant={tenant} />}
        title={tenant.fullName}
        meta={(
          <>
            <StatusPill tone={activeContract ? 'paid' : 'neutral'}>{activeContract ? 'Alquilando' : 'Sin alquiler activo'}</StatusPill>
            {currentDepartment ? <Link to={`/departamentos/${currentDepartment.id}`} className="hover:text-[var(--text)] hover:underline">{currentDepartment.name}</Link> : null}
            <span>{tenant.id}</span>
          </>
        )}
        actions={(
          <>
            {phoneHref ? <a href={`tel:${phoneHref}`} className="btn btn-secondary">Llamar</a> : null}
            {activeContract ? (
              <button type="button" onClick={() => setShowRenewal(true)} className="btn btn-primary">Renovar contrato</button>
            ) : (
              <button type="button" onClick={openAssignment} disabled={!availableDepartments.length} className="btn btn-primary">{availableDepartments.length ? 'Asignar departamento' : 'Sin departamentos libres'}</button>
            )}
          </>
        )}
      />

      {documents.photoError ? <p role="alert" className="rounded-lg bg-[var(--danger-bg)] px-3 py-2 text-[var(--danger-text)]">{documents.photoError}</p> : null}

      <StatStrip
        stats={[
          { label: 'Debe hasta hoy', value: formatMoney(debt), alert: lateCount > 0, detail: pending.length ? `${pending.length} mensualidad${pending.length === 1 ? '' : 'es'}${lateCount ? `, ${lateCount} atrasada${lateCount === 1 ? '' : 's'}` : ''}` : 'Está al día' },
          { label: 'Total pagado', value: formatMoney(totalPaid), detail: `${paid.length} pago${paid.length === 1 ? '' : 's'}` },
          { label: 'Último pago', value: formatDate(lastPaidAt), detail: lastPaidAt ? 'Fecha real de pago' : 'Aún no hay pagos' },
          { label: 'Inquilino desde', value: formatDate(firstContract?.startDate ?? null), detail: `${contracts.length} contrato${contracts.length === 1 ? '' : 's'}` },
        ]}
      />

      <Tabs
        label="Secciones del perfil"
        current={tab}
        onChange={(id) => setSearchParams(id === 'general' ? {} : { ver: id }, { replace: true })}
        tabs={[
          { id: 'general', label: 'General' },
          { id: 'pagos', label: 'Pagos', count: payments.length },
          { id: 'contratos', label: 'Contratos', count: contracts.length },
          { id: 'documentos', label: 'Documentos', count: documents.documents?.filter((item) => item.type !== 'FOTO').length },
        ]}
      >
        {tab === 'general' ? (
          <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
            <TenantDataCard key={tenant.id} tenant={tenant} />
            <div className="min-w-0 space-y-5">
              <section className="panel" aria-labelledby="rental-title">
                <div className="panel-header">
                  <h3 id="rental-title" className="panel-title">Alquiler actual</h3>
                  {activeContract ? <ContractStatusPill contract={activeContract} /> : null}
                </div>
                {activeContract ? (
                  <div className="flex flex-wrap items-end justify-between gap-4 p-4">
                    <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                      <div><dt className="eyebrow">Departamento</dt><dd><Link to={`/departamentos/${activeContract.departmentId}`} className="link">{currentDepartment?.name ?? activeContract.departmentId}</Link></dd></div>
                      <div><dt className="eyebrow">Mensual</dt><dd className="tabular-nums">{formatMoney(activeContract.monthlyAmount)}</dd></div>
                      <div><dt className="eyebrow">Ingreso</dt><dd>{formatDate(activeContract.startDate)}</dd></div>
                      <div><dt className="eyebrow">Vencimiento</dt><dd>{formatDate(activeContract.endDate)}</dd></div>
                    </dl>
                    <button type="button" onClick={() => { setExitDate(toDateInputValue()); setSaveError(null); setShowFinalize(true) }} className="btn btn-danger btn-sm max-sm:w-full">Finalizar alquiler</button>
                  </div>
                ) : <p className="p-4 text-[var(--muted)]">No tiene un departamento asignado.</p>}
              </section>
              <TenantPayments title="Pagos recientes" items={payments.slice(0, 5)} total={payments.length} onShowAll={() => setSearchParams({ ver: 'pagos' }, { replace: true })} />
            </div>
          </div>
        ) : tab === 'pagos' ? (
          <TenantPayments title="Pagos de todos sus contratos" items={payments} total={payments.length} />
        ) : tab === 'documentos' ? (
          <TenantDocuments key={tenant.id} state={documents} />
        ) : (
          <section className="panel" aria-labelledby="contracts-title">
            <div className="panel-header"><h3 id="contracts-title" className="panel-title">Historial de contratos</h3></div>
            {contracts.length ? (
              <table className="data-table">
                <thead><tr><th>Departamento</th><th>Ingreso</th><th>Vencimiento</th><th>Salida real</th><th className="num">Mensual</th><th>Estado</th></tr></thead>
                <tbody>
                  {contracts.map((contract) => (
                    <tr key={contract.id}>
                      <td className="cell-wide">
                        <Link to={`/departamentos/${contract.departmentId}`} className="font-medium hover:underline">{data?.departments.find((item) => item.id === contract.departmentId)?.name ?? contract.departmentId}</Link>
                        {contract.notes ? <span className="block whitespace-pre-line text-[12.5px] text-[var(--muted)]">{contract.notes}</span> : null}
                      </td>
                      <td data-label="Ingreso" className="whitespace-nowrap">{formatDate(contract.startDate)}</td>
                      <td data-label="Vencimiento" className="whitespace-nowrap">{formatDate(contract.endDate)}</td>
                      <td data-label="Salida real" className="whitespace-nowrap">{formatDate(contract.actualExitDate)}</td>
                      <td data-label="Mensual" className="num">{formatMoney(contract.monthlyAmount)}</td>
                      <td data-label="Estado"><ContractStatusPill contract={contract} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="p-5 text-[var(--muted)]">Todavía no tiene contratos registrados.</p>}
          </section>
        )}
      </Tabs>

      {showAssignment ? (
        <ResponsiveSheet titleId="assign-title" onClose={() => setShowAssignment(false)}>
            <p className="eyebrow">Nuevo contrato</p><h3 id="assign-title" className="text-lg font-semibold">Asignar departamento</h3>
            <div className="mt-5 space-y-3">
              <label className="block text-[13px] font-medium">Departamento<select value={assignment.departmentId} onChange={(event) => setAssignment({ ...assignment, departmentId: event.target.value })} className="field-input mt-1"><option value="">Seleccionar</option>{availableDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-[13px] font-medium">Fecha de ingreso<input type="date" value={assignment.startDate} onChange={(event) => setAssignment({ ...assignment, startDate: event.target.value })} className="field-input mt-1" /></label><label className="block text-[13px] font-medium">Vencimiento previsto<input type="date" value={assignment.endDate} onChange={(event) => setAssignment({ ...assignment, endDate: event.target.value })} className="field-input mt-1" /></label></div>
              <label className="block text-[13px] font-medium">Alquiler mensual (Bs)<input type="number" min="1" step="1" value={assignment.monthlyAmount || ''} onChange={(event) => setAssignment({ ...assignment, monthlyAmount: Number(event.target.value) })} className="field-input mt-1" /></label>
              <label className="block text-[13px] font-medium">Observaciones<textarea rows={3} value={assignment.notes} onChange={(event) => setAssignment({ ...assignment, notes: event.target.value })} className="field-input mt-1 min-h-0 resize-y" /></label>
            </div>
            <p className="mt-4 rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning-text)]">Se crearán automáticamente las mensualidades desde el mes de ingreso hasta el vencimiento previsto.</p>
            {saveError ? <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end"><button type="button" disabled={saving} onClick={() => setShowAssignment(false)} className="btn btn-secondary">Cancelar</button><button type="button" disabled={saving} onClick={() => void submitAssignment()} className="btn btn-primary">{saving ? 'Asignando…' : 'Crear contrato'}</button></div>
        </ResponsiveSheet>
      ) : null}

      {showRenewal && activeContract ? (
        <RenewContractSheet contract={activeContract} onClose={() => setShowRenewal(false)} />
      ) : null}

      {showFinalize && activeContract ? (
        <ResponsiveSheet titleId="finalize-title" onClose={() => setShowFinalize(false)}>
            <p className="eyebrow">Cerrar contrato</p><h3 id="finalize-title" className="text-lg font-semibold">Finalizar alquiler</h3>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Se conservarán los pagos realizados y las deudas ya vencidas. Las mensualidades cuyo vencimiento sea posterior a la salida quedarán canceladas.</p>
            <label className="mt-5 block text-[13px] font-medium">Fecha real de salida<input type="date" min={activeContract.startDate} max={toDateInputValue()} value={exitDate} onChange={(event) => setExitDate(event.target.value)} className="field-input mt-1" /></label>
            {saveError ? <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end"><button type="button" disabled={saving} onClick={() => setShowFinalize(false)} className="btn btn-secondary">Volver</button><button type="button" disabled={saving} onClick={() => void submitFinalize()} className="btn btn-danger">{saving ? 'Finalizando…' : 'Finalizar alquiler'}</button></div>
        </ResponsiveSheet>
      ) : null}
    </section>
  )
}
