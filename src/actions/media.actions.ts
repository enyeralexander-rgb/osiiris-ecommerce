'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { del } from '@vercel/blob'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface MediaItem {
  id: string
  name: string
  type: string
  url: string
  thumbnailUrl: string | null
  size: number | null
  width: number | null
  height: number | null
  alt: string | null
  folder: string
  createdAt: Date
  updatedAt: Date
}

export interface MediaPaginationResult {
  items: MediaItem[]
  total: number
  page: number
  totalPages: number
}

// Obtener todos los medios (Paginado)
export async function getMediaLibrary(
  folder?: string,
  page: number = 1,
  limit: number = 30
): Promise<ActionResult<MediaPaginationResult>> {
  try {
    const offset = (page - 1) * limit
    const conditions: string[] = ['1=1']
    const params: unknown[] = []
    let paramIdx = 1

    if (folder && folder !== 'all') {
      conditions.push(`folder = $${paramIdx++}`)
      params.push(folder)
    }

    params.push(limit, offset)
    const limitIdx = paramIdx++
    const offsetIdx = paramIdx++

    const whereClause = conditions.join(' AND ')

    const rows = await query<MediaItem>(
      `SELECT id, name, type, url, "thumbnailUrl", size, width, height, alt, folder, "createdAt", "updatedAt"
       FROM "MediaLibrary" 
       WHERE ${whereClause} 
       ORDER BY "createdAt" DESC 
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params
    )

    const totalResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM "MediaLibrary" WHERE ${whereClause}`,
      params.slice(0, -2) // exclude limit and offset
    )
    
    const total = parseInt(totalResult?.count ?? '0', 10)

    return { 
      success: true, 
      data: {
        items: rows,
        total,
        page,
        totalPages: Math.ceil(total / limit)
      }
    }
  } catch (error) {
    console.error('Error fetching media:', error)
    return { success: false, error: 'Error al cargar la biblioteca de medios' }
  }
}

// Obtener carpetas disponibles
export async function getMediaFolders(): Promise<ActionResult<string[]>> {
  try {
    const rows = await query<{ folder: string }>(
      `SELECT DISTINCT folder FROM "MediaLibrary" ORDER BY folder`
    )

    const folderNames = rows.map((r) => r.folder)
    const baseFolders = ['general', 'products', 'banners', 'homepage', 'categories']
    const allFolders = [...new Set([...baseFolders, ...folderNames])]

    return { success: true, data: allFolders }
  } catch (error) {
    console.error('Error fetching folders:', error)
    return { success: false, error: 'Error al cargar las carpetas' }
  }
}

// Agregar un nuevo medio
interface CreateMediaInput {
  name: string
  type: 'image' | 'video'
  url: string
  thumbnailUrl?: string
  size?: number
  width?: number
  height?: number
  alt?: string
  folder?: string
}

export async function createMedia(
  data: CreateMediaInput
): Promise<ActionResult<MediaItem>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const now = new Date()
    const folder = data.folder || 'general'
    const alt = data.alt || data.name

    try {
      const inserted = await query<{ id: string }>(
        `INSERT INTO "MediaLibrary" (id, name, type, url, "thumbnailUrl", size, width, height, alt, folder, "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
         RETURNING id`,
        [
          data.name,
          data.type,
          data.url,
          data.thumbnailUrl ?? null,
          data.size ?? null,
          data.width ?? null,
          data.height ?? null,
          alt,
          folder,
          now,
        ]
      )
      const id = inserted[0]?.id

      if (!id) {
        throw new Error('Error al crear el registro en DB')
      }

      const media = await queryOne<MediaItem>(
        `SELECT id, name, type, url, "thumbnailUrl", size, width, height, alt, folder, "createdAt", "updatedAt"
         FROM "MediaLibrary" WHERE id = $1`,
        [id]
      )

      revalidatePath('/admin/media')
      return { success: true, data: media! }
    } catch (dbError) {
      // ROLLBACK: Delete from Vercel Blob since DB insert failed
      console.error('SQL Error during createMedia, executing Blob Rollback:', dbError)
      try {
        await del(data.url)
        console.log(`Orphan blob deleted successfully: ${data.url}`)
      } catch (blobError) {
        console.error('FATAL: Could not delete orphan blob:', blobError)
      }
      return { success: false, error: 'Error al guardar el archivo en base de datos. Se ejecutó limpieza preventiva.' }
    }
  } catch (error) {
    console.error('Error creating media:', error)
    return { success: false, error: 'Error general al guardar el archivo' }
  }
}

// Actualizar un medio
export async function updateMedia(
  id: string,
  data: Partial<Pick<MediaItem, 'name' | 'alt' | 'folder'>>
): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const updates: string[] = []
    const params: unknown[] = []
    let i = 1

    if (data.name !== undefined) {
      updates.push(`name = $${i++}`)
      params.push(data.name)
    }
    if (data.alt !== undefined) {
      updates.push(`alt = $${i++}`)
      params.push(data.alt)
    }
    if (data.folder !== undefined) {
      updates.push(`folder = $${i++}`)
      params.push(data.folder)
    }

    if (updates.length === 0) {
      return { success: true }
    }

    updates.push('"updatedAt" = NOW()')
    params.push(id)

    await execute(
      `UPDATE "MediaLibrary" SET ${updates.join(', ')} WHERE id = $${i}`,
      params
    )

    revalidatePath('/admin/media')
    return { success: true }
  } catch (error) {
    console.error('Error updating media:', error)
    return { success: false, error: 'Error al actualizar el archivo' }
  }
}

// Eliminar un medio
export async function deleteMedia(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'Solo los administradores (ADMIN) pueden eliminar archivos.' }
    }

    const media = await queryOne<{ url: string | null }>(
      `SELECT url FROM "MediaLibrary" WHERE id = $1`,
      [id]
    )

    if (!media) {
      return { success: false, error: 'Archivo no encontrado' }
    }

    if (media.url) {
      const productsCount = await queryOne<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "Product" WHERE "mainImage" = $1`,
        [media.url]
      )
      const pCount = parseInt(productsCount?.count || '0', 10)
      if (pCount > 0) {
        return {
          success: false,
          error: `No se puede eliminar: Esta imagen es la principal de ${pCount} producto(s).`,
        }
      }

      const variantsCount = await queryOne<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "Variant" WHERE $1 = ANY("imageUrls")`,
        [media.url]
      )
      const vCount = parseInt(variantsCount?.count || '0', 10)
      if (vCount > 0) {
        return {
          success: false,
          error: `No se puede eliminar: Esta imagen se usa en ${vCount} variante(s) de productos.`,
        }
      }

      const categoriesCount = await queryOne<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "Category" WHERE "imageUrl" = $1`,
        [media.url]
      )
      const cCount = parseInt(categoriesCount?.count || '0', 10)
      if (cCount > 0) {
        return {
          success: false,
          error: `No se puede eliminar: Esta imagen se usa en ${cCount} categoría(s).`,
        }
      }

      const bannersCount = await queryOne<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "Banner" WHERE "imageUrl" = $1`,
        [media.url]
      )
      const bCount = parseInt(bannersCount?.count || '0', 10)
      if (bCount > 0) {
        return {
          success: false,
          error: `No se puede eliminar: Esta imagen se usa en ${bCount} banner(s).`,
        }
      }
    }

    if (media.url) {
      try {
        await del(media.url)
      } catch (e) {
        console.warn('Could not delete blob (might already be gone):', e)
      }
    }

    await execute(`DELETE FROM "MediaLibrary" WHERE id = $1`, [id])

    revalidatePath('/admin/media')
    return { success: true }
  } catch (error) {
    console.error('Error deleting media:', error)
    return { success: false, error: 'Error al eliminar el archivo' }
  }
}

export interface BulkMediaResult {
  success: boolean
  message: string
  successCount: number
  failedCount: number
  failedDetails?: { id: string; reason: string }[]
}

export async function deleteMultipleMedia(ids: string[]): Promise<BulkMediaResult> {
  const session = await auth()
  if (!session?.user || session.user.role !== 'ADMIN') {
    return { success: false, message: 'Solo los administradores (ADMIN) pueden eliminar archivos.', successCount: 0, failedCount: ids.length }
  }

  let successCount = 0
  const failedDetails: { id: string; reason: string }[] = []

  for (const id of ids) {
    const result = await deleteMedia(id)
    if (result.success) {
      successCount++
    } else {
      failedDetails.push({ id, reason: result.error || 'Error desconocido' })
    }
  }
  
  // Revalidate top-level media library
  revalidatePath('/admin/media')

  return {
    success: successCount > 0,
    message: `${successCount} archivos eliminados exitosamente. ${failedDetails.length} fallos por integridad referencial.`,
    successCount,
    failedCount: failedDetails.length,
    failedDetails
  }
}

export async function moveMultipleMedia(ids: string[], newFolder: string): Promise<BulkMediaResult> {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
    return { success: false, message: 'No autorizado', successCount: 0, failedCount: ids.length }
  }

  if (ids.length === 0) {
    return { success: false, message: 'Ningún archivo seleccionado', successCount: 0, failedCount: 0 }
  }

  try {
    await execute(
      `UPDATE "MediaLibrary" SET folder = $1, "updatedAt" = NOW() WHERE id = ANY($2)`,
      [newFolder, ids]
    )

    revalidatePath('/admin/media')

    return {
      success: true,
      message: `${ids.length} archivos movidos a la carpeta ${newFolder}`,
      successCount: ids.length,
      failedCount: 0
    }
  } catch (error) {
    console.error('Error moving media:', error)
    return {
      success: false,
      message: 'Fallo al mover archivos en la base de datos',
      successCount: 0,
      failedCount: ids.length
    }
  }
}
