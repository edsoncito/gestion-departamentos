import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { PageHeader } from '../../components/ui/PageHeader'
import { ResponsiveSheet } from '../../components/ui/ResponsiveSheet'
import { StatusPill } from '../../components/ui/StatusPill'
import { useRentalData } from '../../context/RentalDataContext'
import type { TenantInput } from '../../types/database'
import { formatMoney, paymentState } from '../../utils/format'

const EMPTY_TENANT: TenantInput = { fullName: '', documentId: '', phone: '' }

export function TenantsPage() {
  const { createTenant, data } = useRentalData()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [showEditor, setShowEditor] = useState(false)
  const [form, setForm] = useState<TenantInput>(EMPTY_TENANT)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const tenants = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return [...(data?.tenants ?? [])]
      .filter((tenant) => !normalizedQuery || [tenant.fullName, tenant.documentId, tenant.phone]
        .some((value) => value.toLowerCase().includes(normalizedQuery)))
      .sort((left, right) => left.fullName.localeCompare(right.fullName))
  }, [data, query])

  const submitTenant = async () => {
    if (!form.fullName.trim() || !form.documentId.trim() || !form.phone.trim()) {
      setSaveError('Completá el nombre, el carné y el teléfono.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const tenantId = await createTenant({
        fullName: form.fullName.trim(),
        documentId: form.documentId.trim(),
        phone: form.phone.trim(),
      })
      setForm(EMPTY_TENANT)
      setShowEditor(false)
      navigate(`/inquilinos/${tenantId}`)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo crear el inquilino.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Inquilinos"
        actions={(
          <button type="button" onClick={() => { setForm(EMPTY_TENANT); setSaveError(null); setShowEditor(true) }} className="btn btn-primary">
            <Icon name="plus" size={16} />
            Nuevo inquilino
          </button>
        )}
      />

      <div className="panel">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[var(--border-soft)] px-4 py-2">
          <input type="search" aria-label="Buscar inquilino" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, carné o teléfono" className="field-input md:max-w-72" />
          <p className="text-[13px] text-[var(--muted)]">{tenants.length} inquilino{tenants.length === 1 ? '' : 's'}</p>
        </div>
        {tenants.length ? (
          <table className="data-table">
            <thead><tr><th>Nombre</th><th>Carné</th><th>Teléfono</th><th>Departamento</th><th className="num">Deuda</th><th>Estado</th></tr></thead>
            <tbody>
              {tenants.map((tenant) => {
                const contracts = data?.contracts.filter((contract) => contract.tenantId === tenant.id) ?? []
                const activeContract = contracts.find((contract) => contract.status === 'ACTIVO')
                const department = data?.departments.find((item) => item.id === activeContract?.departmentId)
                const pending = data?.payments.filter((payment) =>
                  contracts.some((contract) => contract.id === payment.contractId)
                  && ['late', 'due'].includes(paymentState(payment))) ?? []
                const late = pending.some((payment) => paymentState(payment) === 'late')
                return (
                  <tr key={tenant.id}>
                    <td className="cell-wide"><Link to={`/inquilinos/${tenant.id}`} className="font-medium hover:underline">{tenant.fullName}</Link></td>
                    <td data-label="Carné">{tenant.documentId}</td>
                    <td data-label="Teléfono">{tenant.phone}</td>
                    <td data-label="Departamento">{department ? <Link to={`/departamentos/${department.id}`} className="hover:underline">{department.name}</Link> : <span className="text-[var(--muted)]">Sin asignar</span>}</td>
                    <td data-label="Deuda" className={`num ${late ? 'font-medium text-[var(--danger-text)]' : ''}`}>{formatMoney(pending.reduce((total, payment) => total + payment.expectedAmount, 0))}</td>
                    <td data-label="Estado"><StatusPill tone={activeContract ? 'paid' : 'neutral'}>{activeContract ? 'Alquilando' : 'Inactivo'}</StatusPill></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <p className="p-6 text-[var(--muted)]">No se encontraron inquilinos.</p>}
      </div>

      {showEditor ? (
        <ResponsiveSheet titleId="new-tenant-title" onClose={() => setShowEditor(false)}>
            <p className="eyebrow">Nuevo registro</p>
            <h3 id="new-tenant-title" className="text-lg font-semibold">Agregar inquilino</h3>
            <div className="mt-5 space-y-3">
              <label className="block text-[13px] font-medium">Nombre completo
                <input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} autoFocus className="field-input mt-1" />
              </label>
              <label className="block text-[13px] font-medium">Carné de identidad
                <input value={form.documentId} onChange={(event) => setForm({ ...form, documentId: event.target.value })} inputMode="numeric" className="field-input mt-1" />
              </label>
              <label className="block text-[13px] font-medium">Teléfono
                <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} inputMode="tel" className="field-input mt-1" />
              </label>
            </div>
            {saveError ? <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button type="button" disabled={saving} onClick={() => setShowEditor(false)} className="btn btn-secondary">Cancelar</button>
              <button type="button" disabled={saving} onClick={() => void submitTenant()} className="btn btn-primary">{saving ? 'Guardando…' : 'Guardar'}</button>
            </div>
        </ResponsiveSheet>
      ) : null}
    </section>
  )
}
