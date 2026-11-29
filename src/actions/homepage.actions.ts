'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface HomeSectionData {
  id: string
  name: string
  type: string
  enabled: boolean
  sortOrder: number
  paddingTop: number
  paddingBottom: number
  opacity: number
  bgType: string
  bgValue: string | null
  bgOverlay: number
  config: unknown
  animation: string
  animationDelay: number
}

export async function getHomeSections(): Promise<ActionResult<HomeSectionData[]>> {
  try {
    const sections = await query<HomeSectionData>(
      'SELECT id, name, type, enabled, "sortOrder", "paddingTop", "paddingBottom", opacity, "bgType", "bgValue", "bgOverlay", config, animation, "animationDelay" FROM "HomeSection" ORDER BY "sortOrder" ASC'
    )
    return { success: true, data: sections }
  } catch (error) {
    console.error('Error fetching home sections:', error)
    return { success: false, error: 'Error al cargar las secciones' }
  }
}

export async function saveHomeSection(data: Partial<HomeSectionData> & { id?: string }): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const now = new Date()

    if (data.id) {
      const updates: string[] = ['"updatedAt" = $1']
      const values: unknown[] = [now]
      let i = 2
      if (data.name !== undefined) { updates.push(`name = $${i++}`); values.push(data.name) }
      if (data.type !== undefined) { updates.push(`type = $${i++}`); values.push(data.type) }
      if (data.enabled !== undefined) { updates.push(`enabled = $${i++}`); values.push(data.enabled) }
      if (data.sortOrder !== undefined) { updates.push(`"sortOrder" = $${i++}`); values.push(data.sortOrder) }
      if (data.paddingTop !== undefined) { updates.push(`"paddingTop" = $${i++}`); values.push(data.paddingTop) }
      if (data.paddingBottom !== undefined) { updates.push(`"paddingBottom" = $${i++}`); values.push(data.paddingBottom) }
      if (data.opacity !== undefined) { updates.push(`opacity = $${i++}`); values.push(data.opacity) }
      if (data.bgType !== undefined) { updates.push(`"bgType" = $${i++}`); values.push(data.bgType) }
      if (data.bgValue !== undefined) { updates.push(`"bgValue" = $${i++}`); values.push(data.bgValue) }
      if (data.bgOverlay !== undefined) { updates.push(`"bgOverlay" = $${i++}`); values.push(data.bgOverlay) }
      if (data.config !== undefined) { updates.push(`config = $${i++}::jsonb`); values.push(JSON.stringify(data.config)) }
      if (data.animation !== undefined) { updates.push(`animation = $${i++}`); values.push(data.animation) }
      if (data.animationDelay !== undefined) { updates.push(`"animationDelay" = $${i++}`); values.push(data.animationDelay) }

      values.push(data.id)
      await execute(`UPDATE "HomeSection" SET ${updates.join(', ')} WHERE id = $${i}`, values)
    } else {
      await execute(
        `INSERT INTO "HomeSection" (id, name, type, enabled, "sortOrder", "paddingTop", "paddingBottom", opacity, "bgType", "bgValue", "bgOverlay", config, animation, "animationDelay", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $14)`,
        [
          data.name || 'Nueva Sección',
          data.type || 'banner',
          data.enabled ?? true,
          data.sortOrder ?? 0,
          data.paddingTop ?? 50,
          data.paddingBottom ?? 50,
          data.opacity ?? 100,
          data.bgType ?? 'none',
          data.bgValue ?? null,
          data.bgOverlay ?? 0,
          JSON.stringify(data.config ?? {}),
          data.animation ?? 'fade-up',
          data.animationDelay ?? 0,
          now,
        ]
      )
    }

    
    revalidatePath('/', 'layout')
    return { success: true }
  } catch (error) {
    console.error('Error saving home section:', error)
    return { success: false, error: 'Error al guardar la sección' }
  }
}

export async function updateHomeSections(
  sections: Array<{
    id: string
    enabled?: boolean
    sortOrder?: number
    config?: unknown
    paddingTop?: number
    paddingBottom?: number
    opacity?: number
    bgType?: string
    bgValue?: string | null
    bgOverlay?: number
    animation?: string
    animationDelay?: number
  }>
): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const now = new Date()
    for (const section of sections) {
      const updates: string[] = ['"updatedAt" = $1']
      const values: unknown[] = [now]
      let i = 2
      if (section.enabled !== undefined) { updates.push(`enabled = $${i++}`); values.push(section.enabled) }
      if (section.sortOrder !== undefined) { updates.push(`"sortOrder" = $${i++}`); values.push(section.sortOrder) }
      if (section.config !== undefined) { updates.push(`config = $${i++}::jsonb`); values.push(JSON.stringify(section.config)) }
      if (section.paddingTop !== undefined) { updates.push(`"paddingTop" = $${i++}`); values.push(section.paddingTop) }
      if (section.paddingBottom !== undefined) { updates.push(`"paddingBottom" = $${i++}`); values.push(section.paddingBottom) }
      if (section.opacity !== undefined) { updates.push(`opacity = $${i++}`); values.push(section.opacity) }
      if (section.bgType !== undefined) { updates.push(`"bgType" = $${i++}`); values.push(section.bgType) }
      if (section.bgValue !== undefined) { updates.push(`"bgValue" = $${i++}`); values.push(section.bgValue) }
      if (section.bgOverlay !== undefined) { updates.push(`"bgOverlay" = $${i++}`); values.push(section.bgOverlay) }
      if (section.animation !== undefined) { updates.push(`animation = $${i++}`); values.push(section.animation) }
      if (section.animationDelay !== undefined) { updates.push(`"animationDelay" = $${i++}`); values.push(section.animationDelay) }
      if (values.length > 1) {
        values.push(section.id)
        await execute(`UPDATE "HomeSection" SET ${updates.join(', ')} WHERE id = $${i}`, values)
      }
    }

    
    revalidatePath('/', 'layout')
    return { success: true }
  } catch (error) {
    console.error('Error updating home sections:', error)
    return { success: false, error: 'Error al actualizar las secciones' }
  }
}

export async function deleteHomeSection(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute('DELETE FROM "HomeSection" WHERE id = $1', [id])

    
    revalidatePath('/', 'layout')
    return { success: true }
  } catch (error) {
    console.error('Error deleting home section:', error)
    return { success: false, error: 'Error al eliminar la sección' }
  }
}

interface HomePageConfig {
  id: string
  heroEnabled: boolean
  heroTitle: string
  heroSubtitle: string
  heroButtonText: string
  heroButtonUrl: string
  heroOverlayOpacity: number
  heroTextPosition: string
  heroAnimation: string
  heroImageUrl: string | null
  carouselEnabled: boolean
  carouselImages: unknown
  carouselInterval: number
  carouselAutoPlay: boolean
  enableParallax: boolean
  enableAnimations: boolean
  scrollEffects: string
  footerAboutText: string | null
  footerCopyright: string
  sections?: HomeSectionData[]
}

function getDefaultHomepageConfig(): HomePageConfig {
  return {
    id: 'homepage',
    heroEnabled: true,
    heroTitle: 'OSIIRIS',
    heroSubtitle: 'Moda de alto nivel',
    heroButtonText: 'Ver Colección',
    heroButtonUrl: '/catalogo',
    heroOverlayOpacity: 40,
    heroTextPosition: 'center',
    heroAnimation: 'fade',
    heroImageUrl: null,
    carouselEnabled: false,
    carouselImages: [],
    carouselInterval: 5000,
    carouselAutoPlay: true,
    enableParallax: true,
    enableAnimations: true,
    scrollEffects: 'smooth',
    footerAboutText: 'OSIIRIS es una marca de moda femenina venezolana.',
    footerCopyright: '© 2026 OSIIRIS. Todos los derechos reservados.',
    sections: [],
  }
}

export async function getHomepageConfig(): Promise<ActionResult<HomePageConfig>> {
  try {
    const config = await queryOne<Record<string, unknown>>(
      'SELECT * FROM "HomePageConfig" WHERE id = $1',
      ['homepage']
    )
    const sections = await query<HomeSectionData>(
      'SELECT id, name, type, enabled, "sortOrder", "paddingTop", "paddingBottom", opacity, "bgType", "bgValue", "bgOverlay", config, animation, "animationDelay" FROM "HomeSection" ORDER BY "sortOrder" ASC'
    )

    return {
      success: true,
      data: {
        ...getDefaultHomepageConfig(),
        ...(config || {}),
        sections,
      },
    }
  } catch (error) {
    console.error('Error fetching homepage config:', error)
    return { success: false, error: 'Error al cargar la configuración' }
  }
}

export async function saveHomepageConfig(data: Partial<HomePageConfig>): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado: solo ADMIN puede guardar la configuración de la homepage' }
    }

    const now = new Date()
    const fieldKeys = [
      'heroEnabled', 'heroTitle', 'heroSubtitle', 'heroButtonText', 'heroButtonUrl',
      'heroOverlayOpacity', 'heroTextPosition', 'heroAnimation', 'heroImageUrl',
      'carouselEnabled', 'carouselImages', 'carouselInterval', 'carouselAutoPlay',
      'enableParallax', 'enableAnimations', 'scrollEffects',
      'footerAboutText', 'footerCopyright',
    ] as const

    const updates: string[] = []
    const values: unknown[] = []
    let i = 1

    for (const key of fieldKeys) {
      if (data[key] !== undefined) {
        const val = data[key]
        updates.push(`"${key}" = $${i++}`)
        values.push(typeof val === 'object' && val !== null ? JSON.stringify(val) : val)
      }
    }

    if (updates.length > 0) {
      updates.push(`"updatedAt" = $${i++}`)
      values.push(now)
      await execute(
        `UPDATE "HomePageConfig" SET ${updates.join(', ')} WHERE id = 'homepage'`,
        values
      )
    }

    
    revalidatePath('/', 'layout')
    return { success: true }
  } catch (error) {
    console.error('Error saving homepage config:', error)
    return { success: false, error: 'Error al guardar la configuración' }
  }
}

export async function initializeDefaultSections(): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const countResult = await queryOne<{ c: number }>('SELECT COUNT(*)::int as c FROM "HomeSection"')
    if ((countResult?.c ?? 0) > 0) {
      return { success: true }
    }

    const defaultSections = [
      { name: 'Carrusel Principal', type: 'carousel_fullbleed', enabled: true, sortOrder: 0 },
      { name: 'Categorías', type: 'category_grid', enabled: true, sortOrder: 1 },
      { name: 'Productos Destacados', type: 'product_slider', enabled: true, sortOrder: 2 },
      { name: 'Portada Catálogo', type: 'catalog_cover', enabled: false, sortOrder: 3 },
      { name: 'Media Clickeable', type: 'clickable_media', enabled: false, sortOrder: 4 },
    ]

    const now = new Date()
    for (const s of defaultSections) {
      await execute(
        `INSERT INTO "HomeSection" (id, name, type, enabled, "sortOrder", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $5)`,
        [s.name, s.type, s.enabled, s.sortOrder, now]
      )
    }

    
    
    return { success: true }
  } catch (error) {
    console.error('Error initializing default sections:', error)
    return { success: false, error: 'Error al inicializar las secciones' }
  }
}

// ---------------------------------------------------------------------------
// Editor helpers — Categories
// ---------------------------------------------------------------------------

interface CategoryForEditor {
  id: string
  name: string
  slug: string
  imageUrl: string | null
  isActive: boolean
  sortOrder: number
  productCount: number
}

export async function getCategoriesForEditor(): Promise<ActionResult<CategoryForEditor[]>> {
  try {
    const rows = await query<CategoryForEditor>(
      `SELECT
         c.id,
         c.name,
         c.slug,
         c."imageUrl",
         c."isActive",
         c."sortOrder",
         COUNT(p.id)::int AS "productCount"
       FROM "Category" c
       LEFT JOIN "Product" p
         ON p."categoryId" = c.id
         AND p."isVisible" = true
       GROUP BY c.id, c.name, c.slug, c."imageUrl", c."isActive", c."sortOrder"
       ORDER BY c."sortOrder" ASC, c.name ASC`
    )
    return { success: true, data: rows }
  } catch (error) {
    console.error('Error fetching categories for editor:', error)
    return { success: false, error: 'Error al cargar las categorías' }
  }
}

export async function updateCategoriesOrder(
  items: Array<{ id: string; sortOrder: number; isActive?: boolean }>
): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const now = new Date()
    for (const item of items) {
      const updates: string[] = ['"sortOrder" = $1', '"updatedAt" = $2']
      const values: unknown[] = [item.sortOrder, now]
      let i = 3

      if (item.isActive !== undefined) {
        updates.push(`"isActive" = $${i++}`)
        values.push(item.isActive)
      }

      values.push(item.id)
      await execute(
        `UPDATE "Category" SET ${updates.join(', ')} WHERE id = $${i}`,
        values
      )
    }

    revalidatePath('/')
    revalidatePath('/catalogo')
    revalidatePath('/admin/categories')
    return { success: true }
  } catch (error) {
    console.error('Error updating categories order:', error)
    return { success: false, error: 'Error al actualizar el orden de categorías' }
  }
}

// ---------------------------------------------------------------------------
// Editor helpers — Products
// ---------------------------------------------------------------------------

interface ProductForEditor {
  id: string
  name: string
  slug: string
  mainImage: string
  basePriceUSD: string
  isVisible: boolean
  isFeatured: boolean
  categoryId: string
  categoryName: string
}

export async function getProductsForEditor(params?: {
  page?: number
  limit?: number
  search?: string
  categoryId?: string
}): Promise<ActionResult<{ products: ProductForEditor[]; total: number }>> {
  try {
    const page = Math.max(1, params?.page ?? 1)
    const limit = Math.min(100, Math.max(1, params?.limit ?? 20))
    const offset = (page - 1) * limit

    const conditions: string[] = []
    const values: unknown[] = []
    let i = 1

    if (params?.search) {
      conditions.push(`p.name ILIKE $${i++}`)
      values.push(`%${params.search}%`)
    }
    if (params?.categoryId) {
      conditions.push(`p."categoryId" = $${i++}`)
      values.push(params.categoryId)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const countResult = await queryOne<{ total: number }>(
      `SELECT COUNT(p.id)::int AS total FROM "Product" p ${whereClause}`,
      values
    )

    const products = await query<ProductForEditor>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p."mainImage",
         p."basePriceUSD"::text AS "basePriceUSD",
         p."isVisible",
         p."isFeatured",
         p."categoryId",
         COALESCE(c.name, '') AS "categoryName"
       FROM "Product" p
       LEFT JOIN "Category" c ON c.id = p."categoryId"
       ${whereClause}
       ORDER BY p."isFeatured" DESC, p.name ASC
       LIMIT $${i++} OFFSET $${i++}`,
      [...values, limit, offset]
    )

    return {
      success: true,
      data: {
        products,
        total: countResult?.total ?? 0,
      },
    }
  } catch (error) {
    console.error('Error fetching products for editor:', error)
    return { success: false, error: 'Error al cargar los productos' }
  }
}

export async function toggleProductFeatured(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute(
      `UPDATE "Product" SET "isFeatured" = NOT "isFeatured", "updatedAt" = $1 WHERE id = $2`,
      [new Date(), id]
    )

    revalidatePath('/')
    revalidatePath('/catalogo')
    return { success: true }
  } catch (error) {
    console.error('Error toggling product featured:', error)
    return { success: false, error: 'Error al actualizar el producto' }
  }
}

export async function toggleProductVisible(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute(
      `UPDATE "Product" SET "isVisible" = NOT "isVisible", "updatedAt" = $1 WHERE id = $2`,
      [new Date(), id]
    )

    revalidatePath('/')
    revalidatePath('/catalogo')
    return { success: true }
  } catch (error) {
    console.error('Error toggling product visibility:', error)
    return { success: false, error: 'Error al actualizar la visibilidad del producto' }
  }
}
