'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import {
  createCampaignSchema,
  updateCampaignSchema,
  type CreateCampaignInput,
  type UpdateCampaignInput,
} from '@/lib/zod-schemas'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

// ==================== TRACK CAMPAIGN CLICK ====================

export async function trackCampaignClick(slug: string): Promise<ActionResult<{ destinationUrl: string }>> {
  try {
    const result = await queryOne<{ id: string; destinationUrl: string }>(
      `UPDATE "CampaignLink" SET clicks = clicks + 1, "updatedAt" = NOW()
       WHERE slug = $1 AND "isActive" = true
       RETURNING id, "destinationUrl"`,
      [slug]
    )

    if (!result) {
      return { success: false, error: 'Campaña no encontrada' }
    }

    const cookieStore = await cookies()
    cookieStore.set('campaign_slug', slug, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
    })

    return {
      success: true,
      data: { destinationUrl: result.destinationUrl },
    }
  } catch (error) {
    console.error('Error tracking campaign click:', error)
    return {
      success: true,
      data: { destinationUrl: '/' },
    }
  }
}

// ==================== TRACK CAMPAIGN REGISTRATION ====================

export async function trackCampaignRegistration(): Promise<void> {
  try {
    const cookieStore = await cookies()
    const campaignSlug = cookieStore.get('campaign_slug')?.value

    if (campaignSlug) {
      await execute(
        'UPDATE "CampaignLink" SET registrations = registrations + 1, "updatedAt" = NOW() WHERE slug = $1 AND "isActive" = true',
        [campaignSlug]
      )
    }
  } catch (error) {
    console.error('Error tracking campaign registration:', error)
  }
}

// ==================== GET CURRENT CAMPAIGN SLUG ====================

export async function getCurrentCampaignSlug(): Promise<string | null> {
  try {
    const cookieStore = await cookies()
    return cookieStore.get('campaign_slug')?.value || null
  } catch {
    return null
  }
}

// ==================== TOGGLE CAMPAIGN STATUS (ADMIN) ====================

export async function toggleCampaignStatus(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado' }
    }

    const campaign = await queryOne<{ id: string; isActive: boolean }>(
      'SELECT id, "isActive" FROM "CampaignLink" WHERE id = $1',
      [id]
    )

    if (!campaign) {
      return { success: false, error: 'Campaña no encontrada' }
    }

    await execute('UPDATE "CampaignLink" SET "isActive" = $1, "updatedAt" = NOW() WHERE id = $2', [!campaign.isActive, id])

    revalidatePath('/admin/campaigns')
    return { success: true }
  } catch (error) {
    console.error('Error toggling campaign status:', error)
    return { success: false, error: 'Error al actualizar' }
  }
}

// ==================== CREATE CAMPAIGN (ADMIN) ====================

export async function createCampaign(input: CreateCampaignInput): Promise<ActionResult<{ id: string; slug: string; name: string; destinationUrl: string }>> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado' }
    }

    const validation = createCampaignSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data

    const existing = await queryOne<{ id: string }>('SELECT id FROM "CampaignLink" WHERE slug = $1', [data.slug])

    if (existing) {
      return { success: false, error: 'El slug ya existe' }
    }

    const rows = await query<{ id: string; slug: string; name: string; destinationUrl: string }>(
      `INSERT INTO "CampaignLink" (id, name, slug, description, source, medium, "destinationUrl", "isActive", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING id, slug, name, "destinationUrl"`,
      [
        data.name,
        data.slug,
        data.description ?? null,
        data.source ?? null,
        data.medium ?? null,
        data.destinationUrl ?? '/',
        data.isActive ?? true,
      ]
    )
    const campaign = rows[0]!

    await execute(
      `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
       VALUES (gen_random_uuid()::text, $1, 'CREATE_CAMPAIGN', 'campaigns', $2, $3::jsonb)`,
      [session.user.id, campaign.id, JSON.stringify({ campaignName: data.name })]
    )

    revalidatePath('/admin/campaigns')

    return {
      success: true,
      data: {
        id: campaign.id,
        slug: campaign.slug,
        name: campaign.name,
        destinationUrl: campaign.destinationUrl,
      },
    }
  } catch (error) {
    console.error('Error creating campaign:', error)
    return { success: false, error: 'Error al crear la campaña' }
  }
}

// ==================== UPDATE CAMPAIGN (ADMIN) ====================

export async function updateCampaign(input: UpdateCampaignInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado' }
    }

    const validation = updateCampaignSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { id, ...data } = validation.data

    const existing = await queryOne<{ id: string; slug: string }>('SELECT id, slug FROM "CampaignLink" WHERE id = $1', [id])

    if (!existing) {
      return { success: false, error: 'Campaña no encontrada' }
    }

    if (data.slug && data.slug !== existing.slug) {
      const slugExists = await queryOne<{ id: string }>('SELECT id FROM "CampaignLink" WHERE slug = $1', [data.slug])
      if (slugExists) {
        return { success: false, error: 'El slug ya existe' }
      }
    }

    const updates: string[] = ['"updatedAt" = NOW()']
    const values: unknown[] = []
    let i = 1
    if (data.name !== undefined) { updates.push(`name = $${i++}`); values.push(data.name) }
    if (data.slug !== undefined) { updates.push(`slug = $${i++}`); values.push(data.slug) }
    if (data.description !== undefined) { updates.push(`description = $${i++}`); values.push(data.description) }
    if (data.source !== undefined) { updates.push(`source = $${i++}`); values.push(data.source) }
    if (data.medium !== undefined) { updates.push(`medium = $${i++}`); values.push(data.medium) }
    if (data.destinationUrl !== undefined) { updates.push(`"destinationUrl" = $${i++}`); values.push(data.destinationUrl) }
    if (data.isActive !== undefined) { updates.push(`"isActive" = $${i++}`); values.push(data.isActive) }

    if (values.length > 0) {
      values.push(id)
      await execute(`UPDATE "CampaignLink" SET ${updates.join(', ')} WHERE id = $${i}`, values)
    }

    await execute(
      `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
       VALUES (gen_random_uuid()::text, $1, 'UPDATE_CAMPAIGN', 'campaigns', $2, $3::jsonb)`,
      [session.user.id, id, JSON.stringify({ updatedFields: Object.keys(data) })]
    )

    revalidatePath('/admin/campaigns')

    return { success: true }
  } catch (error) {
    console.error('Error updating campaign:', error)
    return { success: false, error: 'Error al actualizar la campaña' }
  }
}

// ==================== DELETE CAMPAIGN (ADMIN) ====================

export async function deleteCampaign(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado' }
    }

    const campaign = await queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM "CampaignLink" WHERE id = $1',
      [id]
    )

    if (!campaign) {
      return { success: false, error: 'Campaña no encontrada' }
    }

    const orderCount = await queryOne<{ count: string }>(
      'SELECT COUNT(*)::text as count FROM "Order" WHERE "campaignLinkId" = $1',
      [id]
    )
    const hasOrders = parseInt(orderCount?.count ?? '0', 10) > 0

    if (hasOrders) {
      await execute('UPDATE "CampaignLink" SET "isActive" = false, "updatedAt" = NOW() WHERE id = $1', [id])
    } else {
      await execute('DELETE FROM "CampaignLink" WHERE id = $1', [id])
    }

    await execute(
      `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
       VALUES (gen_random_uuid()::text, $1, 'DELETE_CAMPAIGN', 'campaigns', $2, $3::jsonb)`,
      [session.user.id, id, JSON.stringify({ campaignName: campaign.name })]
    )

    revalidatePath('/admin/campaigns')

    return { success: true }
  } catch (error) {
    console.error('Error deleting campaign:', error)
    return { success: false, error: 'Error al eliminar la campaña' }
  }
}

// ==================== GET CAMPAIGN STATS (ADMIN) ====================

export async function getCampaignStats(id: string) {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado', data: null }
    }

    const campaign = await queryOne<{
      id: string
      name: string
      slug: string
      description: string | null
      source: string | null
      medium: string | null
      destinationUrl: string
      isActive: boolean
      clicks: number
      registrations: number
      purchases: number
      revenueUSD: string
      createdAt: Date
      updatedAt: Date
    }>('SELECT * FROM "CampaignLink" WHERE id = $1', [id])

    if (!campaign) {
      return { success: false, error: 'Campaña no encontrada', data: null }
    }

    const orders = await query<{ id: string; orderNumber: string; totalUSD: string; status: string; createdAt: Date }>(
      'SELECT id, "orderNumber", "totalUSD", status, "createdAt" FROM "Order" WHERE "campaignLinkId" = $1 ORDER BY "createdAt" DESC LIMIT 10',
      [id]
    )

    const clicks = campaign.clicks
    const purchases = campaign.purchases
    const revenue = Number(campaign.revenueUSD)
    const conversionRate = clicks > 0 ? ((purchases / clicks) * 100).toFixed(2) : '0'
    const registrationRate = clicks > 0 ? ((campaign.registrations / clicks) * 100).toFixed(2) : '0'
    const averageOrderValue = purchases > 0 ? revenue / purchases : 0

    return {
      success: true,
      data: {
        ...campaign,
        orders,
        conversionRate: `${conversionRate}%`,
        registrationRate: `${registrationRate}%`,
        averageOrderValue,
      },
    }
  } catch (error) {
    console.error('Error fetching campaign stats:', error)
    return { success: false, error: 'Error al obtener estadísticas', data: null }
  }
}

// ==================== GET ALL CAMPAIGNS (ADMIN) ====================

export async function getAllCampaigns() {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado', data: null }
    }

    const campaigns = await query<{
      id: string
      name: string
      slug: string
      description: string | null
      source: string | null
      medium: string | null
      destinationUrl: string
      isActive: boolean
      clicks: number
      registrations: number
      purchases: number
      revenueUSD: string
      createdAt: Date
      updatedAt: Date
      orders_count: string
    }>(
      `SELECT cl.*, (SELECT COUNT(*)::text FROM "Order" o WHERE o."campaignLinkId" = cl.id) as orders_count
       FROM "CampaignLink" cl ORDER BY cl."createdAt" DESC`
    )

    const data = campaigns.map((c) => {
      const { orders_count, ...rest } = c
      return { ...rest, _count: { orders: parseInt(orders_count, 10) } }
    })

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching campaigns:', error)
    return { success: false, error: 'Error al obtener campañas', data: null }
  }
}

// ==================== GET CAMPAIGN BY SLUG (PUBLIC) ====================

export async function getCampaignBySlug(slug: string) {
  try {
    const campaign = await queryOne<{ id: string; destinationUrl: string }>(
      'SELECT id, "destinationUrl" FROM "CampaignLink" WHERE slug = $1 AND "isActive" = true',
      [slug]
    )

    if (!campaign) {
      return { success: false, error: 'Campaña no encontrada', data: null }
    }

    return { success: true, data: campaign }
  } catch (error) {
    console.error('Error fetching campaign:', error)
    return { success: false, error: 'Error al obtener la campaña', data: null }
  }
}
