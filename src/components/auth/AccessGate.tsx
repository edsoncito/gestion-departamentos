import type { ReactNode } from 'react'
import { useGoogleSession } from '../../context/GoogleSessionContext'
import { ThemeToggle } from '../ui/ThemeToggle'

export function AccessGate({ children }: { children: ReactNode }) {
  const { accessToken, configured, connect, error, loading, ready } = useGoogleSession()

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--canvas)] px-5 pt-[env(safe-area-inset-top)] text-[var(--text)]">
        <p className="text-sm">Preparando acceso seguro…</p>
      </main>
    )
  }

  if (!configured || !accessToken) {
    return (
      <main className="relative grid min-h-screen place-items-center bg-[var(--canvas)] px-4 pb-10 pt-[calc(3rem+env(safe-area-inset-top))] text-[var(--text)] transition-colors">
        <div className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))]">
          <ThemeToggle />
        </div>

        <section className="panel w-full max-w-sm">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-soft)] px-6 py-4">
            <span className="grid size-8 place-items-center rounded-lg bg-[var(--primary)] text-xs font-semibold text-[var(--on-primary)]">GA</span>
            <p className="font-semibold">Gestión de alquileres</p>
          </div>

          <div className="p-6">
            <h1 className="text-lg font-semibold">
              {configured ? 'Ingresá con tu cuenta de Google' : 'Falta configurar Google Identity'}
            </h1>
            <p className="mt-1.5 text-[var(--muted)]">
              {configured
                ? 'La información se carga desde tu hoja privada y el acceso dura únicamente durante esta sesión.'
                : 'El sistema está preparado. Solo falta agregar el OAuth Client ID autorizado para este sitio.'}
            </p>

            {error ? (
              <p role="alert" className="mt-5 rounded-xl bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]">{error}</p>
            ) : null}

            <button
              type="button"
              onClick={connect}
              disabled={!configured || loading}
              className="btn btn-primary mt-5 w-full"
            >
              {loading ? 'Conectando…' : 'Continuar con Google'}
            </button>

            {!configured ? (
              <p className="mt-4 text-xs leading-5 text-[var(--muted)]">
                Variable pendiente: <code className="rounded-md bg-[var(--neutral-bg)] px-1.5 py-0.5">VITE_GOOGLE_CLIENT_ID</code>
              </p>
            ) : null}

            <p className="mt-5 border-t border-[var(--border-soft)] pt-4 text-[12.5px] leading-5 text-[var(--muted)]">
              No se guardan contraseñas ni tokens en este dispositivo. Google Sheets conserva los permisos reales sobre los datos.
            </p>
          </div>
        </section>
      </main>
    )
  }

  return children
}
