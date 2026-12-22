import { GOOGLE_CLIENT_ID } from '../../config/google'
import type { DocumentType, Tenant, TenantDocument } from '../../types/database'

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files'
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const FOLDER_MIME = 'application/vnd.google-apps.folder'
const ROOT_FOLDER_NAME = 'Alquileres'
const FILE_FIELDS = 'id,name,mimeType,size,createdTime,webViewLink,appProperties'

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  FOTO: 'Foto',
  CARNET_ANVERSO: 'Carnet anverso',
  CARNET_REVERSO: 'Carnet reverso',
  CONTRATO: 'Contrato',
  OTRO: 'Documento',
}

interface DriveFile {
  id: string
  name: string
  mimeType: string
  size?: string
  createdTime: string
  webViewLink?: string
  appProperties?: Record<string, string>
}

function driveErrorMessage(status: number, details: string) {
  if (status === 401) return 'La sesión de Google venció. Volvé a ingresar.'
  if (/accessNotConfigured|SERVICE_DISABLED/.test(details)) {
    return `Falta activar Google Drive API en el proyecto ${GOOGLE_CLIENT_ID.split('-')[0]} de Google Cloud. Si la activaste recién, esperá unos minutos.`
  }
  if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(details)) {
    return 'Falta autorizar el acceso a Google Drive.'
  }
  if (/storageQuotaExceeded/.test(details)) return 'Tu Google Drive no tiene espacio disponible.'
  if (status === 404) return 'El archivo ya no está en Google Drive.'
  return `Google Drive no pudo completar la operación (error ${status}). Volvé a intentar.`
}

async function driveFetch(accessToken: string, url: string, init?: RequestInit) {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${accessToken}`, ...init?.headers },
    })
  } catch {
    throw new Error('No se pudo conectar con Google Drive. Revisá tu conexión.')
  }
  if (!response.ok) throw new Error(driveErrorMessage(response.status, await response.text()))
  return response
}

function quote(value: string) {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function hasProperty(key: string, value: string) {
  return `appProperties has { key=${quote(key)} and value=${quote(value)} }`
}

async function listFiles(accessToken: string, query: string) {
  const files: DriveFile[] = []
  let pageToken = ''
  do {
    const params = new URLSearchParams({
      q: `${query} and trashed = false`,
      fields: `nextPageToken,files(${FILE_FIELDS})`,
      orderBy: 'createdTime desc',
      pageSize: '100',
    })
    if (pageToken) params.set('pageToken', pageToken)
    const response = await driveFetch(accessToken, `${DRIVE_API}?${params}`)
    const page = (await response.json()) as { files?: DriveFile[]; nextPageToken?: string }
    files.push(...(page.files ?? []))
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  return files
}

async function ensureFolder(
  accessToken: string,
  name: string,
  appProperties: Record<string, string>,
  parentId?: string,
) {
  const query = [
    `mimeType = ${quote(FOLDER_MIME)}`,
    ...Object.entries(appProperties).map(([key, value]) => hasProperty(key, value)),
  ].join(' and ')
  const [existing] = await listFiles(accessToken, query)
  if (existing) return existing.id

  const response = await driveFetch(accessToken, `${DRIVE_API}?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: FOLDER_MIME,
      appProperties,
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  })
  return ((await response.json()) as { id: string }).id
}

// Drive puede tardar en listar una carpeta recién creada: se recuerda durante la sesión para no duplicarla.
const folderCache = new Map<string, Promise<string>>()

function cachedFolder(key: string, load: () => Promise<string>) {
  const cached = folderCache.get(key)
  if (cached) return cached
  const pending = load()
  folderCache.set(key, pending)
  pending.catch(() => folderCache.delete(key))
  return pending
}

function tenantFolder(accessToken: string, tenant: Tenant) {
  return cachedFolder(tenant.id, async () => {
    const rootId = await cachedFolder('root', () =>
      ensureFolder(accessToken, ROOT_FOLDER_NAME, { kind: 'root' }))
    return ensureFolder(
      accessToken,
      `${tenant.id} · ${tenant.fullName}`,
      { kind: 'tenant', tenantId: tenant.id },
      rootId,
    )
  })
}

function toDocument(file: DriveFile): TenantDocument {
  return {
    id: file.id,
    name: file.name,
    type: (file.appProperties?.docType ?? 'OTRO') as DocumentType,
    mimeType: file.mimeType,
    size: Number(file.size ?? 0),
    createdAt: file.createdTime,
    link: file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
  }
}

export async function listTenantDocuments(accessToken: string, tenantId: string) {
  const files = await listFiles(
    accessToken,
    `${hasProperty('kind', 'document')} and ${hasProperty('tenantId', tenantId)}`,
  )
  return files.map(toDocument)
}

export async function uploadTenantDocument(
  accessToken: string,
  tenant: Tenant,
  type: DocumentType,
  file: Blob,
  name: string,
) {
  try {
    const folderId = await tenantFolder(accessToken, tenant)
    const session = await driveFetch(
      accessToken,
      `${DRIVE_UPLOAD}?uploadType=resumable&fields=${FILE_FIELDS}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': file.type,
          'X-Upload-Content-Length': String(file.size),
        },
        body: JSON.stringify({
          name,
          parents: [folderId],
          appProperties: { kind: 'document', tenantId: tenant.id, docType: type },
        }),
      },
    )
    const uploadUrl = session.headers.get('Location')
    if (!uploadUrl) throw new Error('Google Drive no aceptó la subida. Volvé a intentar.')
    const response = await driveFetch(accessToken, uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    })
    return toDocument((await response.json()) as DriveFile)
  } catch (error) {
    folderCache.clear()
    throw error
  }
}

/** Mueve el archivo a la papelera de Drive, desde donde se puede recuperar. */
export async function trashDocument(accessToken: string, documentId: string) {
  await driveFetch(accessToken, `${DRIVE_API}/${encodeURIComponent(documentId)}?fields=id`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  })
}

export async function downloadDocument(accessToken: string, documentId: string) {
  const response = await driveFetch(
    accessToken,
    `${DRIVE_API}/${encodeURIComponent(documentId)}?alt=media`,
  )
  return response.blob()
}
