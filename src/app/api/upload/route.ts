import { put } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'

export const maxDuration = 60;

const ROLE_FOLDER_ALLOWLIST: Record<string, string[]> = {
  ADMIN: ['uploads', 'products', 'banners', 'categories', 'avatars', 'homepage', 'media'],
  STAFF: ['uploads', 'products', 'categories', 'avatars', 'media'],
  USER:  ['uploads', 'avatars'],
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Token validation
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error('Critical Error: BLOB_READ_WRITE_TOKEN is missing in environment.')
    return NextResponse.json(
      { error: 'Configuración de Storage del Servidor Ausente' },
      { status: 500 }
    )
  }

  // 2. Authentication
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json(
      { error: 'Sesión no válida o expirada. No autenticado' },
      { status: 401 }
    )
  }

  try {
    // 3. Receive multipart/form-data
    const formData = await request.formData()
    const file = formData.get('file') as File
    const folder = formData.get('folder') as string || 'uploads'

    const allowedFolders = ROLE_FOLDER_ALLOWLIST[session.user.role ?? 'USER'] ?? []
    if (!allowedFolders.includes(folder)) {
      return NextResponse.json({ error: 'Carpeta no permitida' }, { status: 403 })
    }

    if (!file) {
      return NextResponse.json(
        { error: 'No se procesó ningún archivo en la petición' },
        { status: 400 }
      )
    }

    // MIME Validation
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    const allowedVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime']
    const allowedMimeTypes = [...allowedImageTypes, ...allowedVideoTypes]
    if (!allowedMimeTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Tipo de archivo no permitido. Solo se admite JPG, PNG, WEBP, GIF, MP4, WEBM y MOV.' },
        { status: 400 }
      )
    }

    // Size Validation: imágenes 10MB, videos 100MB
    const isVideo = allowedVideoTypes.includes(file.type)
    const MAX_SIZE = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024
    if (file.size > MAX_SIZE) {
      const limitLabel = isVideo ? '100MB' : '10MB'
      return NextResponse.json(
        { error: `El archivo excede el límite de ${limitLabel} permitido.` },
        { status: 400 }
      )
    }

    // 4. File sanitization (Slugifier)
    const originalName = file.name
    const parts = originalName.split('.')
    const extension = parts.pop()?.toLowerCase() || 'bin'
    
    // Generar prefijo empresarial osiiris-[folder]-[timestamp]-[uuid-short]
    const uuidShort = crypto.randomUUID().slice(0, 8)
    const safeName = `osiiris-${folder}-${Date.now()}-${uuidShort}.${extension}`
    const path = `uploads/${folder}/${safeName}`

    // 5. Server-side Vercel execution (Bypasses Client CORS!)
    const blob = await put(path, file, { 
      access: 'public',
      multipart: true // Helps with files >4MB conceptually, though Vercel handles it automatically
    })

    return NextResponse.json(blob)
  } catch (error) {
    console.error('Server-side Upload Error:', error)
    return NextResponse.json(
      { error: 'Error al procesar la subida del archivo' },
      { status: 500 }
    )
  }
}
