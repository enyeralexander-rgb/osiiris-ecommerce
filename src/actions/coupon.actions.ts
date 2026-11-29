'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface CouponData {
  id: string
  code: string
  name: string
  description: string | null
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
  minOrderUSD: number | null
  maxDiscountUSD: number | null
  usageLimit: number | null
  usagePerUser: number
  usageCount: number
  startDate: Date
  endDate: Date | null
  isActive: boolean
  categoryIds: string[]
  productIds: string[]
}

// Obtener todos los cupones (admin)
export async function getCoupons(): Promise<ActionResult<CouponData[]>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const rows = await query<{
      id: string
      code: string
      name: string
      description: string | null
      discountType: string
      discountValue: string
      minOrderUSD: string | null
      maxDiscountUSD: string | null
      usageLimit: number | null
      usagePerUser: number
      usageCount: number
      startDate: Date
      endDate: Date | null
      isActive: boolean
      categoryIds: string[] | null
      productIds: string[] | null
    }>(
      `SELECT id, code, name, description, "discountType", "discountValue", "minOrderUSD", "maxDiscountUSD",
              "usageLimit", "usagePerUser", "usageCount", "startDate", "endDate", "isActive",
              COALESCE("categoryIds", ARRAY[]::text[]) AS "categoryIds",
              COALESCE("productIds", ARRAY[]::text[]) AS "productIds"
       FROM "Coupon"
       ORDER BY "createdAt" DESC`
    )

    const serialized: CouponData[] = rows.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      description: c.description,
      discountType: c.discountType as 'PERCENTAGE' | 'FIXED',
      discountValue: Number(c.discountValue),
      minOrderUSD: c.minOrderUSD ? Number(c.minOrderUSD) : null,
      maxDiscountUSD: c.maxDiscountUSD ? Number(c.maxDiscountUSD) : null,
      usageLimit: c.usageLimit,
      usagePerUser: c.usagePerUser,
      usageCount: c.usageCount,
      startDate: c.startDate,
      endDate: c.endDate,
      isActive: c.isActive,
      categoryIds: c.categoryIds || [],
      productIds: c.productIds || [],
    }))

    return { success: true, data: serialized }
  } catch (error) {
    console.error('Error fetching coupons:', error)
    return { success: false, error: 'Error al cargar los cupones' }
  }
}

// Validar cupón (público)
export async function validateCoupon(
  code: string,
  orderTotal: number,
  categoryIds?: string[],
  productIds?: string[]
): Promise<ActionResult<{ discount: number; type: 'PERCENTAGE' | 'FIXED'; couponId: string }>> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión para usar cupones' }
    }

    const coupon = await queryOne<{
      id: string
      isActive: boolean
      startDate: Date
      endDate: Date | null
      usageLimit: number | null
      usageCount: number
      usagePerUser: number
      minOrderUSD: string | null
      categoryIds: string[] | null
      productIds: string[] | null
      discountType: string
      discountValue: string
      maxDiscountUSD: string | null
    }>(`SELECT id, "isActive", "startDate", "endDate", "usageLimit", "usageCount", "usagePerUser",
              "minOrderUSD", "categoryIds", "productIds", "discountType", "discountValue", "maxDiscountUSD"
       FROM "Coupon" WHERE code = $1`,
      [code.toUpperCase()]
    )

    if (!coupon) {
      return { success: false, error: 'Cupón no válido' }
    }

    if (!coupon.isActive) {
      return { success: false, error: 'Este cupón no está activo' }
    }

    const now = new Date()
    if (new Date(coupon.startDate) > now) {
      return { success: false, error: 'Este cupón aún no está disponible' }
    }
    if (coupon.endDate && new Date(coupon.endDate) < now) {
      return { success: false, error: 'Este cupón ha expirado' }
    }

    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return { success: false, error: 'Este cupón ha alcanzado su límite de uso' }
    }

    const usageCount = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM "CouponUsage"
       WHERE "couponId" = $1 AND "userId" = $2`,
      [coupon.id, session.user.id]
    )
    const userUsages = parseInt(usageCount?.count || '0', 10)
    if (userUsages >= coupon.usagePerUser) {
      return { success: false, error: 'Ya has usado este cupón' }
    }

    const minOrder = coupon.minOrderUSD ? Number(coupon.minOrderUSD) : 0
    if (orderTotal < minOrder) {
      return { success: false, error: `El pedido debe ser de al menos $${minOrder.toFixed(2)}` }
    }

    const catIds = coupon.categoryIds || []
    if (catIds.length > 0 && categoryIds?.length) {
      const hasCategory = categoryIds.some((id) => catIds.includes(id))
      if (!hasCategory) {
        return { success: false, error: 'Este cupón no aplica a los productos en tu carrito' }
      }
    }

    const prodIds = coupon.productIds || []
    if (prodIds.length > 0 && productIds?.length) {
      const hasProduct = productIds.some((id) => prodIds.includes(id))
      if (!hasProduct) {
        return { success: false, error: 'Este cupón no aplica a los productos en tu carrito' }
      }
    }

    let discount = Number(coupon.discountValue)
    if (coupon.discountType === 'PERCENTAGE') {
      discount = (orderTotal * discount) / 100
      if (coupon.maxDiscountUSD) {
        const max = Number(coupon.maxDiscountUSD)
        discount = Math.min(discount, max)
      }
    }

    return {
      success: true,
      data: {
        discount,
        type: coupon.discountType as 'PERCENTAGE' | 'FIXED',
        couponId: coupon.id,
      },
    }
  } catch (error) {
    console.error('Error validating coupon:', error)
    return { success: false, error: 'Error al validar el cupón' }
  }
}

// Crear o actualizar cupón
interface SaveCouponInput {
  id?: string
  code: string
  name: string
  description?: string
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
  minOrderUSD?: number
  maxDiscountUSD?: number
  usageLimit?: number
  usagePerUser?: number
  startDate?: Date
  endDate?: Date
  isActive?: boolean
  categoryIds?: string[]
  productIds?: string[]
}

export async function saveCoupon(data: SaveCouponInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const now = new Date()
    const code = data.code.toUpperCase()
    const categoryIds = data.categoryIds ?? []
    const productIds = data.productIds ?? []

    if (data.id) {
      await execute(
        `UPDATE "Coupon" SET
          code = $1, name = $2, description = $3, "discountType" = $4::"DiscountType", "discountValue" = $5,
          "minOrderUSD" = $6, "maxDiscountUSD" = $7, "usageLimit" = $8, "usagePerUser" = $9,
          "startDate" = $10, "endDate" = $11, "isActive" = $12, "categoryIds" = $13, "productIds" = $14,
          "updatedAt" = $15
         WHERE id = $16`,
        [
          code,
          data.name,
          data.description ?? null,
          data.discountType,
          data.discountValue,
          data.minOrderUSD ?? null,
          data.maxDiscountUSD ?? null,
          data.usageLimit ?? null,
          data.usagePerUser ?? 1,
          data.startDate ?? now,
          data.endDate ?? null,
          data.isActive ?? true,
          categoryIds,
          productIds,
          now,
          data.id,
        ]
      )
    } else {
      await execute(
        `INSERT INTO "Coupon" (id, code, name, description, "discountType", "discountValue",
          "minOrderUSD", "maxDiscountUSD", "usageLimit", "usagePerUser", "startDate", "endDate",
          "isActive", "categoryIds", "productIds", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4::"DiscountType", $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15)`,
        [
          code,
          data.name,
          data.description ?? null,
          data.discountType,
          data.discountValue,
          data.minOrderUSD ?? null,
          data.maxDiscountUSD ?? null,
          data.usageLimit ?? null,
          data.usagePerUser ?? 1,
          data.startDate ?? now,
          data.endDate ?? null,
          data.isActive ?? true,
          categoryIds,
          productIds,
          now,
        ]
      )
    }

    revalidatePath('/admin/cupones')
    return { success: true }
  } catch (error) {
    console.error('Error saving coupon:', error)
    const pgError = error as { code?: string }
    if (pgError?.code === '23505') {
      return { success: false, error: 'Ya existe un cupón con ese código' }
    }
    return { success: false, error: 'Error al guardar el cupón' }
  }
}

// Eliminar cupón
export async function deleteCoupon(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute(`DELETE FROM "Coupon" WHERE id = $1`, [id])

    revalidatePath('/admin/cupones')
    return { success: true }
  } catch (error) {
    console.error('Error deleting coupon:', error)
    return { success: false, error: 'Error al eliminar el cupón' }
  }
}

// Registrar uso de cupón
export async function recordCouponUsage(
  couponId: string,
  userId: string,
  orderId: string
): Promise<void> {
  try {
    await execute(
      `INSERT INTO "CouponUsage" (id, "couponId", "userId", "orderId")
       VALUES (gen_random_uuid()::text, $1, $2, $3)`,
      [couponId, userId, orderId]
    )

    await execute(
      `UPDATE "Coupon" SET "usageCount" = "usageCount" + 1 WHERE id = $1`,
      [couponId]
    )
  } catch (error) {
    console.error('Error recording coupon usage:', error)
  }
}
