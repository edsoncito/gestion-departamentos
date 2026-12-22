import { useDriveImage, type TenantDocumentsState } from '../../hooks/useTenantDocuments'
import type { Tenant } from '../../types/database'
import { initials } from '../../utils/format'
import { FileButton } from '../ui/FileButton'

export function TenantAvatar({ documents, tenant }: { documents: TenantDocumentsState; tenant: Tenant }) {
  const photo = documents.documents?.find((item) => item.type === 'FOTO')
  const url = useDriveImage(photo)

  return (
    <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:gap-1">
      {url ? (
        <img src={url} alt={`Foto de ${tenant.fullName}`} className="size-20 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-[var(--accent-soft)] text-2xl font-semibold text-[var(--success-text)]">{initials(tenant.fullName)}</span>
      )}
      {documents.documents ? (
        <FileButton
          accept="image/*"
          label={photo ? 'Cambiar foto de perfil' : 'Agregar foto de perfil'}
          disabled={Boolean(documents.busy)}
          onSelect={(file) => void documents.upload('FOTO', file)}
          className="inline-flex min-h-9 items-center rounded-xl px-2 text-[13px] font-semibold text-[var(--primary)] hover:underline"
        >
          {documents.busy === 'FOTO' ? 'Subiendo…' : photo ? 'Cambiar foto' : 'Agregar foto'}
        </FileButton>
      ) : null}
    </div>
  )
}
