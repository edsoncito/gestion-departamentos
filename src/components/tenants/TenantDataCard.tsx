import { type FormEvent, useState } from 'react'
import { useRentalData } from '../../context/RentalDataContext'
import type { Tenant, TenantInput } from '../../types/database'

const FIELDS: Array<{ key: keyof TenantInput; label: string; inputMode?: 'tel'; autoComplete: string }> = [
  { key: 'fullName', label: 'Nombre completo', autoComplete: 'off' },
  { key: 'documentId', label: 'Carné de identidad', autoComplete: 'off' },
  { key: 'phone', label: 'Teléfono', inputMode: 'tel', autoComplete: 'off' },
]

export function TenantDataCard({ tenant }: { tenant: Tenant }) {
  const { updateTenant } = useRentalData()
  const [form, setForm] = useState<TenantInput | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const startEditing = () => {
    setForm({ fullName: tenant.fullName, documentId: tenant.documentId, phone: tenant.phone })
    setSaveError(null)
    setSaved(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form) return
    const input = {
      fullName: form.fullName.trim(),
      documentId: form.documentId.trim(),
      phone: form.phone.trim(),
    }
    if (!input.fullName || !input.documentId || !input.phone) {
      setSaveError('Completá el nombre, el carné y el teléfono.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await updateTenant(tenant, input)
      setForm(null)
      setSaved(true)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudieron guardar los datos.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="tenant-data-title">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h3 id="tenant-data-title" className="text-base font-semibold">Datos personales</h3>
        {form ? null : (
          <button type="button" onClick={startEditing} className="min-h-10 border border-[var(--border)] px-4 text-sm font-semibold hover:border-[var(--primary)]">Editar</button>
        )}
      </div>
      {form ? (
        <form onSubmit={(event) => void submit(event)} className="mt-4">
          <div className="space-y-4">
            {FIELDS.map((field) => (
              <label key={field.key} className="block text-sm font-semibold">{field.label}
                <input
                  value={form[field.key]}
                  onChange={(event) => { setForm({ ...form, [field.key]: event.target.value }); setSaveError(null) }}
                  inputMode={field.inputMode}
                  autoComplete={field.autoComplete}
                  disabled={saving}
                  className="field-input mt-2 font-normal"
                />
              </label>
            ))}
          </div>
          {saveError ? <p role="alert" className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p> : null}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" disabled={saving} onClick={() => setForm(null)} className="min-h-11 border border-[var(--border)] text-sm font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="min-h-11 bg-[var(--primary)] text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:bg-[var(--disabled)]">{saving ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="mt-3 text-sm">
            {FIELDS.map((field) => (
              <div key={field.key} className="border-t border-[var(--border-soft)] py-3 first:border-t-0 last:pb-0">
                <dt className="text-[13px] text-[var(--muted)]">{field.label}</dt>
                <dd className="mt-0.5 break-words font-medium">{tenant[field.key] || '—'}</dd>
              </div>
            ))}
          </dl>
          <p role="status" className="text-[13px] font-medium text-[var(--success-text)]">{saved ? <span className="mt-3 block">✓ Datos guardados</span> : null}</p>
        </>
      )}
    </section>
  )
}
