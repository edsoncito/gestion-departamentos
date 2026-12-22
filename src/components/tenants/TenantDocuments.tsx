import { useState } from 'react'
import { useGoogleSession } from '../../context/GoogleSessionContext'
import { useDriveImage, type TenantDocumentsState } from '../../hooks/useTenantDocuments'
import type { DocumentType, TenantDocument } from '../../types/database'
import { formatFileSize } from '../../utils/files'
import { formatDate, toDateInputValue } from '../../utils/format'
import { FileButton } from '../ui/FileButton'

const ACCEPT = 'image/*,application/pdf'
const UPLOAD_CLASS = 'inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold hover:border-[var(--primary)]'

function useDocumentLink() {
  const { user } = useGoogleSession()
  return (document: TenantDocument) => {
    const url = new URL(document.link)
    // Abre el archivo con la misma cuenta aunque haya varias sesiones de Google en el navegador.
    if (user) url.searchParams.set('authuser', user.email)
    return url.toString()
  }
}

function RemoveButton({ document, state }: { document: TenantDocument; state: TenantDocumentsState }) {
  const [confirming, setConfirming] = useState(false)
  const removing = state.busy === document.id
  if (!confirming && !removing) {
    return <button type="button" disabled={Boolean(state.busy)} onClick={() => setConfirming(true)} aria-label={`Eliminar ${document.name}`} className="min-h-10 px-2 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--danger-text)]">Eliminar</button>
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" disabled={removing} onClick={() => void state.remove(document).finally(() => setConfirming(false))} className="min-h-10 bg-[var(--danger-bg)] px-3 text-[13px] font-semibold text-[var(--danger-text)]">{removing ? 'Eliminando…' : 'Sí, eliminar'}</button>
      {removing ? null : <button type="button" onClick={() => setConfirming(false)} className="min-h-10 px-2 text-[13px] font-semibold text-[var(--muted)]">No</button>}
    </span>
  )
}

function CardSide({ state, title, type }: { state: TenantDocumentsState; title: string; type: DocumentType }) {
  const linkOf = useDocumentLink()
  const document = state.documents?.find((item) => item.type === type)
  const url = useDriveImage(document)
  const uploading = state.busy === type

  return (
    <div className="min-w-0">
      <p className="text-[13px] font-medium text-[var(--muted)]">{title}</p>
      {document ? (
        <a href={linkOf(document)} target="_blank" rel="noreferrer" aria-label={`Abrir carnet, ${title.toLowerCase()}`} className="mt-2 grid aspect-[1.586] place-items-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--sunk)] text-sm font-semibold hover:border-[var(--primary)]">
          {url ? <img src={url} alt="" className="size-full object-contain" /> : document.mimeType === 'application/pdf' ? 'Abrir PDF' : 'Abrir foto'}
        </a>
      ) : (
        <FileButton
          accept={ACCEPT}
          label={`Subir carnet, ${title.toLowerCase()}`}
          disabled={Boolean(state.busy)}
          onSelect={(file) => void state.upload(type, file)}
          className="mt-2 grid aspect-[1.586] place-items-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--canvas)] text-sm font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
        >
          {uploading ? 'Subiendo…' : 'Subir foto o PDF'}
        </FileButton>
      )}
      {document ? (
        <div className="mt-1 flex flex-wrap items-center">
          <FileButton accept={ACCEPT} label={`Reemplazar carnet, ${title.toLowerCase()}`} disabled={Boolean(state.busy)} onSelect={(file) => void state.upload(type, file)} className="inline-flex min-h-10 items-center rounded-xl pr-2 text-[13px] font-semibold text-[var(--primary)] hover:underline">
            {uploading ? 'Subiendo…' : 'Reemplazar'}
          </FileButton>
          <RemoveButton document={document} state={state} />
        </div>
      ) : null}
    </div>
  )
}

function DocumentList({ action, empty, state, title, type }: { action: string; empty: string; state: TenantDocumentsState; title: string; type: DocumentType }) {
  const linkOf = useDocumentLink()
  const documents = state.documents?.filter((item) => item.type === type) ?? []

  return (
    <div className="border-t border-[var(--border-soft)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">{title}</h4>
        <FileButton accept={ACCEPT} label={action} disabled={Boolean(state.busy)} onSelect={(file) => void state.upload(type, file)} className={UPLOAD_CLASS}>
          {state.busy === type ? 'Subiendo…' : action}
        </FileButton>
      </div>
      {documents.map((document) => (
        <div key={document.id} className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1 basis-48">
            <a href={linkOf(document)} target="_blank" rel="noreferrer" className="block break-words text-sm font-semibold text-[var(--primary)] hover:underline">{document.name}</a>
            <p className="text-[13px] text-[var(--muted)]">Subido el {formatDate(toDateInputValue(new Date(document.createdAt)))} · {formatFileSize(document.size)}</p>
          </div>
          <RemoveButton document={document} state={state} />
        </div>
      ))}
      {!documents.length ? <p className="mt-2 text-[13px] text-[var(--muted)]">{empty}</p> : null}
    </div>
  )
}

export function TenantDocuments({ state }: { state: TenantDocumentsState }) {
  const { connect, loading } = useGoogleSession()

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="tenant-documents-title">
      <h3 id="tenant-documents-title" className="text-base font-semibold">Documentos</h3>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">Se guardan privados en tu Google Drive, en la carpeta Alquileres.</p>
      {state.error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          <span className="min-w-0 flex-1 basis-60">{state.error}</span>
          {state.documents ? null : <button type="button" onClick={state.reload} className="min-h-10 px-2 font-semibold hover:underline">Reintentar</button>}
        </div>
      ) : null}
      {!state.authorized ? (
        <div className="mt-4">
          <p className="text-sm">Para subir fotos y documentos, autorizá a la aplicación a guardar archivos en tu Drive. Solo podrá ver los que ella misma cree.</p>
          <button type="button" disabled={loading} onClick={connect} className="mt-4 min-h-11 bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:bg-[var(--disabled)]">{loading ? 'Conectando…' : 'Autorizar Google Drive'}</button>
        </div>
      ) : state.documents ? (
        <div className="mt-5 space-y-5">
          <div>
            <h4 className="text-sm font-semibold">Carnet de identidad</h4>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <CardSide state={state} title="Anverso" type="CARNET_ANVERSO" />
              <CardSide state={state} title="Reverso" type="CARNET_REVERSO" />
            </div>
          </div>
          <DocumentList state={state} type="CONTRATO" title="Contratos firmados" action="Subir contrato" empty="Todavía no subiste ningún contrato." />
          <DocumentList state={state} type="OTRO" title="Otros documentos" action="Subir documento" empty="Recibos, garantías o cualquier otro archivo." />
        </div>
      ) : state.error ? null : (
        <p className="mt-4 text-sm text-[var(--muted)]">Buscando documentos…</p>
      )}
    </section>
  )
}
