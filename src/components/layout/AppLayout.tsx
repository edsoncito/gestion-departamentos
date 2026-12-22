import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useGoogleSession } from '../../context/GoogleSessionContext'
import { useRentalData } from '../../context/RentalDataContext'
import { capitalize, initials, paymentState } from '../../utils/format'
import { Icon, type IconName } from '../ui/Icon'
import { ThemeToggle } from '../ui/ThemeToggle'

const navigation: Array<{ label: string; to: string; icon: IconName }> = [
  { label: 'Resumen', to: '/', icon: 'home' },
  { label: 'Departamentos', to: '/departamentos', icon: 'building' },
  { label: 'Inquilinos', to: '/inquilinos', icon: 'users' },
]

function todayText() {
  return capitalize(
    new Intl.DateTimeFormat('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()),
  )
}

export function AppLayout() {
  const { disconnect, user } = useGoogleSession()
  const { data, error, loading, refresh } = useRentalData()
  const lateCount = data?.payments.filter((payment) => paymentState(payment) === 'late').length ?? 0
  const [section = '', recordId] = useLocation().pathname.split('/').filter(Boolean)
  const sectionItem = navigation.find((item) => item.to === `/${section}`)
  const recordName = section === 'departamentos'
    ? data?.departments.find((item) => item.id === recordId)?.name
    : data?.tenants.find((item) => item.id === recordId)?.fullName
  const userName = user?.name ?? 'Cuenta de Google'

  const navClass = (isActive: boolean) =>
    `flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium ${
      isActive
        ? 'bg-[var(--accent-soft)] text-[var(--primary)]'
        : 'text-[var(--muted)] hover:bg-[var(--sunk)] hover:text-[var(--text)]'
    }`

  const badge = (to: string) =>
    to === '/departamentos' && lateCount ? (
      <span
        title={`${lateCount} mensualidades atrasadas`}
        className="ml-auto min-w-5 rounded-md bg-[var(--late)] px-1.5 text-center tabular-nums text-[11px] font-semibold leading-5 text-[var(--on-late)]"
      >
        {lateCount}
      </span>
    ) : null

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--text)] md:grid md:grid-cols-[208px_minmax(0,1fr)] md:items-start">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-[var(--border-soft)] bg-[var(--surface)] md:flex">
        <div className="flex h-13 shrink-0 items-center gap-2.5 border-b border-[var(--border-soft)] px-4">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--primary)] text-[11px] font-semibold text-[var(--on-primary)]">GA</span>
          <h1 className="truncate text-sm font-semibold">Alquileres</h1>
        </div>
        <nav aria-label="Navegación principal" className="flex flex-col gap-0.5 p-2.5">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => navClass(isActive)}>
              <Icon name={item.icon} size={17} />
              {item.label}
              {badge(item.to)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        <div className="sticky top-0 z-20 hidden h-13 items-center justify-between gap-6 border-b border-[var(--border-soft)] bg-[var(--surface)] px-6 md:flex">
          <nav aria-label="Ruta" className="flex min-w-0 items-center gap-2 text-[13.5px]">
            {recordId && sectionItem ? (
              <>
                <Link to={sectionItem.to} className="text-[var(--muted)] hover:text-[var(--text)]">{sectionItem.label}</Link>
                <span aria-hidden="true" className="text-[var(--muted)]">/</span>
                <span aria-current="page" className="truncate font-medium">{recordName ?? recordId}</span>
              </>
            ) : (
              <span aria-current="page" className="font-medium">{sectionItem?.label ?? 'Resumen'}</span>
            )}
          </nav>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-[13px] text-[var(--muted)] lg:inline">{todayText()}</span>
            <ThemeToggle />
            <span className="flex items-center gap-2 border-l border-[var(--border-soft)] pl-3 text-[13px]">
              {user?.picture ? (
                <img src={user.picture} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-[var(--sunk)] text-[11px] font-semibold">{initials(userName)}</span>
              )}
              <span className="max-w-40 truncate font-medium">{userName}</span>
            </span>
            <button type="button" onClick={disconnect} className="btn btn-secondary btn-sm">Salir</button>
          </div>
        </div>
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--border-soft)] bg-[var(--surface)] px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] md:hidden">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-[var(--primary)] text-xs font-semibold text-[var(--on-primary)]">GA</span>
            <h1 className="text-[15px] font-semibold">Alquileres</h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button type="button" onClick={disconnect} className="min-h-10 px-2 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--text)]">
              Salir
            </button>
          </div>
        </header>

        {error ? (
          <div className="border-b border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]">
            <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4">
              <span>{error}</span>
              <button type="button" onClick={() => void refresh()} className="shrink-0 font-bold underline">Reintentar</button>
            </div>
          </div>
        ) : null}

        {loading ? <div className="h-0.5 animate-pulse bg-[var(--primary)]" /> : null}

        <main className="mx-auto w-full max-w-[1360px] px-4 py-5 md:px-6 md:py-6">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Navegación móvil" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[var(--border-soft)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] md:hidden">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 px-1 pb-2.5 pt-3 text-[11.5px] font-semibold ${isActive ? 'text-[var(--primary)] shadow-[inset_0_2px_0_var(--primary)]' : 'text-[var(--muted)]'}`
            }
          >
            <Icon name={item.icon} size={22} />
            {item.label}
            {item.to === '/departamentos' && lateCount ? (
              <span className="absolute left-[calc(50%+6px)] top-1.5 min-w-[17px] rounded-md bg-[var(--late)] px-1 text-center tabular-nums text-[10px] font-semibold leading-[17px] text-[var(--on-late)]">{lateCount}</span>
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
