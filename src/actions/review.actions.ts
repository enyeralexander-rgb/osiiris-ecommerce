'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { rateLimitAction } from '@/lib/rate-limit'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface ReviewData {
  id: string
  userId: string
  productId: string
  orderId: string | null
  rating: number
  title: string | null
  content: string
  isApproved: boolean
  isVerified: boolean
  adminResponse: string | null
  respondedAt: Date | null
  helpfulCount: number
  createdAt: Date
  user?: {
    id: string
    name: string | null
    email: string
  }
  product?: {
    id: string
    name: string
    mainImage: string
  }
}

// Obtener reviews (admin)
export async function getReviews(
  filter?: 'all' | 'pending' | 'approved'
): Promise<ActionResult<ReviewData[]>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const where =
      filter === 'pending'
        ? 'WHERE r."isApproved" = false'
        : filter === 'approved'
          ? 'WHERE r."isApproved" = true'
          : ''

    const rows = await query<{
      id: string
      userId: string
      productId: string
      orderId: string | null
      rating: number
      title: string | null
      content: string
      isApproved: boolean
      isVerified: boolean
      adminResponse: string | null
      respondedAt: Date | null
      helpfulCount: number
      createdAt: Date
      user_id: string
      user_name: string | null
      user_email: string
      product_id: string
      product_name: string
      product_mainImage: string
    }>(
      `SELECT r.id, r."userId", r."productId", r."orderId", r.rating, r.title, r.content,
              r."isApproved", r."isVerified", r."adminResponse", r."respondedAt", r."helpfulCount", r."createdAt",
              u.id AS user_id, u.name AS user_name, u.email AS user_email,
              p.id AS product_id, p.name AS product_name, p."mainImage" AS product_mainImage
       FROM "Review" r
       LEFT JOIN "User" u ON u.id = r."userId"
       LEFT JOIN "Product" p ON p.id = r."productId"
       ${where}
       ORDER BY r."createdAt" DESC`
    )

    const data: ReviewData[] = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      productId: r.productId,
      orderId: r.orderId,
      rating: r.rating,
      title: r.title,
      content: r.content,
      isApproved: r.isApproved,
      isVerified: r.isVerified,
      adminResponse: r.adminResponse,
      respondedAt: r.respondedAt,
      helpfulCount: r.helpfulCount,
      createdAt: r.createdAt,
      user: { id: r.user_id, name: r.user_name, email: r.user_email },
      product: { id: r.product_id, name: r.product_name, mainImage: r.product_mainImage },
    }))

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching reviews:', error)
    return { success: false, error: 'Error al cargar las reseñas' }
  }
}

// Obtener reviews de un producto (público)
export async function getProductReviews(
  productId: string
): Promise<
  ActionResult<{
    reviews: ReviewData[]
    averageRating: number
    totalReviews: number
    ratingDistribution: Record<number, number>
  }>
> {
  try {
    const rows = await query<{
      id: string
      userId: string
      productId: string
      orderId: string | null
      rating: number
      title: string | null
      content: string
      isApproved: boolean
      isVerified: boolean
      adminResponse: string | null
      respondedAt: Date | null
      helpfulCount: number
      createdAt: Date
      user_id: string
      user_name: string | null
    }>(
      `SELECT r.id, r."userId", r."productId", r."orderId", r.rating, r.title, r.content,
              r."isApproved", r."isVerified", r."adminResponse", r."respondedAt", r."helpfulCount", r."createdAt",
              u.id AS user_id, u.name AS user_name
       FROM "Review" r
       LEFT JOIN "User" u ON u.id = r."userId"
       WHERE r."productId" = $1 AND r."isApproved" = true
       ORDER BY r."createdAt" DESC`,
      [productId]
    )

    const reviews: ReviewData[] = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      productId: r.productId,
      orderId: r.orderId,
      rating: r.rating,
      title: r.title,
      content: r.content,
      isApproved: r.isApproved,
      isVerified: r.isVerified,
      adminResponse: r.adminResponse,
      respondedAt: r.respondedAt,
      helpfulCount: r.helpfulCount,
      createdAt: r.createdAt,
      user: { id: r.user_id, name: r.user_name, email: '' },
    }))

    const totalReviews = reviews.length
    const averageRating =
      totalReviews > 0 ? reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews : 0

    const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    reviews.forEach((r) => {
      ratingDistribution[r.rating]++
    })

    return {
      success: true,
      data: { reviews, averageRating, totalReviews, ratingDistribution },
    }
  } catch (error) {
    console.error('Error fetching product reviews:', error)
    return { success: false, error: 'Error al cargar las reseñas' }
  }
}

// Crear review (usuario)
interface CreateReviewInput {
  productId: string
  orderId?: string
  rating: number
  title?: string
  content: string
}

export async function createReview(data: CreateReviewInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión para dejar una reseña' }
    }

    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM "Review" WHERE "userId" = $1 AND "productId" = $2`,
      [session.user.id, data.productId]
    )

    if (existing) {
      return { success: false, error: 'Ya has dejado una reseña para este producto' }
    }

    let isVerified = false
    if (data.orderId) {
      const order = await queryOne<{ id: string }>(
        `SELECT id FROM "Order" WHERE id = $1 AND "userId" = $2 AND status = 'DELIVERED'`,
        [data.orderId, session.user.id]
      )
      isVerified = !!order
    }

    const rating = Math.min(5, Math.max(1, data.rating))
    const now = new Date()

    await execute(
      `INSERT INTO "Review" (id, "userId", "productId", "orderId", rating, title, content, "isVerified", "isApproved", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, false, $8, $8)`,
      [
        session.user.id,
        data.productId,
        data.orderId ?? null,
        rating,
        data.title ?? null,
        data.content,
        isVerified,
        now,
      ]
    )

    const productPath = await queryOne<{ slug: string; category_slug: string }>(
      `SELECT p.slug, c.slug as category_slug FROM "Product" p JOIN "Category" c ON c.id = p."categoryId" WHERE p.id = $1`,
      [data.productId]
    )

    if (productPath) {
      revalidatePath(`/producto/${productPath.category_slug}/${productPath.slug}`)
    }
    return { success: true }
  } catch (error) {
    console.error('Error creating review:', error)
    return { success: false, error: 'Error al guardar la reseña' }
  }
}

// Aprobar/Rechazar review (admin)
export async function moderateReview(
  id: string,
  action: 'approve' | 'reject'
): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    if (action === 'reject') {
      await execute(`DELETE FROM "Review" WHERE id = $1`, [id])
    } else {
      await execute(`UPDATE "Review" SET "isApproved" = true WHERE id = $1`, [id])
    }

    revalidatePath('/admin/reviews')
    return { success: true }
  } catch (error) {
    console.error('Error moderating review:', error)
    return { success: false, error: 'Error al moderar la reseña' }
  }
}

// Responder a review (admin)
export async function respondToReview(id: string, response: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    await execute(
      `UPDATE "Review" SET "adminResponse" = $1, "respondedAt" = NOW() WHERE id = $2`,
      [response, id]
    )

    revalidatePath('/admin/reviews')
    return { success: true }
  } catch (error) {
    console.error('Error responding to review:', error)
    return { success: false, error: 'Error al responder la reseña' }
  }
}

// Marcar como útil (usuario)
export async function markReviewHelpful(id: string): Promise<ActionResult> {
  const session = await auth()
  if (!session?.user) return { success: false, error: 'Debes iniciar sesión' }

  const rl = await rateLimitAction('review-helpful', { limit: 10, interval: 60000 })
  if (!rl.success) return { success: false, error: 'Demasiadas acciones. Intenta en un momento.' }

  try {
    await execute(`UPDATE "Review" SET "helpfulCount" = "helpfulCount" + 1 WHERE id = $1`, [id])
    return { success: true }
  } catch (error) {
    console.error('Error marking review as helpful:', error)
    return { success: false, error: 'Error al marcar la reseña' }
  }
}
