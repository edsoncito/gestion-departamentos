import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DepartmentEditorModal } from '../../components/departments/DepartmentEditorModal'
import { Icon } from '../../components/ui/Icon'
import { PageHeader } from '../../components/ui/PageHeader'
import { PaymentCell } from '../../components/ui/PaymentStrip'
import { cellLabel, findPayment } from '../../components/ui/paymentStripUtils'
import { StatusPill } from '../../components/ui/StatusPill'
import { useRentalData } from '../../context/RentalDataContext'
import type { Department, DepartmentInput } from '../../types/database'
import { summarizeDepartment } from '../../utils/departments'
import { formatDate, formatMoney, formatMonthShort, lastPeriods } from '../../utils/format'

const EMPTY_DEPARTMENT: DepartmentInput = {
  name: '',
  address: '',
  description: '',
  status: 'ACTIVO',
}

type Filter = 'todos' | 'ocupados' | 'disponibles' | 'fuera'

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'ocupados', label: 'Ocupados' },
  { id: 'disponibles', label: 'Disponibles' },
  { id: 'fuera', label: 'Fuera de servicio' },
]

export function DepartmentsPage() {
  const { createDepartment, data, departmentViews } = useRentalData()
  const [showEditor, setShowEditor] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('todos')
  const periods = lastPeriods(12)

  const matches = (occupied: boolean, department: Department, id: Filter) =>
    id === 'todos'
    || (id === 'ocupados' && occupied)
    || (id === 'disponibles' && !occupied && department.status === 'ACTIVO')
    || (id === 'fuera' && department.status !== 'ACTIVO')

  const normalizedQuery = query.trim().toLowerCase()
  const visible = departmentViews.filter((department) =>
    matches(Boolean(department.contract), department, filter)
    && [department.name, department.address, department.tenant?.fullName ?? '']
      .some((value) => value.toLowerCase().includes(normalizedQuery)))

  return (
    <section className="space-y-5">
      <PageHeader
        title="Departamentos"
        actions={(
          <button type="button" onClick={() => setShowEditor(true)} className="btn btn-primary">
            <Icon name="plus" size={16} />
            Nuevo departamento
          </button>
        )}
      />

      <div className="panel">
        <div className="flex flex-col-reverse gap-x-6 border-b border-[var(--border-soft)] px-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-5 overflow-x-auto" role="group" aria-label="Filtrar departamentos">
            {FILTERS.map((item) => (
              <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className="tab">
                {item.label}
                <span className="tabular-nums text-xs text-[var(--muted)]">
                  {departmentViews.filter((department) => matches(Boolean(department.contract), department, item.id)).length}
                </span>
              </button>
            ))}
          </div>
          <input type="search" aria-label="Buscar departamento" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, dirección o inquilino" className="field-input mt-3 md:my-2 md:max-w-72" />
        </div>
        {visible.length ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Departamento</th>
                <th>Inquilino</th>
                <th className="num">Mensual</th>
                <th>Contrato hasta</th>
                <th className="hidden @min-[860px]:table-cell">Pagos, {formatMonthShort(periods[0])} {periods[0].slice(2, 4)} a {formatMonthShort(periods[11])} {periods[11].slice(2, 4)}</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((department) => {
                const { payments, status } = summarizeDepartment(department, data)
                return (
                  <tr key={department.id}>
                    <td className="cell-wide">
                      <Link to={`/departamentos/${department.id}`} className="font-medium hover:underline">{department.name}</Link>
                      <span className="block text-[12.5px] text-[var(--muted)]">{department.address || 'Sin dirección'}</span>
                    </td>
                    <td data-label="Inquilino">{department.tenant ? <Link to={`/inquilinos/${department.tenant.id}`} className="hover:underline">{department.tenant.fullName}</Link> : <span className="text-[var(--muted)]">Sin inquilino</span>}</td>
                    <td data-label="Mensual" className="num">{department.contract ? formatMoney(department.contract.monthlyAmount) : '—'}</td>
                    <td data-label="Contrato hasta">{formatDate(department.contract?.endDate ?? null)}</td>
                    <td data-label="Últimos 12 meses" className="@max-[640px]:order-last @max-[640px]:col-span-2 @min-[640px]:@max-[860px]:hidden @min-[860px]:w-56">
                      <span className="grid grid-cols-12 gap-[2px] @max-[640px]:mt-1">
                        {periods.map((period) => (
                          <PaymentCell key={period} compact label={cellLabel(department.name, period)} payment={findPayment(payments, period)} />
                        ))}
                      </span>
                    </td>
                    <td data-label="Estado"><StatusPill tone={status.tone}>{status.label}</StatusPill></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <p className="p-6 text-[var(--muted)]">
            {departmentViews.length ? 'Ningún departamento coincide con la búsqueda.' : 'Todavía no hay departamentos registrados.'}
          </p>
        )}
      </div>

      {showEditor ? (
        <DepartmentEditorModal
          eyebrow="Nuevo inmueble"
          title="Crear departamento"
          initialValue={EMPTY_DEPARTMENT}
          onClose={() => setShowEditor(false)}
          onSubmit={async (input) => {
            await createDepartment(input)
            setShowEditor(false)
          }}
        />
      ) : null}
    </section>
  )
}
