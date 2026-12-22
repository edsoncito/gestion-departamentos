const MAX_SIZE = 25 * 1024 * 1024
const JPEG_QUALITY = 0.88

export function formatFileSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Valida el archivo y reduce las fotos grandes de la cámara sin perder legibilidad. */
export async function prepareUpload(file: File, options: { maxSide: number; allowPdf: boolean }) {
  if (file.size > MAX_SIZE) throw new Error('El archivo supera los 25 MB.')
  if (!file.size) throw new Error('El archivo está vacío.')
  if (file.type === 'application/pdf') {
    if (options.allowPdf) return { blob: file as Blob, extension: 'pdf' }
    throw new Error('Elegí una foto, no un PDF.')
  }
  if (!file.type.startsWith('image/')) {
    throw new Error(options.allowPdf ? 'Solo se admiten fotos o archivos PDF.' : 'Elegí una foto.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No se pudo leer la foto. Probá con una imagen JPG o PNG.')
  }
  const scale = Math.min(1, options.maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo preparar la foto.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  })
  if (!blob) throw new Error('No se pudo preparar la foto.')
  return { blob, extension: 'jpg' }
}
