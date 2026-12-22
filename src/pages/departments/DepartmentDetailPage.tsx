import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { RenewContractSheet } from '../../components/contracts/RenewContractSheet'
import { DepartmentEditorModal } from '../../components/departments/DepartmentEditorModal'
import { ContractStatusPill } from '../../components/ui/ContractStatusPill'
import { PageHeader } from '../../components/ui/PageHeader'
import { PaymentStatus as PaymentStatusPill } from '../../components/ui/PaymentStatus'
import { PaymentCell, StripHeader, StripLegend } from '../../components/ui/PaymentStrip'
import { cellLabel, findPayment } from '../../components/ui/paymentStripUtils'
import { ResponsiveSheet } from '../../components/ui/ResponsiveSheet'
import { StatStrip } from '../../components/ui/StatStrip'
import { StatusPill } from '../../components/ui/StatusPill'
import { useRentalData } from '../../context/RentalDataContext'
import type { Payment, PaymentMethod, PaymentStatus } from '../../types/database'
import { summarizeDepartment } from '../../utils/departments'
import {
  PAYMENT_METHODS,
  capitalize,
  formatDate,
  formatMoney,
  formatPeriod,
  isPeriodDue,
  lastPeriods,
  toDateInputValue,
} from '../../utils/format'

type EditorMode = 'register' | 'edit'

export function DepartmentDetailPage() {
  const { departmentId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data, departmentViews, savePayment, updateDepartment } = useRentalData()
  const department = departmentViews.find((item) => item.id === departmentId)
  const departmentContracts = data?.contracts.filter(
    (contract) => contract.departmentId === departmentId,
  ) ?? []
  const departmentContractIds = new Set(departmentContracts.map((contract) => contract.id))
  const payments = data?.payments.filter((payment) => departmentContractIds.has(payment.contractId)) ?? []
  const duePendingPayments = payments
    .filter((payment) => payment.status === 'PENDIENTE' && isPeriodDue(payment.period))
    .sort((left, right) => left.period.localeCompare(right.period))
  const visiblePayments = [...payments].sort((left, right) =>
    right.period.localeCompare(left.period),
  )
  const contractHistory = [...departmentContracts]
    .sort((left, right) => right.startDate.localeCompare(left.startDate))

  const stripPeriods = lastPeriods(12)
  const [showEditor, setShowEditor] = useState(false)
  const [showRenewal, setShowRenewal] = useState(false)
  const [showDepartmentEditor, setShowDepartmentEditor] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>('register')
  const [selectedPaymentId, setSelectedPaymentId] = useState('')
  const [paidAmount, setPaidAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(toDateInputValue())
  const [method, setMethod] = useState<Exclude<PaymentMethod, ''>>('QR')
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PAGADO')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const selectedPayment = payments.find((payment) => payment.id === selectedPaymentId)

  const preparePayment = (payment: Payment, mode: EditorMode) => {
    setEditorMode(mode)
    setSelectedPaymentId(payment.id)
    setPaidAmount(String(payment.paidAmount ?? payment.expectedAmount))
    setPaymentDate(payment.paidAt ?? toDateInputValue())
    setMethod(payment.method || 'QR')
    setPaymentStatus(mode === 'register' ? 'PAGADO' : payment.status)
    setNotes(payment.notes)
    setSaveError(null)
    setShowEditor(true)
  }

  const openRegisterPayment = (payment = duePendingPayments[0]) => {
    if (payment) preparePayment(payment, 'register')
  }

  const selectPendingPayment = (paymentId: string) => {
    const payment = duePendingPayments.find((item) => item.id === paymentId)
    if (!payment) return
    setSelectedPaymentId(payment.id)
    setPaidAmount(String(payment.expectedAmount))
    setNotes(payment.notes)
  }

  const closeEditor = () => {
    if (saving) return
    setShowEditor(false)
    setSaveError(null)
  }

  const requestedPaymentId = searchParams.get('pago')
  useEffect(() => {
    if (!requestedPaymentId || !data) return
    const requested = data.payments.find((payment) => payment.id === requestedPaymentId)
    if (requested) {
      setEditorMode(requested.status === 'PAGADO' ? 'edit' : 'register')
      setSelectedPaymentId(requested.id)
      setPaidAmount(String(requested.paidAmount ?? requested.expectedAmount))
      setPaymentDate(requested.paidAt ?? toDateInputValue())
      setMethod(requested.method || 'QR')
      setPaymentStatus('PAGADO')
      setNotes(requested.notes)
      setSaveError(null)
      setShowEditor(true)
    }
    setSearchParams({}, { replace: true })
  }, [data, requestedPaymentId, setSearchParams])

  const submitPayment = async () => {
    if (!selectedPayment) return

    const numericAmount = Number(paidAmount)
    if (paymentStatus === 'PAGADO' && (!paymentDate || numericAmount <= 0)) {
      setSaveError('Ingresá una fecha y un monto pagado mayor a cero.')
      return
    }

    setSaving(true)
    setSaveError(null)
    try {
      await savePayment(selectedPayment, {
        paidAmount: paymentStatus === 'PAGADO' ? numericAmount : null,
        paidAt: paymentStatus === 'PAGADO' ? paymentDate : null,
        method: paymentStatus === 'PAGADO' ? method : '',
        status: paymentStatus,
        notes: notes.trim(),
      })
      setShowEditor(false)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar el pago.')
    } finally {
      setSaving(false)
    }
  }

  if (!department) {
    return (
      <section className="py-16 text-center">
        <h2 className="text-2xl font-bold">Departamento no encontrado</h2>
        <Link
          to="/departamentos"
          className="mt-5 inline-block font-bold text-[var(--primary)] hover:underline"
        >
          Volver
        </Link>
      </section>
    )
  }

  const summary = summarizeDepartment(department, data)

  return (
    <section className="space-y-5">
      <PageHeader
        back={{ label: 'Departamentos', to: '/departamentos' }}
        title={department.name}
        meta={(
          <>
            <StatusPill tone={summary.status.tone}>{summary.status.label}</StatusPill>
            <span>{department.address || 'Sin dirección registrada'}</span>
          </>
        )}
        actions={(
          <>
            <button type="button" onClick={() => setShowDepartmentEditor(true)} className="btn btn-secondary">Editar</button>
            {duePendingPayments.length ? <button type="button" onClick={() => openRegisterPayment()} className="btn btn-primary">Registrar pago</button> : null}
          </>
        )}
      />

      <StatStrip
        stats={[
          {
            label: 'Por cobrar hasta hoy',
            value: formatMoney(summary.pendingAmount),
            alert: summary.overdueCount > 0,
            detail: summary.pendingCount
              ? `${summary.pendingCount} mensualidad${summary.pendingCount === 1 ? '' : 'es'}${summary.overdueCount ? `, ${summary.overdueCount} atrasada${summary.overdueCount === 1 ? '' : 's'}` : ''}`
              : 'Sin pagos pendientes',
          },
          { label: 'Alquiler mensual', value: department.contract ? formatMoney(department.contract.monthlyAmount) : '—', detail: 'Vence el último día del mes' },
          { label: 'Último pago', value: formatDate(summary.lastPaid?.paidAt ?? null), detail: summary.lastPaid ? capitalize(formatPeriod(summary.lastPaid.period)) : 'Aún no hay pagos' },
          { label: 'Contrato hasta', value: formatDate(department.contract?.endDate ?? null), detail: department.contract ? `Desde ${formatDate(department.contract.startDate)}` : 'Sin contrato activo' },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5 max-xl:order-last">
          <section className="panel" aria-labelledby="calendar-title">
            <div className="panel-header">
              <h3 id="calendar-title" className="panel-title">Últimos 12 meses</h3>
              <StripLegend />
            </div>
            <div className="grid grid-cols-12 gap-[3px] p-4">
              <StripHeader periods={stripPeriods} />
              {stripPeriods.map((period) => (
                <PaymentCell
                  key={period}
                  label={cellLabel(department.name, period)}
                  payment={findPayment(payments, period)}
                  onSelect={(payment) => preparePayment(payment, payment.status === 'PAGADO' ? 'edit' : 'register')}
                />
              ))}
            </div>
          </section>

          <section className="panel" aria-labelledby="payments-title">
            <div className="panel-header"><h3 id="payments-title" className="panel-title">Pagos</h3></div>
            {visiblePayments.length ? (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead><tr><th>Periodo</th><th className="@max-[820px]:hidden">Inquilino</th><th className="num">Esperado</th><th className="num">Pagado</th><th>Fecha</th><th className="@max-[740px]:hidden">Método</th><th>Estado</th><th><span className="sr-only">Acción</span></th></tr></thead>
                  <tbody>
                    {visiblePayments.map((payment) => {
                      const paymentContract = departmentContracts.find((contract) => contract.id === payment.contractId)
                      const paymentTenant = data?.tenants.find((tenant) => tenant.id === paymentContract?.tenantId)
                      const unpaid = payment.status === 'PAGADO' ? '' : '@max-[640px]:hidden'
                      return (
                        <tr key={payment.id}>
                          <td className="cell-wide">
                            <span className="whitespace-nowrap font-medium">{capitalize(formatPeriod(payment.period))}</span>
                            {payment.notes ? <span className="block max-w-56 truncate text-[12.5px] text-[var(--muted)]" title={payment.notes}>{payment.notes}</span> : null}
                          </td>
                          <td className="@max-[820px]:hidden">{paymentTenant?.fullName ?? '—'}</td>
                          <td data-label="Esperado" className="num">{formatMoney(payment.expectedAmount)}</td>
                          <td data-label="Pagado" className={`num ${unpaid}`}>{payment.paidAmount == null ? '—' : formatMoney(payment.paidAmount)}</td>
                          <td data-label="Fecha" className={`whitespace-nowrap ${unpaid}`}>{formatDate(payment.paidAt)}</td>
                          <td data-label="Método" className={`@min-[640px]:@max-[740px]:hidden ${unpaid}`}>{PAYMENT_METHODS[payment.method] ?? payment.method}</td>
                          <td data-label="Estado"><PaymentStatusPill payment={payment} /></td>
                          <td className="num">
                            {payment.status === 'PAGADO' ? (
                              <button type="button" onClick={() => preparePayment(payment, 'edit')} className="btn btn-secondary btn-sm">Editar</button>
                            ) : payment.status === 'PENDIENTE' && isPeriodDue(payment.period) ? (
                              <button type="button" onClick={() => openRegisterPayment(payment)} className="btn btn-secondary btn-sm">Registrar</button>
                            ) : null}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="p-5 text-[var(--muted)]">Sin pagos registrados.</p>}
          </section>

          <section className="panel" aria-labelledby="history-title">
            <div className="panel-header"><h3 id="history-title" className="panel-title">Historial de contratos</h3></div>
            {contractHistory.length ? (
              <table className="data-table">
                <thead><tr><th>Inquilino</th><th>Ingreso</th><th>Vencimiento</th><th>Salida real</th><th>Estado</th></tr></thead>
                <tbody>
                  {contractHistory.map((contract) => (
                    <tr key={contract.id}>
                      <td className="cell-wide"><Link to={`/inquilinos/${contract.tenantId}`} className="font-medium hover:underline">{data?.tenants.find((item) => item.id === contract.tenantId)?.fullName ?? contract.tenantId}</Link></td>
                      <td data-label="Ingreso">{formatDate(contract.startDate)}</td>
                      <td data-label="Vencimiento">{formatDate(contract.endDate)}</td>
                      <td data-label="Salida real">{formatDate(contract.actualExitDate)}</td>
                      <td data-label="Estado"><ContractStatusPill contract={contract} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="p-5 text-[var(--muted)]">Sin contratos registrados.</p>}
          </section>
        </div>

        <div className="space-y-5 max-xl:grid max-xl:gap-5 max-xl:space-y-0 md:max-xl:grid-cols-2">
          <section className="panel" aria-labelledby="contract-title">
            <div className="panel-header"><h3 id="contract-title" className="panel-title">Contrato actual</h3>{department.contract ? <ContractStatusPill contract={department.contract} /> : null}</div>
            {department.contract ? (
              <div className="p-4">
                <p className="eyebrow">Inquilino</p>
                <Link to={`/inquilinos/${department.contract.tenantId}`} className="link">{department.tenant?.fullName ?? department.contract.tenantId}</Link>
                <p className="eyebrow mt-3">Teléfono</p>
                <p>{department.tenant?.phone || '—'}</p>
                <button type="button" onClick={() => setShowRenewal(true)} className="btn btn-secondary mt-4 w-full">Renovar contrato</button>
              </div>
            ) : <p className="p-4 text-[var(--muted)]">Sin inquilino. Asigná el departamento desde el perfil de un inquilino.</p>}
          </section>
          <section className="panel" aria-labelledby="property-title">
            <div className="panel-header"><h3 id="property-title" className="panel-title">Inmueble</h3></div>
            <div className="p-4">
              <p className="eyebrow">Código</p>
              <p>{department.id}</p>
              <p className="eyebrow mt-3">Estado</p>
              <p>{department.status === 'ACTIVO' ? 'Activo' : department.status === 'MANTENIMIENTO' ? 'En mantenimiento' : 'Inactivo'}</p>
              <p className="eyebrow mt-3">Descripción</p>
              <p className="whitespace-pre-line">{department.description || 'Sin descripción'}</p>
            </div>
          </section>
        </div>
      </div>

      {showEditor && selectedPayment ? (
        <ResponsiveSheet titleId="payment-title" onClose={closeEditor}>
            <p className="eyebrow">
              {editorMode === 'register' ? 'Registrar pago' : 'Editar pago'}
            </p>
            <h3 id="payment-title" className="text-lg font-semibold">
              {capitalize(formatPeriod(selectedPayment.period))}
            </h3>

            {editorMode === 'register' ? (
              <label className="mt-5 block text-[13px] font-medium">
                Mensualidad
                <select
                  value={selectedPayment.id}
                  onChange={(event) => selectPendingPayment(event.target.value)}
                  className="field-input mt-1"
                >
                  {duePendingPayments.map((payment) => (
                    <option key={payment.id} value={payment.id}>
                      {capitalize(formatPeriod(payment.period))} · {formatMoney(payment.expectedAmount)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="mt-5 block text-[13px] font-medium">
                Estado
                <select
                  value={paymentStatus}
                  onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus)}
                  className="field-input mt-1"
                >
                  <option value="PAGADO">Pagado</option>
                  <option value="PENDIENTE">Pendiente</option>
                </select>
              </label>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-[13px] font-medium">
                Monto pagado
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paidAmount}
                  onChange={(event) => setPaidAmount(event.target.value)}
                  disabled={paymentStatus === 'PENDIENTE'}
                  className="field-input mt-1"
                />
              </label>
              <label className="block text-[13px] font-medium">
                Fecha de pago
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  disabled={paymentStatus === 'PENDIENTE'}
                  className="field-input mt-1"
                />
              </label>
            </div>

            <label className="mt-4 block text-[13px] font-medium">
              Método
              <select
                value={method}
                onChange={(event) => setMethod(event.target.value as Exclude<PaymentMethod, ''>)}
                disabled={paymentStatus === 'PENDIENTE'}
                className="field-input mt-1"
              >
                <option value="QR">QR</option>
                <option value="EFECTIVO">Efectivo</option>
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="OTRO">Otro</option>
              </select>
            </label>

            <label className="mt-4 block text-[13px] font-medium">
              Observaciones
              <textarea
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Opcional"
                className="field-input mt-1 min-h-0 resize-y"
              />
            </label>

            {paymentStatus === 'PENDIENTE' ? (
              <p className="mt-4 rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs leading-5 text-[var(--warning-text)]">
                Al guardar como pendiente se quitarán el monto, la fecha y el método registrados.
              </p>
            ) : null}

            {saveError ? (
              <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={closeEditor}
                className="btn btn-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitPayment()}
                className="btn btn-primary"
              >
                {saving ? 'Guardando…' : editorMode === 'register' ? 'Registrar pago' : 'Guardar cambios'}
              </button>
            </div>
        </ResponsiveSheet>
      ) : null}

      {showRenewal && department.contract ? (
        <RenewContractSheet contract={department.contract} onClose={() => setShowRenewal(false)} />
      ) : null}

      {showDepartmentEditor ? (
        <DepartmentEditorModal
          eyebrow={department.id}
          title="Editar departamento"
          hasActiveContract={Boolean(department.contract)}
          initialValue={{
            name: department.name,
            address: department.address,
            description: department.description,
            status: department.status,
          }}
          onClose={() => setShowDepartmentEditor(false)}
          onSubmit={async (input) => {
            await updateDepartment(department, input)
            setShowDepartmentEditor(false)
          }}
        />
      ) : null}
    </section>
  )
}
