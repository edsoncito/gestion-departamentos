import { useState } from 'react'
import type { DepartmentInput } from '../../types/database'
import { ResponsiveSheet } from '../ui/ResponsiveSheet'

interface DepartmentEditorModalProps {
  eyebrow: string
  hasActiveContract?: boolean
  initialValue: DepartmentInput
  onClose: () => void
  onSubmit: (input: DepartmentInput) => Promise<void>
  title: string
}

export function DepartmentEditorModal({
  eyebrow,
  hasActiveContract = false,
  initialValue,
  onClose,
  onSubmit,
  title,
}: DepartmentEditorModalProps) {
  const [form, setForm] = useState(initialValue)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const submit = async () => {
    if (!form.name.trim()) {
      setSaveError('Ingresá un nombre para el departamento.')
      return
    }

    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit({
        name: form.name.trim(),
        address: form.address.trim(),
        description: form.description.trim(),
        status: form.status,
      })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar el departamento.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveSheet titleId="department-editor-title" onClose={onClose}>
        <p className="eyebrow">{eyebrow}</p>
        <h3 id="department-editor-title" className="text-lg font-semibold">{title}</h3>

        <div className="mt-5 space-y-3">
          <label className="block text-[13px] font-medium">
            Nombre
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              autoFocus
              placeholder="Ej. Departamento 3"
              className="field-input mt-1"
            />
          </label>
          <label className="block text-[13px] font-medium">
            Dirección
            <input
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
              placeholder="Opcional"
              className="field-input mt-1"
            />
          </label>
          <label className="block text-[13px] font-medium">
            Descripción
            <textarea
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Opcional"
              className="field-input mt-1 min-h-0 resize-y"
            />
          </label>
          <label className="block text-[13px] font-medium">
            Estado
            <select
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value as DepartmentInput['status'] })}
              disabled={hasActiveContract}
              className="field-input mt-1"
            >
              <option value="ACTIVO">Activo</option>
              <option value="MANTENIMIENTO">En mantenimiento</option>
              <option value="INACTIVO">Inactivo</option>
            </select>
          </label>
        </div>

        {hasActiveContract ? (
          <p className="mt-4 rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs leading-5 text-[var(--warning-text)]">
            El departamento tiene un alquiler activo. Finalizalo antes de cambiar su estado.
          </p>
        ) : null}
        {saveError ? (
          <p className="mt-4 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">{saveError}</p>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="btn btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit()}
            className="btn btn-primary"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
    </ResponsiveSheet>
  )
}
