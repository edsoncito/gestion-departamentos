import { useDriveImage, type TenantDocumentsState } from '../../hooks/useTenantDocuments'
import type { Tenant } from '../../types/database'
import { initials } from '../../utils/format'
import { FileButton } from '../ui/FileButton'

export function TenantAvatar({ documents, tenant }: { documents: TenantDocumentsState; tenant: Tenant }) {
  const photo = documents.documents?.find((item) => item.type === 'FOTO')
  const url = useDriveImage(photo)

  const face = url
    ? <img src={url} alt={`Foto de ${tenant.fullName}`} className="size-14 rounded-lg object-cover" />
    : <span aria-hidden="true" className="grid size-14 place-items-center rounded-lg bg-[var(--sunk)] text-lg font-semibold text-[var(--muted)]">{initials(tenant.fullName)}</span>

  if (!documents.documents) return <span className="shrink-0">{face}</span>

  return (
    <FileButton
      accept="image/*"
      label={photo ? 'Cambiar foto de perfil' : 'Agregar foto de perfil'}
      disabled={Boolean(documents.busy)}
      onSelect={(file) => void documents.upload('FOTO', file)}
      className="group relative shrink-0 rounded-lg"
    >
      {face}
      <span className="mt-1 block text-center text-xs font-medium text-[var(--primary)] group-hover:underline">
        {documents.busy === 'FOTO' ? 'Subiendo…' : photo ? 'Cambiar' : 'Agregar'}
      </span>
    </FileButton>
  )
}
