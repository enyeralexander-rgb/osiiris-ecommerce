'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

export interface SizeGuideData {
  id: string
  categoryId: string | null
  name: string
  description?: string | null
  sizes?: unknown
  measurements?: unknown
  imageUrl: string | null
  isDefault: boolean
  isActive: boolean // alias for isDefault (UI convention)
  category?: { id: string; name: string }
}

export async function getSizeGuides(): Promise<ActionResult<SizeGuideData[]>> {
  try {
    const guides = await query<{
      id: string
      categoryId: string | null
      name: string
      content: unknown
      imageUrl: string | null
      isDefault: boolean
      category_id: string | null
      category_name: string | null
    }>(
      `SELECT sg.id, sg."categoryId", sg.name, sg.content, sg."imageUrl", sg."isDefault",
              c.id as category_id, c.name as category_name
       FROM "SizeGuide" sg
       LEFT JOIN "Category" c ON c.id = sg."categoryId"
       ORDER BY sg.name ASC`
    )

    const data: SizeGuideData[] = guides.map((g) => {
      const content = (g.content as { sizes?: unknown; measurements?: unknown; description?: string }) || {}
      return {
        id: g.id,
        categoryId: g.categoryId,
        name: g.name,
        description: content.description ?? null,
        sizes: content.sizes,
        measurements: content.measurements,
        imageUrl: g.imageUrl,
        isDefault: g.isDefault,
        isActive: g.isDefault,
        category: g.category_id ? { id: g.category_id, name: g.category_name || '' } : undefined,
      }
    })

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching size guides:', error)
    return { success: false, error: 'Error al cargar las guías de tallas' }
  }
}

export async function getSizeGuideByCategory(categoryId: string): Promise<ActionResult<SizeGuideData | null>> {
  try {
    const guide = await queryOne<{
      id: string
      categoryId: string | null
      name: string
      content: unknown
      imageUrl: string | null
      isDefault: boolean
      category_id: string | null
      category_name: string | null
    }>(
      `SELECT sg.id, sg."categoryId", sg.name, sg.content, sg."imageUrl", sg."isDefault",
              c.id as category_id, c.name as category_name
       FROM "SizeGuide" sg
       LEFT JOIN "Category" c ON c.id = sg."categoryId"
       WHERE sg."categoryId" = $1 AND sg."isDefault" = true
       LIMIT 1`,
      [categoryId]
    )

    if (!guide) return { success: true, data: null }

    const content = (guide.content as { sizes?: unknown; measurements?: unknown; description?: string }) || {}
    const data: SizeGuideData = {
      id: guide.id,
      categoryId: guide.categoryId,
      name: guide.name,
      description: content.description ?? null,
      sizes: content.sizes,
      measurements: content.measurements,
      imageUrl: guide.imageUrl,
      isDefault: guide.isDefault,
      isActive: guide.isDefault,
      category: guide.category_id ? { id: guide.category_id, name: guide.category_name || '' } : undefined,
    }

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching size guide:', error)
    return { success: false, error: 'Error al cargar la guía de tallas' }
  }
}

interface SaveSizeGuideInput {
  id?: string
  categoryId: string
  name: string
  description?: string
  sizes: string[]
  measurements: Array<{
    label: string
    values: Record<string, string>
  }>
  imageUrl?: string
  isActive?: boolean
}

export async function saveSizeGuide(data: SaveSizeGuideInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const content = JSON.stringify({
      sizes: data.sizes,
      measurements: data.measurements,
      description: data.description,
    })
    const now = new Date()
    const isActive = data.isActive ?? true

    if (data.id) {
      await execute(
        `UPDATE "SizeGuide" SET "categoryId" = $1, name = $2, content = $3::jsonb, "imageUrl" = $4, "isDefault" = $5, "updatedAt" = $6 WHERE id = $7`,
        [data.categoryId, data.name, content, data.imageUrl || null, isActive, now, data.id]
      )
    } else {
      await execute(
        `INSERT INTO "SizeGuide" (id, "categoryId", name, content, "imageUrl", "isDefault", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3::jsonb, $4, $5, $6, $6)`,
        [data.categoryId, data.name, content, data.imageUrl || null, isActive, now]
      )
    }

    revalidatePath('/admin/size-guides')
    return { success: true }
  } catch (error) {
    console.error('Error saving size guide:', error)
    return { success: false, error: 'Error al guardar la guía de tallas' }
  }
}

export async function deleteSizeGuide(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute('DELETE FROM "SizeGuide" WHERE id = $1', [id])

    revalidatePath('/admin/size-guides')
    return { success: true }
  } catch (error) {
    console.error('Error deleting size guide:', error)
    return { success: false, error: 'Error al eliminar la guía de tallas' }
  }
}
