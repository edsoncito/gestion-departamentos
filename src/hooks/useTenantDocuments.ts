import { useCallback, useEffect, useState } from 'react'
import { useGoogleSession } from '../context/GoogleSessionContext'
import {
  DOCUMENT_LABELS,
  downloadDocument,
  listTenantDocuments,
  trashDocument,
  uploadTenantDocument,
} from '../services/google/driveClient'
import type { DocumentType, Tenant, TenantDocument } from '../types/database'
import { prepareUpload } from '../utils/files'

/** Tipos de los que se conserva un solo archivo: el nuevo reemplaza al anterior. */
const SINGLE_TYPES: DocumentType[] = ['FOTO', 'CARNET_ANVERSO', 'CARNET_REVERSO']

function message(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la operación.'
}

export interface TenantDocumentsState {
  authorized: boolean
  busy: string | null
  documents: TenantDocument[] | null
  error: string | null
  photoError: string | null
  reload: () => void
  remove: (document: TenantDocument) => Promise<void>
  upload: (type: DocumentType, file: File) => Promise<void>
}

export function useTenantDocuments(tenant: Tenant | undefined): TenantDocumentsState {
  const { accessToken, driveAuthorized } = useGoogleSession()
  const tenantId = tenant?.id
  const [loaded, setLoaded] = useState<{ tenantId: string; documents: TenantDocument[] } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!accessToken || !driveAuthorized || !tenantId) return
    let active = true
    listTenantDocuments(accessToken, tenantId)
      .then((documents) => {
        if (!active) return
        setLoaded({ tenantId, documents })
        setError(null)
      })
      .catch((loadError) => {
        if (active) setError(message(loadError))
      })
    return () => {
      active = false
    }
  }, [accessToken, attempt, driveAuthorized, tenantId])

  const documents = loaded && loaded.tenantId === tenantId ? loaded.documents : null

  const change = useCallback((id: string, update: (current: TenantDocument[]) => TenantDocument[]) => {
    setLoaded((current) => (
      current?.tenantId === id ? { tenantId: id, documents: update(current.documents) } : current
    ))
  }, [])

  const upload = async (type: DocumentType, file: File) => {
    if (!accessToken || !tenant || !documents || busy) return
    setBusy(type)
    setError(null)
    setPhotoError(null)
    try {
      const { blob, extension } = await prepareUpload(file, {
        maxSide: type === 'FOTO' ? 800 : 2400,
        allowPdf: type !== 'FOTO',
      })
      const baseName = type === 'OTRO'
        ? file.name.replace(/\.[^.]+$/, '') || DOCUMENT_LABELS.OTRO
        : `${DOCUMENT_LABELS[type]} - ${tenant.fullName}`
      const created = await uploadTenantDocument(accessToken, tenant, type, blob, `${baseName}.${extension}`)
      const replaced = SINGLE_TYPES.includes(type) ? documents.filter((item) => item.type === type) : []
      change(tenant.id, (current) => [
        created,
        ...current.filter((item) => !replaced.some((old) => old.id === item.id)),
      ])
      // El anterior se descarta solo cuando el nuevo ya está guardado.
      await Promise.all(replaced.map((item) => trashDocument(accessToken, item.id)))
    } catch (uploadError) {
      if (type === 'FOTO') setPhotoError(message(uploadError))
      else setError(message(uploadError))
    } finally {
      setBusy(null)
    }
  }

  const remove = async (document: TenantDocument) => {
    if (!accessToken || !tenant || busy) return
    setBusy(document.id)
    setError(null)
    try {
      await trashDocument(accessToken, document.id)
      change(tenant.id, (current) => current.filter((item) => item.id !== document.id))
    } catch (removeError) {
      setError(message(removeError))
    } finally {
      setBusy(null)
    }
  }

  return {
    authorized: driveAuthorized,
    busy,
    documents,
    error,
    photoError,
    reload: () => { setError(null); setAttempt((value) => value + 1) },
    remove,
    upload,
  }
}

/** Descarga la imagen privada con la sesión activa y devuelve una dirección local para mostrarla. */
export function useDriveImage(document: TenantDocument | undefined) {
  const { accessToken } = useGoogleSession()
  const [image, setImage] = useState<{ id: string; url: string } | null>(null)
  const imageId = document?.mimeType.startsWith('image/') ? document.id : undefined

  useEffect(() => {
    if (!accessToken || !imageId) return
    let active = true
    let url = ''
    downloadDocument(accessToken, imageId)
      .then((blob) => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setImage({ id: imageId, url })
      })
      .catch(() => undefined)
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [accessToken, imageId])

  return image && image.id === imageId ? image.url : null
}
