'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import {
  addToWishlistSchema,
  updateWishlistSchema,
  type AddToWishlistInput,
  type UpdateWishlistInput,
} from '@/lib/zod-schemas'
import { revalidatePath } from 'next/cache'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

// ==================== GET OR CREATE WISHLIST ====================

async function getOrCreateWishlist(userId: string) {
  let wishlist = await queryOne<{ id: string; publicToken: string; title: string; description: string | null; isPublic: boolean; eventName: string | null; eventDate: Date | null; createdAt: Date; updatedAt: Date }>(
    'SELECT * FROM "Wishlist" WHERE "userId" = $1',
    [userId]
  )

  if (!wishlist) {
    const rows = await query<typeof wishlist>(
      `INSERT INTO "Wishlist" (id, "userId", "publicToken", title, "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, gen_random_uuid()::text, 'Mi Lista de Deseos', NOW(), NOW())
       RETURNING *`,
      [userId]
    )
    wishlist = rows[0]!
  }

  return wishlist!
}

// ==================== ADD TO WISHLIST ====================

export async function addToWishlist(input: AddToWishlistInput): Promise<ActionResult<{ id: string | null }>> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión' }
    }

    const validation = addToWishlistSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data
    const wishlist = await getOrCreateWishlist(session.user.id)

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM "WishlistItem" WHERE "wishlistId" = $1 AND "productId" = $2 AND ("variantId" = $3 OR ("variantId" IS NULL AND $3::text IS NULL))',
      [wishlist.id, data.productId, data.variantId ?? null]
    )

    if (existing) {
      return { success: false, error: 'Este producto ya está en tu lista' }
    }

    const row = await queryOne<{ id: string }>(
      `INSERT INTO "WishlistItem" (id, "wishlistId", "productId", "variantId", quantity, priority, note)
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [wishlist.id, data.productId, data.variantId ?? null, data.quantity ?? 1, data.priority ?? 0, data.note ?? null]
    )

    revalidatePath('/mi-wishlist')

    return { success: true, data: { id: row?.id ?? null } }
  } catch (error) {
    console.error('Error adding to wishlist:', error)
    return { success: false, error: 'Error al agregar a la lista' }
  }
}

// ==================== REMOVE FROM WISHLIST ====================

export async function removeFromWishlist(itemId: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión' }
    }

    const item = await queryOne<{ wishlist_userId: string }>(
      'SELECT w."userId" as wishlist_userId FROM "WishlistItem" wi JOIN "Wishlist" w ON w.id = wi."wishlistId" WHERE wi.id = $1',
      [itemId]
    )

    if (!item) {
      return { success: false, error: 'Elemento no encontrado' }
    }

    if (item.wishlist_userId !== session.user.id) {
      return { success: false, error: 'No autorizado' }
    }

    await execute('DELETE FROM "WishlistItem" WHERE id = $1', [itemId])

    revalidatePath('/mi-wishlist')

    return { success: true }
  } catch (error) {
    console.error('Error removing from wishlist:', error)
    return { success: false, error: 'Error al eliminar de la lista' }
  }
}

// ==================== UPDATE WISHLIST ====================

export async function updateWishlist(input: UpdateWishlistInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión' }
    }

    const validation = updateWishlistSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const wishlist = await getOrCreateWishlist(session.user.id)
    const data = validation.data

    const updates: string[] = ['"updatedAt" = NOW()']
    const values: unknown[] = []
    let i = 1
    if (data.title !== undefined) { updates.push(`title = $${i++}`); values.push(data.title) }
    if (data.description !== undefined) { updates.push(`description = $${i++}`); values.push(data.description) }
    if (data.isPublic !== undefined) { updates.push(`"isPublic" = $${i++}`); values.push(data.isPublic) }
    if (data.eventName !== undefined) { updates.push(`"eventName" = $${i++}`); values.push(data.eventName) }
    if (data.eventDate !== undefined) { updates.push(`"eventDate" = $${i++}`); values.push(data.eventDate) }

    if (values.length > 0) {
      values.push(wishlist.id)
      await execute(`UPDATE "Wishlist" SET ${updates.join(', ')} WHERE id = $${i}`, values)
    }

    revalidatePath('/mi-wishlist')

    return { success: true }
  } catch (error) {
    console.error('Error updating wishlist:', error)
    return { success: false, error: 'Error al actualizar la lista' }
  }
}

// ==================== GET MY WISHLIST ====================

export async function getMyWishlist() {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión', data: null }
    }

    const wishlist = await queryOne<{
      id: string
      userId: string
      publicToken: string
      title: string
      description: string | null
      isPublic: boolean
      eventName: string | null
      eventDate: Date | null
      createdAt: Date
      updatedAt: Date
    }>('SELECT * FROM "Wishlist" WHERE "userId" = $1', [session.user.id])

    if (!wishlist) {
      const rows = await query<{
        id: string
        userId: string
        publicToken: string
        title: string
        description: string | null
        isPublic: boolean
        eventName: string | null
        eventDate: Date | null
        createdAt: Date
        updatedAt: Date
      }>(
        `INSERT INTO "Wishlist" (id, "userId", "publicToken", title, "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, gen_random_uuid()::text, 'Mi Lista de Deseos', NOW(), NOW())
         RETURNING *`,
        [session.user.id]
      )
      const newWishlist = rows[0]!
      return { success: true, data: { ...newWishlist, items: [] } }
    }

    const items = await query<{
      id: string
      wishlistId: string
      productId: string
      variantId: string | null
      quantity: number
      priority: number
      note: string | null
      isPurchased: boolean
      purchasedById: string | null
      purchasedAt: Date | null
      createdAt: Date
      product_id: string
      product_name: string
      product_slug: string
      product_mainImage: string
      product_basePriceUSD: string
      product_isVisible: boolean
      variant_id: string | null
      variant_color: string | null
      variant_size: string | null
      variant_stock: number | null
      variant_priceModifier: string | null
      category_slug: string
    }>(
      `SELECT wi.*, p.id as "product_id", p.name as "product_name", p.slug as "product_slug", p."mainImage" as "product_mainImage",
              p."basePriceUSD" as "product_basePriceUSD", p."isVisible" as "product_isVisible",
              v.id as "variant_id", v.color as "variant_color", v.size as "variant_size", v.stock as "variant_stock", v."priceModifier" as "variant_priceModifier",
              c.slug as "category_slug"
       FROM "WishlistItem" wi
       JOIN "Product" p ON p.id = wi."productId"
       JOIN "Category" c ON c.id = p."categoryId"
       LEFT JOIN "Variant" v ON v.id = wi."variantId"
       WHERE wi."wishlistId" = $1
       ORDER BY wi."createdAt" DESC`,
      [wishlist.id]
    )

    const formattedItems = items.map((it) => ({
      id: it.id,
      wishlistId: it.wishlistId,
      productId: it.productId,
      variantId: it.variantId,
      quantity: it.quantity,
      priority: it.priority,
      note: it.note,
      isPurchased: it.isPurchased,
      purchasedById: it.purchasedById,
      purchasedAt: it.purchasedAt,
      createdAt: it.createdAt,
      product: {
        id: it.product_id,
        name: it.product_name,
        slug: it.product_slug,
        mainImage: it.product_mainImage,
        // CRÍTICO: pg retorna DECIMAL como string → Number() obligatorio para evitar
        // bugs de concatenación ("35" + "0" = "350" en lugar de 35)
        basePriceUSD: Number(it.product_basePriceUSD),
        isVisible: it.product_isVisible,
        categorySlug: it.category_slug,
      },
      variant: it.variant_id
        ? {
            id: it.variant_id,
            color: it.variant_color,
            size: it.variant_size,
            stock: Number(it.variant_stock),
            // priceModifier también es DECIMAL → number para suma segura
            priceModifier: Number(it.variant_priceModifier ?? 0),
          }
        : null,
    }))


    return { success: true, data: { ...wishlist, items: formattedItems } }
  } catch (error) {
    console.error('Error fetching wishlist:', error)
    return { success: false, error: 'Error al obtener la lista', data: null }
  }
}

// ==================== GET PUBLIC WISHLIST (GIFT REGISTRY) ====================

export async function getPublicWishlist(token: string) {
  try {
    const wishlist = await queryOne<{
      id: string
      userId: string
      publicToken: string
      title: string
      description: string | null
      isPublic: boolean
      eventName: string | null
      eventDate: Date | null
      createdAt: Date
      updatedAt: Date
    }>('SELECT * FROM "Wishlist" WHERE "publicToken" = $1 AND "isPublic" = true', [token])

    if (!wishlist) {
      return { success: false, error: 'Lista no encontrada', data: null }
    }

    const user = await queryOne<{ name: string | null }>('SELECT name FROM "User" WHERE id = $1', [wishlist.userId])

    const items = await query<{
      id: string
      productId: string
      variantId: string | null
      quantity: number
      priority: number
      isPurchased: boolean
      product_id: string
      product_name: string
      product_slug: string
      product_mainImage: string
      product_basePriceUSD: string
      product_isVisible: boolean
      variant_id: string | null
      variant_color: string | null
      variant_size: string | null
      variant_stock: number | null
      variant_priceModifier: string | null
      category_slug: string
    }>(
      `SELECT wi.id, wi."productId", wi."variantId", wi.quantity, wi.priority, wi."isPurchased",
              p.id as "product_id", p.name as "product_name", p.slug as "product_slug", p."mainImage" as "product_mainImage",
              p."basePriceUSD" as "product_basePriceUSD", p."isVisible" as "product_isVisible",
              v.id as "variant_id", v.color as "variant_color", v.size as "variant_size", v.stock as "variant_stock", v."priceModifier" as "variant_priceModifier",
              c.slug as "category_slug"
       FROM "WishlistItem" wi
       JOIN "Product" p ON p.id = wi."productId"
       JOIN "Category" c ON c.id = p."categoryId"
       LEFT JOIN "Variant" v ON v.id = wi."variantId"
       WHERE wi."wishlistId" = $1 AND wi."isPurchased" = false
       ORDER BY wi.priority DESC, wi."createdAt" DESC`,
      [wishlist.id]
    )

    const filteredItems = items
      .filter((it) => it.product_isVisible && (it.variant_id == null || (it.variant_stock ?? 0) > 0))
      .map((it) => ({
        id: it.id,
        productId: it.productId,
        variantId: it.variantId,
        quantity: it.quantity,
        priority: it.priority,
        isPurchased: it.isPurchased,
        product: {
          id: it.product_id,
          name: it.product_name,
          slug: it.product_slug,
          mainImage: it.product_mainImage,
          basePriceUSD: Number(it.product_basePriceUSD),
          isVisible: it.product_isVisible,
          categorySlug: it.category_slug,
        },
        variant: it.variant_id
          ? {
              id: it.variant_id,
              color: it.variant_color,
              size: it.variant_size,
              stock: Number(it.variant_stock),
              priceModifier: Number(it.variant_priceModifier ?? 0),
            }
          : null,
      }))


    return {
      success: true,
      data: {
        ...wishlist,
        user,
        items: filteredItems,
      },
    }
  } catch (error) {
    console.error('Error fetching public wishlist:', error)
    return { success: false, error: 'Error al obtener la lista', data: null }
  }
}

// ==================== GET SHARE LINK ====================

export async function getWishlistShareLink(): Promise<ActionResult<{ url: string }>> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión' }
    }

    const wishlist = await getOrCreateWishlist(session.user.id)

    if (!wishlist.isPublic) {
      await execute('UPDATE "Wishlist" SET "isPublic" = true, "updatedAt" = NOW() WHERE id = $1', [wishlist.id])
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const url = `${baseUrl}/wishlist/${wishlist.publicToken}`

    return { success: true, data: { url } }
  } catch (error) {
    console.error('Error getting share link:', error)
    return { success: false, error: 'Error al obtener el enlace' }
  }
}
