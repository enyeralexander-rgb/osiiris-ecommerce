'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import bcrypt from 'bcryptjs'
import {
  updateSystemSettingsSchema,
  blacklistUserSchema,
  createBannerSchema,
  createCategorySchema,
  createAdminSchema,
  updateAdminSchema,
  type UpdateSystemSettingsInput,
  type BlacklistUserInput,
  type CreateBannerInput,
  type CreateCategoryInput,
  type CreateAdminInput,
  type UpdateAdminInput,
} from '@/lib/zod-schemas'
import { revalidatePath } from 'next/cache'
import { ensureInventoryIntegrity } from '@/lib/inventory'
import { VENEZUELA_STATES } from '@/lib/constants'
import { checkAdminOnly } from '@/lib/auth-helpers'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

// checkAdminAccess() → delegado al helper centralizado checkAdminOnly()
// (ver src/lib/auth-helpers.ts)
const checkAdminAccess = checkAdminOnly

// ==================== DELETED USERS ====================

export async function getAllDeletedUsers() {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: [] }
    }
    const logs = await query('SELECT * FROM "DeletedAccountLog" ORDER BY "deletedAt" DESC')
    return { success: true, data: logs }
  } catch (error) {
    console.error('Error fetching deleted users:', error)
    return { success: false, error: 'Error al obtener usuarios borrados', data: [] }
  }
}

// ==================== HELPERS ====================

async function createAuditLog(params: {
  adminId: string
  action: string
  targetResource: string
  targetId: string | null
  details?: Record<string, unknown>
}) {
  await execute(
    `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
     VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5::jsonb)`,
    [
      params.adminId,
      params.action,
      params.targetResource,
      params.targetId,
      params.details ? JSON.stringify(params.details) : null,
    ]
  )
}

// ==================== SYSTEM SETTINGS ====================

export async function getSystemSettings() {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: null }
    }

    let settings = await queryOne<{
      id: string
      exchangeRateUSD: string
      freeShippingMinUSD: string | null
      defaultShippingUSD: string
      [key: string]: unknown
    }>('SELECT * FROM "SystemSettings" WHERE id = $1', ['settings'])

    if (!settings) {
      const now = new Date()
      await execute(
        `INSERT INTO "SystemSettings" (id, "exchangeRateUSD", "storeName", "updatedAt")
         VALUES ('settings', 40.0, 'OSIIRIS', $1)`,
        [now]
      )
      settings = await queryOne<{
        id: string
        exchangeRateUSD: string
        freeShippingMinUSD: string | null
        defaultShippingUSD: string
        [key: string]: unknown
      }>('SELECT * FROM "SystemSettings" WHERE id = $1', ['settings']) as NonNullable<typeof settings>
    }

    const serialized = {
      ...settings,
      exchangeRateUSD: Number(settings.exchangeRateUSD),
      freeShippingMinUSD: settings.freeShippingMinUSD ? Number(settings.freeShippingMinUSD) : null,
      defaultShippingUSD: settings.defaultShippingUSD ? Number(settings.defaultShippingUSD) : null,
    }

    return { success: true, data: serialized }
  } catch (error) {
    console.error('Error fetching settings:', error)
    return { success: false, error: 'Error al obtener configuración', data: null }
  }
}

export async function updateSystemSettings(input: UpdateSystemSettingsInput): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = updateSystemSettingsSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data as Record<string, unknown>
    const now = new Date()

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    const colMap: Record<string, string> = {
      exchangeRateUSD: 'exchangeRateUSD',
      maintenanceMode: 'maintenanceMode',
      maintenanceMessage: 'maintenanceMessage',
      shippingEnabled: 'shippingEnabled',
      freeShippingMinUSD: 'freeShippingMinUSD',
      defaultShippingUSD: 'defaultShippingUSD',
      paymentPagoMovil: 'paymentPagoMovil',
      paymentTransferencia: 'paymentTransferencia',
      paymentZelle: 'paymentZelle',
      paymentPaypal: 'paymentPaypal',
      paymentZinli: 'paymentZinli',
      paymentEfectivo: 'paymentEfectivo',
      bankName: 'bankName',
      bankAccountNumber: 'bankAccountNumber',
      bankAccountHolder: 'bankAccountHolder',
      bankAccountCedula: 'bankAccountCedula',
      pagoMovilPhone: 'pagoMovilPhone',
      pagoMovilBank: 'pagoMovilBank',
      pagoMovilCedula: 'pagoMovilCedula',
      zelleEmail: 'zelleEmail',
      emailContact: 'emailContact',
      storeName: 'storeName',
      storeSlogan: 'storeSlogan',
      orderStatusEmailTemplate: 'orderStatusEmailTemplate',
      whatsappNumber: 'whatsappNumber',
    }

    if (existing) {
      const updates: string[] = ['"updatedAt" = $1']
      const values: unknown[] = [now]
      let i = 2
      for (const [key, col] of Object.entries(colMap)) {
        if (key in data && data[key] !== undefined) {
          updates.push(`"${col}" = $${i++}`)
          values.push(data[key])
        }
      }
      if (data.exchangeRateUSD !== undefined) {
        // Reuse $1 (already bound to `now`) for exchangeRateUpdatedAt
        updates.push('"exchangeRateUpdatedAt" = $1')
      }
      values.push('settings')
      await execute(
        `UPDATE "SystemSettings" SET ${updates.join(', ')} WHERE id = $${i}`,
        values
      )
    } else {
      const rate = (data.exchangeRateUSD as number) ?? 40.0
      await execute(
        `INSERT INTO "SystemSettings" (id, "exchangeRateUSD", "storeName", "updatedAt")
         VALUES ('settings', $1, $2, $3)`,
        [rate, (data.storeName as string) || 'OSIIRIS', now]
      )
    }

    await createAuditLog({
      adminId: access.userId!,
      action: 'UPDATE_SETTINGS',
      targetResource: 'settings',
      targetId: 'settings',
      details: { updatedFields: Object.keys(data) },
    })

    revalidatePath('/admin/settings')
    revalidatePath('/perfil')
    revalidatePath('/checkout')
    revalidatePath('/')

    return { success: true }
  } catch (error) {
    console.error('Error updating settings:', error)
    return { success: false, error: 'Error al actualizar configuración' }
  }
}

// ==================== USER MANAGEMENT ====================

export async function blacklistUser(input: BlacklistUserInput): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = blacklistUserSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { userId, reason } = validation.data

    if (userId === access.userId) {
      return { success: false, error: 'No puedes suspender tu propia cuenta' }
    }

    const user = await queryOne<{ role: string; email: string }>(
      'SELECT role, email FROM "User" WHERE id = $1',
      [userId]
    )

    if (!user) {
      return { success: false, error: 'Usuario no encontrado' }
    }

    if (user.role === 'ADMIN') {
      return { success: false, error: 'No puedes suspender a un administrador' }
    }

    const now = new Date()
    await execute(
      `UPDATE "User" SET "isBlacklisted" = true, "blacklistReason" = $1, "updatedAt" = $2 WHERE id = $3`,
      [reason, now, userId]
    )

    await createAuditLog({
      adminId: access.userId!,
      action: 'BLACKLIST_USER',
      targetResource: 'users',
      targetId: userId,
      details: { reason, userEmail: user.email },
    })

    revalidatePath('/admin/users')

    return { success: true }
  } catch (error) {
    console.error('Error blacklisting user:', error)
    return { success: false, error: 'Error al suspender usuario' }
  }
}

export async function unblacklistUser(userId: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const user = await queryOne<{ email: string }>(
      'SELECT email FROM "User" WHERE id = $1',
      [userId]
    )

    if (!user) {
      return { success: false, error: 'Usuario no encontrado' }
    }

    const now = new Date()
    await execute(
      `UPDATE "User" SET "isBlacklisted" = false, "blacklistReason" = null, "updatedAt" = $1 WHERE id = $2`,
      [now, userId]
    )

    await createAuditLog({
      adminId: access.userId!,
      action: 'UNBLACKLIST_USER',
      targetResource: 'users',
      targetId: userId,
      details: { userEmail: user.email },
    })

    revalidatePath('/admin/users')

    return { success: true }
  } catch (error) {
    console.error('Error unblacklisting user:', error)
    return { success: false, error: 'Error al reactivar usuario' }
  }
}

export interface UserWithDetails {
  id: string
  name: string | null
  email: string
  role: string
  cedula: string | null
  phone: string | null
  isBlacklisted: boolean
  blacklistReason: string | null
  createdAt: Date
  addresses: Array<{
    id: string
    label: string
    fullName: string
    phone: string
    state: string
    city: string
    address: string
    reference: string | null
    isDefault: boolean
  }>
  orders: Array<{
    id: string
    orderNumber: string
    status: string
    totalUSD: number
    createdAt: Date
    payment: {
      id: string
      method: string
      cedula: string | null
      bankOrigin: string | null
      phoneNumber: string | null
      referenceNumber: string | null
      proofImageUrl: string | null
      status: string
      createdAt: Date
    } | null
  }>
  _count: { orders: number }
}

export async function getAllUsersWithDetails(): Promise<
  { success: true; data: UserWithDetails[] } | { success: false; error: string; data: null }
> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error ?? 'No autorizado', data: null }
    }

    const users = await query<{
      id: string
      name: string | null
      email: string
      role: string
      cedula: string | null
      phone: string | null
      isBlacklisted: boolean
      blacklistReason: string | null
      createdAt: Date
      order_count: string
    }>(
      `SELECT u.id, u.name, u.email, u.role, u.cedula, u.phone, u."isBlacklisted", u."blacklistReason", u."createdAt",
              COALESCE((SELECT COUNT(*)::text FROM "Order" o WHERE o."userId" = u.id), '0') as order_count
       FROM "User" u
       ORDER BY u."createdAt" DESC`,
      []
    )

    if (users.length === 0) {
      return { success: true, data: [] }
    }

    const userIds = users.map((u) => u.id)

    const [addresses, ordersWithPayment] = await Promise.all([
      query<{
        userId: string
        id: string
        label: string
        fullName: string
        phone: string
        state: string
        city: string
        address: string
        reference: string | null
        isDefault: boolean
      }>(
        `SELECT "userId", id, label, "fullName", phone, state, city, address, reference, "isDefault"
         FROM "Address"
         WHERE "userId" = ANY($1::text[])
         ORDER BY "isDefault" DESC`,
        [userIds]
      ),
      query<{
        userId: string
        orderId: string
        orderNumber: string
        status: string
        totalUSD: string
        orderCreatedAt: Date
        payment_id: string | null
        payment_method: string | null
        payment_cedula: string | null
        payment_bankOrigin: string | null
        payment_phoneNumber: string | null
        payment_referenceNumber: string | null
        payment_proofImageUrl: string | null
        payment_status: string | null
        payment_createdAt: Date | null
      }>(
        `SELECT o."userId", o.id as "orderId", o."orderNumber", o.status, o."totalUSD"::text, o."createdAt" as "orderCreatedAt",
                p.id as payment_id, p.method as payment_method, p.cedula as payment_cedula, p."bankOrigin" as payment_bankOrigin,
                p."phoneNumber" as payment_phoneNumber, p."referenceNumber" as payment_referenceNumber,
                p."proofImageUrl" as payment_proofImageUrl, p.status as payment_status, p."createdAt" as payment_createdAt
         FROM (
           SELECT id, "userId", "orderNumber", status, "totalUSD", "createdAt",
                ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY "createdAt" DESC) as rn
           FROM "Order"
           WHERE "userId" = ANY($1::text[])
         ) o
         LEFT JOIN "Payment" p ON p."orderId" = o.id
         WHERE o.rn <= 10`,
        [userIds]
      ),
    ])

    const addrByUser = new Map<string, UserWithDetails['addresses']>()
    for (const a of addresses) {
      const list = addrByUser.get(a.userId) ?? []
      list.push({
        id: a.id,
        label: a.label,
        fullName: a.fullName,
        phone: a.phone,
        state: a.state,
        city: a.city,
        address: a.address,
        reference: a.reference,
        isDefault: a.isDefault,
      })
      addrByUser.set(a.userId, list)
    }

    type OrderWithPayment = UserWithDetails['orders'][number]
    const ordByUser = new Map<string, OrderWithPayment[]>()
    for (const row of ordersWithPayment) {
      const list = ordByUser.get(row.userId) ?? []
      list.push({
        id: row.orderId,
        orderNumber: row.orderNumber,
        status: row.status,
        totalUSD: Number(row.totalUSD),
        createdAt: row.orderCreatedAt,
        payment:
          row.payment_id != null && row.payment_createdAt != null
            ? {
                id: row.payment_id,
                method: row.payment_method ?? '',
                cedula: row.payment_cedula,
                bankOrigin: row.payment_bankOrigin,
                phoneNumber: row.payment_phoneNumber,
                referenceNumber: row.payment_referenceNumber,
                proofImageUrl: row.payment_proofImageUrl,
                status: row.payment_status ?? 'PENDING',
                createdAt: row.payment_createdAt,
              }
            : null,
      })
      ordByUser.set(row.userId, list)
    }

    const result: UserWithDetails[] = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      cedula: u.cedula,
      phone: u.phone,
      isBlacklisted: u.isBlacklisted,
      blacklistReason: u.blacklistReason,
      createdAt: u.createdAt,
      addresses: addrByUser.get(u.id) ?? [],
      orders: ordByUser.get(u.id) ?? [],
      _count: { orders: parseInt(u.order_count, 10) },
    }))

    return { success: true, data: result }
  } catch (error) {
    console.error('Error fetching users with details:', error)
    return { success: false, error: 'Error al obtener usuarios', data: null }
  }
}

export async function getAllUsers(options?: { includeBlacklisted?: boolean }) {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: null }
    }

    const whereClause = options?.includeBlacklisted
      ? ''
      : ' WHERE u."isBlacklisted" = false'

    const rows = await query<{
      id: string
      name: string | null
      email: string
      role: string
      isBlacklisted: boolean
      blacklistReason: string | null
      createdAt: Date
      order_count: string
    }>(
      `SELECT u.id, u.name, u.email, u.role, u."isBlacklisted", u."blacklistReason", u."createdAt",
              COALESCE(COUNT(o.id), 0)::text as order_count
       FROM "User" u
       LEFT JOIN "Order" o ON o."userId" = u.id
       ${whereClause}
       GROUP BY u.id
       ORDER BY u."createdAt" DESC`,
      []
    )

    const users = rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      isBlacklisted: r.isBlacklisted,
      blacklistReason: r.blacklistReason,
      createdAt: r.createdAt,
      _count: { orders: parseInt(r.order_count, 10) },
    }))

    return { success: true, data: users }
  } catch (error) {
    console.error('Error fetching users:', error)
    return { success: false, error: 'Error al obtener usuarios', data: null }
  }
}

export async function getAdministrators() {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: null }
    }

    const admins = await query<{
      id: string
      name: string | null
      email: string
      role: string
      isBlacklisted: boolean
      createdAt: Date
    }>(
      `SELECT id, name, email, role, "isBlacklisted", "createdAt"
       FROM "User"
       WHERE role IN ('ADMIN', 'STAFF')
       ORDER BY "createdAt" DESC`,
      []
    )

    return { success: true, data: admins }
  } catch (error) {
    console.error('Error fetching administrators:', error)
    return { success: false, error: 'Error al obtener administradores', data: null }
  }
}

export async function createAdministrator(input: CreateAdminInput): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = createAdminSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { name, email, password, role } = validation.data

    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM "User" WHERE email = $1',
      [email]
    )
    if (existingUser) {
      return { success: false, error: 'El email ya está registrado' }
    }

    const hashedPassword = await bcrypt.hash(password, 12)
    const now = new Date()

    const admin = await queryOne<{ id: string }>(
      `INSERT INTO "User" (id, name, email, password, role, "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $5)
       RETURNING id`,
      [name, email, hashedPassword, role, now]
    )

    if (!admin) {
      return { success: false, error: 'Error al crear administrador' }
    }

    await createAuditLog({
      adminId: access.userId!,
      action: 'CREATE_ADMIN',
      targetResource: 'users',
      targetId: admin.id,
      details: { name, role },
    })

    revalidatePath('/admin/users')
    return { success: true }
  } catch (error) {
    console.error('Error creating administrator:', error)
    return { success: false, error: 'Error al crear administrador' }
  }
}

export async function updateAdministrator(input: UpdateAdminInput): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = updateAdminSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { id, name, email, password, role } = validation.data

    const updateData: Record<string, unknown> = { name, email, role }
    if (password && password.length >= 8) {
      updateData.password = await bcrypt.hash(password, 12)
    }

    const updates: string[] = ['name = $1', 'email = $2', 'role = $3', '"updatedAt" = $4']
    const values: unknown[] = [name, email, role, new Date()]
    let i = 5
    if (updateData.password) {
      updates.push(`password = $${i++}`)
      values.push(updateData.password)
    }
    values.push(id)
    await execute(
      `UPDATE "User" SET ${updates.join(', ')} WHERE id = $${i}`,
      values
    )

    await createAuditLog({
      adminId: access.userId!,
      action: 'UPDATE_ADMIN',
      targetResource: 'users',
      targetId: id,
      details: { updatedFields: Object.keys(updateData) },
    })

    revalidatePath('/admin/users')
    return { success: true }
  } catch (error) {
    console.error('Error updating administrator:', error)
    return { success: false, error: 'Error al actualizar administrador' }
  }
}

export async function deleteAdministrator(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    if (id === access.userId) {
      return { success: false, error: 'No puedes eliminar tu propia cuenta' }
    }

    const adminCountRow = await queryOne<{ count: string }>(
      'SELECT COUNT(*)::text as count FROM "User" WHERE role = $1',
      ['ADMIN']
    )
    const targetUser = await queryOne<{ role: string }>(
      'SELECT role FROM "User" WHERE id = $1',
      [id]
    )

    const adminCount = parseInt(adminCountRow?.count ?? '0', 10)
    if (targetUser?.role === 'ADMIN' && adminCount <= 1) {
      return { success: false, error: 'No puedes eliminar el último administrador' }
    }

    const orderCountRow = await queryOne<{ count: string }>(
      'SELECT COUNT(*)::text as count FROM "Order" WHERE "userId" = $1',
      [id]
    )
    const userOrders = parseInt(orderCountRow?.count ?? '0', 10)
    if (userOrders > 0) {
      return {
        success: false,
        error:
          'Este usuario tiene pedidos asociados. No se puede eliminar, usa "Suspender" en su lugar.',
      }
    }

    await execute('DELETE FROM "User" WHERE id = $1', [id])

    await createAuditLog({
      adminId: access.userId!,
      action: 'DELETE_ADMIN',
      targetResource: 'users',
      targetId: id,
    })

    revalidatePath('/admin/users')
    return { success: true }
  } catch (error: any) {
    if (error?.code === '23503') {
      return { success: false, error: 'No se puede eliminar este registro porque está siendo utilizado por otros elementos en el sistema (ej. productos, órdenes).' }
    }
    console.error('Error deleting administrator:', error)
    return { success: false, error: 'Error al eliminar administrador' }
  }
}

export async function toggleAdministratorStatus(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    if (id === access.userId) {
      return { success: false, error: 'No puedes desactivar tu propia cuenta' }
    }

    const user = await queryOne<{ isBlacklisted: boolean }>(
      'SELECT "isBlacklisted" FROM "User" WHERE id = $1',
      [id]
    )
    if (!user) return { success: false, error: 'Usuario no encontrado' }

    const now = new Date()
    await execute(
      `UPDATE "User" SET "isBlacklisted" = $1, "updatedAt" = $2 WHERE id = $3`,
      [!user.isBlacklisted, now, id]
    )

    await createAuditLog({
      adminId: access.userId!,
      action: user.isBlacklisted ? 'ACTIVATE_ADMIN' : 'DEACTIVATE_ADMIN',
      targetResource: 'users',
      targetId: id,
    })

    revalidatePath('/admin/users')
    return { success: true }
  } catch (error) {
    console.error('Error toggling administrator status:', error)
    return { success: false, error: 'Error al cambiar estado' }
  }
}

// ==================== CATEGORIES ====================

export async function createCategory(
  input: CreateCategoryInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = createCategorySchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM "Category" WHERE slug = $1',
      [data.slug]
    )
    if (existing) {
      return { success: false, error: 'El slug ya existe' }
    }

    const category = await queryOne<{ id: string }>(
      `INSERT INTO "Category" (id, name, slug, description, "imageUrl", "isActive", "sortOrder")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        data.name,
        data.slug,
        data.description ?? null,
        data.imageUrl ?? null,
        data.isActive ?? true,
        data.sortOrder ?? 0,
      ]
    )

    if (!category) {
      return { success: false, error: 'Error al crear categoría' }
    }

    await createAuditLog({
      adminId: access.userId!,
      action: 'CREATE_CATEGORY',
      targetResource: 'categories',
      targetId: category.id,
      details: { categoryName: data.name },
    })

    revalidatePath('/admin/products')
    revalidatePath('/catalogo')

    return { success: true, data: { id: category.id } }
  } catch (error) {
    console.error('Error creating category:', error)
    return { success: false, error: 'Error al crear categoría' }
  }
}

export async function toggleCategoryActive(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const category = await queryOne<{ id: string; name: string; isActive: boolean }>(
      'SELECT id, name, "isActive" FROM "Category" WHERE id = $1',
      [id]
    )
    if (!category) {
      return { success: false, error: 'Categoría no encontrada' }
    }

    await execute(
      `UPDATE "Category" SET "isActive" = $1 WHERE id = $2`,
      [!category.isActive, id]
    )

    await createAuditLog({
      adminId: access.userId!,
      action: category.isActive ? 'DEACTIVATE_CATEGORY' : 'ACTIVATE_CATEGORY',
      targetResource: 'categories',
      targetId: id,
      details: { categoryName: category.name },
    })

    revalidatePath('/admin/categories')
    revalidatePath('/catalogo')
    revalidatePath('/colecciones')

    return { success: true }
  } catch (error) {
    console.error('Error toggling category:', error)
    return { success: false, error: 'Error al cambiar estado' }
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const category = await queryOne<{ id: string; name: string; product_count: string }>(
      `SELECT c.id, c.name,
              (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = c.id) as product_count
       FROM "Category" c
       WHERE c.id = $1`,
      [id]
    )

    if (!category) {
      return { success: false, error: 'Categoría no encontrada' }
    }

    const productCount = parseInt(category.product_count, 10)
    if (productCount > 0) {
      return {
        success: false,
        error: `No se puede eliminar: hay ${productCount} productos asociados. Desactívala en su lugar.`,
      }
    }

    await execute('DELETE FROM "Category" WHERE id = $1', [id])

    await createAuditLog({
      adminId: access.userId!,
      action: 'DELETE_CATEGORY',
      targetResource: 'categories',
      targetId: id,
      details: { categoryName: category.name },
    })

    revalidatePath('/admin/categories')
    revalidatePath('/catalogo')
    revalidatePath('/colecciones')

    return { success: true }
  } catch (error: any) {
    if (error?.code === '23503') {
      return { success: false, error: 'No se puede eliminar este registro porque está siendo utilizado por otros elementos en el sistema (ej. productos, órdenes).' }
    }
    console.error('Error deleting category:', error)
    return { success: false, error: 'Error al eliminar categoría' }
  }
}

export async function getCategories() {
  try {
    const rows = await query<{
      id: string
      name: string
      slug: string
      description: string | null
      imageUrl: string | null
      isActive: boolean
      sortOrder: number
      product_count: string
    }>(
      `SELECT c.*,
              (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = c.id AND p."isVisible" = true) as product_count
       FROM "Category" c
       WHERE c."isActive" = true
       ORDER BY c."sortOrder" ASC`,
      []
    )

    const categories = rows.map((r) => {
      const { product_count, ...rest } = r
      return { ...rest, _count: { products: parseInt(product_count, 10) } }
    })

    return { success: true, data: categories }
  } catch (error) {
    console.error('Error fetching categories:', error)
    return { success: false, error: 'Error al obtener categorías', data: null }
  }
}

// ==================== BANNERS ====================

export async function createBanner(
  input: CreateBannerInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = createBannerSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const d = validation.data
    const now = new Date()

    const banner = await queryOne<{ id: string }>(
      `INSERT INTO "Banner" (id, title, subtitle, "imageUrl", "linkUrl", position, "sortOrder", "isActive", "startDate", "endDate", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       RETURNING id`,
      [
        d.title,
        d.subtitle ?? null,
        d.imageUrl,
        d.linkUrl ?? null,
        d.position ?? 'home_hero',
        d.sortOrder ?? 0,
        d.isActive ?? true,
        d.startDate ?? null,
        d.endDate ?? null,
        now,
      ]
    )

    if (!banner) {
      return { success: false, error: 'Error al crear banner' }
    }

    await createAuditLog({
      adminId: access.userId!,
      action: 'CREATE_BANNER',
      targetResource: 'banners',
      targetId: banner.id,
      details: { bannerTitle: input.title },
    })

    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true, data: { id: banner.id } }
  } catch (error) {
    console.error('Error creating banner:', error)
    return { success: false, error: 'Error al crear banner' }
  }
}

export interface BannerData {
  id: string
  title: string
  subtitle?: string | null
  imageUrl: string
  linkUrl?: string | null
}

export async function getActiveBanners(position?: string) {
  try {
    const now = new Date()

    const banners = position
      ? await query<BannerData>(
          `SELECT id, title, subtitle, "imageUrl", "linkUrl" FROM "Banner"
           WHERE "isActive" = true AND position = $1
             AND (( "startDate" IS NULL AND "endDate" IS NULL)
               OR ("startDate" <= $2 AND "endDate" IS NULL)
               OR ("startDate" IS NULL AND "endDate" >= $2)
               OR ("startDate" <= $2 AND "endDate" >= $2))
           ORDER BY "sortOrder" ASC`,
          [position, now]
        )
      : await query<BannerData>(
          `SELECT id, title, subtitle, "imageUrl", "linkUrl" FROM "Banner"
           WHERE "isActive" = true
             AND (( "startDate" IS NULL AND "endDate" IS NULL)
               OR ("startDate" <= $1 AND "endDate" IS NULL)
               OR ("startDate" IS NULL AND "endDate" >= $1)
               OR ("startDate" <= $1 AND "endDate" >= $1))
           ORDER BY "sortOrder" ASC`,
          [now]
        )

    return { success: true, data: banners }
  } catch (error) {
    console.error('Error fetching banners:', error)
    return { success: false, error: 'Error al obtener banners', data: null }
  }
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    await execute('DELETE FROM "Banner" WHERE id = $1', [id])

    await createAuditLog({
      adminId: access.userId!,
      action: 'DELETE_BANNER',
      targetResource: 'banners',
      targetId: id,
    })

    revalidatePath('/admin/banners')
    revalidatePath('/')

    return { success: true }
  } catch (error) {
    console.error('Error deleting banner:', error)
    return { success: false, error: 'Error al eliminar banner' }
  }
}

// ==================== AUDIT LOGS ====================

export async function getAuditLogs(options?: { limit?: number; action?: string }) {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: null }
    }

    const limit = options?.limit || 50

    const logs = options?.action
      ? await query<Record<string, unknown>>(
          `SELECT a.*, u.name as "admin_name", u.email as "admin_email"
           FROM "AuditLog" a
           JOIN "User" u ON u.id = a."adminId"
           WHERE a.action = $1
           ORDER BY a."createdAt" DESC
           LIMIT $2`,
          [options.action, limit]
        )
      : await query<Record<string, unknown>>(
          `SELECT a.*, u.name as "admin_name", u.email as "admin_email"
           FROM "AuditLog" a
           JOIN "User" u ON u.id = a."adminId"
           ORDER BY a."createdAt" DESC
           LIMIT $1`,
          [limit]
        )

    const formatted = logs.map((row) => {
      const { admin_name, admin_email, ...log } = row
      return {
        ...log,
        admin: { name: admin_name, email: admin_email },
      }
    })

    return { success: true, data: formatted }
  } catch (error) {
    console.error('Error fetching audit logs:', error)
    return { success: false, error: 'Error al obtener logs', data: null }
  }
}

// ==================== DASHBOARD STATS ====================

export interface WeeklySalesData {
  day: string
  ventas: number
  pedidos: number
}

export interface OrderStatusData {
  name: string
  value: number
  color: string
}

export interface TopProductData {
  name: string
  ventas: number
  ingresos: number
}

export interface MonthlySalesData {
  mes: string
  ingresos: number
  pedidos: number
}

export async function getDashboardStats(period: 'today' | '7d' | '30d' = '7d') {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error, data: null }
    }

    // Lazy cleanup for expired stock reservations
    await ensureInventoryIntegrity().catch(e => console.error(e))

    const now = new Date()

    // Calcular ventana de tiempo según período (Hoy = 1 día, 7d = 7 días, 30d = 30 días)
    const periodDays = period === 'today' ? 1 : period === '7d' ? 7 : 30
    
    // Intervalos SQL para consistencia total en America/Caracas
    // startOfPeriod: Medianoche de hace N días en Caracas
    const startOfPeriodSql = `(NOW() AT TIME ZONE 'America/Caracas')::date - ($1::int - 1 || ' days')::interval`
    // startOfPrevPeriod: Ventana anterior de la misma duración
    const startOfPrevPeriodSql = `(NOW() AT TIME ZONE 'America/Caracas')::date - ($1::int * 2 - 1 || ' days')::interval`

    const [
      totalOrdersRow,
      ordersThisMonthRow,
      ordersLastMonthRow,
      pendingOrdersRow,
      totalUsersRow,
      totalProductsRow,
      lowStockRow,
      revenueRow,
      weeklySalesRows,
      orderStatusRows,
      topProductRows,
      monthlySalesRows,
    ] = await Promise.all([
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM "Order"', []),
      queryOne<{ count: string }>(
        `SELECT COUNT(*)::text as count FROM "Order" WHERE "createdAt" >= ${startOfPeriodSql}`,
        [periodDays]
      ),
      queryOne<{ count: string }>(
        `SELECT COUNT(*)::text as count FROM "Order" 
         WHERE "createdAt" >= ${startOfPrevPeriodSql} 
           AND "createdAt" < ${startOfPeriodSql}`,
        [periodDays]
      ),
      queryOne<{ count: string }>(
        'SELECT COUNT(*)::text as count FROM "Order" WHERE status = $1',
        ['VERIFYING']
      ),
      queryOne<{ count: string }>(
        'SELECT COUNT(*)::text as count FROM "User" WHERE role = $1',
        ['USER']
      ),
      queryOne<{ count: string }>(
        'SELECT COUNT(*)::text as count FROM "Product" WHERE "isVisible" = true',
        []
      ),
      queryOne<{ count: string }>(
        'SELECT COUNT(*)::text as count FROM "Variant" WHERE stock < 3 AND stock > 0',
        []
      ),
      // Ingresos totales = Web (Order) + POS (POSSale) — Libro Mayor unificado
      queryOne<{ sum: string | null }>(
        `SELECT (
           COALESCE((
             SELECT SUM("totalUSD") FROM "Order"
             WHERE "createdAt" >= ${startOfPeriodSql}
               AND status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
           ), 0)
           +
           COALESCE((
             SELECT SUM("totalUSD") FROM "POSSale"
             WHERE "createdAt" >= ${startOfPeriodSql}
           ), 0)
         )::text AS sum`,
        [periodDays]
      ),
      // Ventas de la ventana de tiempo especificada — Web + POS (Libro Mayor)
      query<{ dow: string; ventas: string; pedidos: string }>(
        `SELECT
           CASE
             WHEN $1::int <= 7 THEN TO_CHAR(gs.day, 'Dy')
             ELSE TO_CHAR(gs.day, 'DD/MM')
           END AS dow,
           (
             COALESCE((
               SELECT SUM(o."totalUSD") FROM "Order" o
               WHERE DATE(o."createdAt" AT TIME ZONE 'America/Caracas') = gs.day
                 AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
             ), 0)
             +
             COALESCE((
               SELECT SUM(ps."totalUSD") FROM "POSSale" ps
               WHERE DATE(ps."createdAt" AT TIME ZONE 'America/Caracas') = gs.day
             ), 0)
           )::text AS ventas,
           (
             COALESCE((
               SELECT COUNT(*) FROM "Order" o
               WHERE DATE(o."createdAt" AT TIME ZONE 'America/Caracas') = gs.day
                 AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
             ), 0)
             +
             COALESCE((
               SELECT COUNT(*) FROM "POSSale" ps
               WHERE DATE(ps."createdAt" AT TIME ZONE 'America/Caracas') = gs.day
             ), 0)
           )::text AS pedidos
         FROM generate_series(
           (NOW() AT TIME ZONE 'America/Caracas')::date - ($1::int - 1 || ' days')::interval,
           (NOW() AT TIME ZONE 'America/Caracas')::date,
           INTERVAL '1 day'
         ) AS gs(day)
         ORDER BY gs.day ASC`,
        [periodDays]
      ),
      // Distribución de estados de pedidos activos
      query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text as count
         FROM "Order"
         WHERE status NOT IN ('CANCELLED')
         GROUP BY status`,
        []
      ),
      // Top 5 productos por ventas (últimos 30 días o período seleccionado) — incluye ventas online y POS
      query<{ name: string; ventas: string; ingresos: string }>(
        `SELECT
           name,
           SUM(quantity)::text AS ventas,
           SUM(ingresos)::text AS ingresos
         FROM (
           -- Ventas online (OrderItem)
           SELECT
             p.name,
             oi.quantity,
             (oi.quantity * oi."priceUSD") AS ingresos
           FROM "OrderItem" oi
           JOIN "Variant" v ON v.id = oi."variantId"
           JOIN "Product" p ON p.id = v."productId"
           JOIN "Order" o ON o.id = oi."orderId"
           WHERE o."createdAt" >= ${startOfPeriodSql}
             AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')

           UNION ALL

           -- Ventas POS (POSSaleItem)
           SELECT
             psi."productName" AS name,
             psi.quantity,
             (psi.quantity * psi."priceUSD") AS ingresos
           FROM "POSSaleItem" psi
           WHERE psi."createdAt" >= ${startOfPeriodSql}
         ) combined
         GROUP BY name
         ORDER BY SUM(quantity) DESC
         LIMIT 5`,
        [periodDays]
      ),
      // Ventas mensuales (últimos 12 meses) — Web + POS (Libro Mayor)
      query<{ mes: string; ingresos: string; pedidos: string }>(
        `SELECT
           TO_CHAR(gs.month, 'Mon YY') AS mes,
           (
             COALESCE((
               SELECT SUM(o."totalUSD") FROM "Order" o
               WHERE DATE_TRUNC('month', o."createdAt" AT TIME ZONE 'America/Caracas') = DATE_TRUNC('month', gs.month AT TIME ZONE 'America/Caracas')
                 AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
             ), 0)
             +
             COALESCE((
               SELECT SUM(ps."totalUSD") FROM "POSSale" ps
               WHERE DATE_TRUNC('month', ps."createdAt" AT TIME ZONE 'America/Caracas') = DATE_TRUNC('month', gs.month AT TIME ZONE 'America/Caracas')
             ), 0)
           )::text AS ingresos,
           (
             COALESCE((
               SELECT COUNT(*) FROM "Order" o
               WHERE DATE_TRUNC('month', o."createdAt" AT TIME ZONE 'America/Caracas') = DATE_TRUNC('month', gs.month AT TIME ZONE 'America/Caracas')
                 AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
             ), 0)
             +
             COALESCE((
               SELECT COUNT(*) FROM "POSSale" ps
               WHERE DATE_TRUNC('month', ps."createdAt" AT TIME ZONE 'America/Caracas') = DATE_TRUNC('month', gs.month AT TIME ZONE 'America/Caracas')
             ), 0)
           )::text AS pedidos
         FROM generate_series(
           DATE_TRUNC('month', NOW() AT TIME ZONE 'America/Caracas') - INTERVAL '11 months',
           DATE_TRUNC('month', NOW() AT TIME ZONE 'America/Caracas'),
           INTERVAL '1 month'
         ) AS gs(month)
         ORDER BY gs.month ASC`,
        []
      ),
    ])

    const totalOrders = parseInt(totalOrdersRow?.count ?? '0', 10)
    const ordersThisMonth = parseInt(ordersThisMonthRow?.count ?? '0', 10)
    const ordersLastMonth = parseInt(ordersLastMonthRow?.count ?? '0', 10)
    const pendingOrders = parseInt(pendingOrdersRow?.count ?? '0', 10)
    const totalUsers = parseInt(totalUsersRow?.count ?? '0', 10)
    const totalProducts = parseInt(totalProductsRow?.count ?? '0', 10)
    const lowStockVariants = parseInt(lowStockRow?.count ?? '0', 10)
    const revenueThisMonth = Number(revenueRow?.sum ?? 0)

    // Map day-of-week abbreviation (English) to Spanish
    const dowMap: Record<string, string> = {
      Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue',
      Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom',
    }
    const weeklySales: WeeklySalesData[] = weeklySalesRows.map((r) => ({
      day: dowMap[r.dow] ?? r.dow,
      ventas: Number(r.ventas),
      pedidos: Number(r.pedidos),
    }))

    // Map DB status to display name and color
    const statusConfig: Record<string, { name: string; color: string }> = {
      PENDING_PAYMENT: { name: 'Pend. Pago', color: '#eab308' },
      VERIFYING:       { name: 'Verificando', color: '#f97316' },
      APPROVED:        { name: 'Aprobados', color: '#22c55e' },
      PACKING:         { name: 'Empacando', color: '#06b6d4' },
      SHIPPED:         { name: 'Enviados', color: '#3b82f6' },
      DELIVERED:       { name: 'Entregados', color: '#8b5cf6' },
    }
    const orderStatus: OrderStatusData[] = orderStatusRows
      .filter((r) => statusConfig[r.status])
      .map((r) => ({
        name: statusConfig[r.status].name,
        value: Number(r.count),
        color: statusConfig[r.status].color,
      }))

    const topProducts: TopProductData[] = topProductRows.map((r) => ({
      name: r.name,
      ventas: Number(r.ventas),
      ingresos: Number(r.ingresos),
    }))

    const monthlySales: MonthlySalesData[] = monthlySalesRows.map((r) => ({
      mes: r.mes,
      ingresos: Number(r.ingresos),
      pedidos: Number(r.pedidos),
    }))

    return {
      success: true,
      data: {
        totalOrders,
        ordersThisMonth,
        ordersLastMonth,
        orderGrowth:
          ordersLastMonth > 0
            ? (((ordersThisMonth - ordersLastMonth) / ordersLastMonth) * 100).toFixed(1)
            : '100',
        pendingOrders,
        totalUsers,
        totalProducts,
        lowStockVariants,
        revenueThisMonth,
        weeklySales,
        orderStatus,
        topProducts,
        monthlySales,
      },
    }
  } catch (error) {
    console.error('Error fetching dashboard stats:', error)
    return { success: false, error: 'Error al obtener estadísticas', data: null }
  }
}

// ==================== PUBLIC: GET STORE CONFIG (for checkout) ====================

export async function getPublicStoreConfig() {
  try {
    const settings = await queryOne<Record<string, unknown>>(
      'SELECT * FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    if (!settings) {
      return {
        success: true,
        data: {
          exchangeRate: 40,
          shippingCostUSD: 5,
          freeShippingMinUSD: 100,
          enabledPaymentMethods: ['PAGO_MOVIL', 'TRANSFERENCIA', 'EFECTIVO'],
          bankInfo: null,
          enabledShippingStates: VENEZUELA_STATES,
        },
      }
    }

    const enabledMethods: string[] = []
    if (settings.paymentPagoMovil) enabledMethods.push('PAGO_MOVIL')
    if (settings.paymentTransferencia) enabledMethods.push('TRANSFERENCIA')
    if (settings.paymentPaypal) enabledMethods.push('PAYPAL')
    if (settings.paymentZinli) enabledMethods.push('ZINLI')
    if (settings.paymentZelle) enabledMethods.push('ZELLE')
    if (settings.paymentEfectivo) enabledMethods.push('EFECTIVO')

    const enabledShippingStates = Array.isArray(settings.enabledShippingStates)
      ? (settings.enabledShippingStates as string[])
      : VENEZUELA_STATES

    const s = settings as Record<string, unknown>
    return {
      success: true,
      data: {
        exchangeRate: Number(settings.exchangeRateUSD ?? 40),
        shippingCostUSD: Number(settings.defaultShippingUSD) || 5,
        freeShippingMinUSD: settings.freeShippingMinUSD
          ? Number(settings.freeShippingMinUSD)
          : 100,
        enabledPaymentMethods: enabledMethods,
        enabledShippingStates,
        bankInfo: {
          PAGO_MOVIL: {
            phone: String(s.pagoMovilPhone ?? ''),
            bank: String(s.pagoMovilBank ?? ''),
            cedula: String(s.pagoMovilCedula ?? ''),
          },
          TRANSFERENCIA: {
            bank: String(s.bankName ?? ''),
            account: String(s.bankAccountNumber ?? ''),
            holder: String(s.bankAccountHolder ?? ''),
            cedula: String(s.bankAccountCedula ?? ''),
          },
          ZELLE: {
            email: String(s.zelleEmail ?? ''),
            holder: String(s.zelleHolder ?? ''),
          },
        },
      },
    }
  } catch (error) {
    console.error('Error fetching public store config:', error)
    return { success: false, error: 'Error al obtener configuración', data: null }
  }
}

// ==================== SHIPPING STATES ====================

export interface ShippingStateConfig {
  state: string
  priceUSD: number
}

export async function getShippingStates(): Promise<
  ActionResult<{ allStates: string[]; enabledStates: ShippingStateConfig[] }>
> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const settings = await queryOne<{ enabledShippingStates: unknown }>(
      'SELECT "enabledShippingStates" FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    let enabledStates: ShippingStateConfig[] = []
    const raw = settings?.enabledShippingStates

    if (Array.isArray(raw)) {
      if (raw.length > 0 && typeof raw[0] === 'string') {
        enabledStates = (raw as string[]).map(s => ({ state: s, priceUSD: 5 }))
      } else {
        enabledStates = raw as ShippingStateConfig[]
      }
    } else {
      enabledStates = VENEZUELA_STATES.map(s => ({ state: s, priceUSD: 5 }))
    }

    return {
      success: true,
      data: {
        allStates: VENEZUELA_STATES,
        enabledStates,
      },
    }
  } catch (error) {
    console.error('Error fetching shipping states:', error)
    return { success: false, error: 'Error al obtener estados de envío' }
  }
}

export async function updateShippingStates(enabledStates: ShippingStateConfig[]): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validStates = enabledStates.filter((s) => VENEZUELA_STATES.includes(s.state))
    const now = new Date()

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    if (existing) {
      await execute(
        `UPDATE "SystemSettings" SET "enabledShippingStates" = $1::jsonb, "updatedAt" = $2 WHERE id = 'settings'`,
        [JSON.stringify(validStates), now]
      )
    } else {
      await execute(
        `INSERT INTO "SystemSettings" (id, "exchangeRateUSD", "enabledShippingStates", "updatedAt")
         VALUES ('settings', 40, $1::jsonb, $2)`,
        [JSON.stringify(validStates), now]
      )
    }

    revalidatePath('/admin/shipping-states')
    revalidatePath('/checkout')
    revalidatePath('/direcciones')

    return { success: true }
  } catch (error) {
    console.error('Error updating shipping states:', error)
    return { success: false, error: 'Error al actualizar estados de envío' }
  }
}

export async function getEnabledShippingStates(): Promise<ShippingStateConfig[]> {
  try {
    const settings = await queryOne<{ enabledShippingStates: unknown }>(
      'SELECT "enabledShippingStates" FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    const raw = settings?.enabledShippingStates
    if (Array.isArray(raw)) {
      if (raw.length > 0 && typeof raw[0] === 'string') {
        return (raw as string[]).map(s => ({ state: s, priceUSD: 5 }))
      }
      return raw as ShippingStateConfig[]
    }
    return VENEZUELA_STATES.map(s => ({ state: s, priceUSD: 5 }))
  } catch {
    return VENEZUELA_STATES.map(s => ({ state: s, priceUSD: 5 }))
  }
}

// ── T1: Reportes Financieros Cruzados (Web + POS) ───────────────────────────

export type FinancialPeriod = 'day' | 'week' | 'month'

export interface FinancialReport {
  period: FinancialPeriod
  webSalesUSD: number
  posSalesUSD: number
  totalSalesUSD: number
  totalSalesVES: number
  exchangeRate: number
  webOrderCount: number
  /** Número de ventas POS individuales (no turnos) */
  posSaleCount: number
}

export async function getFinancialReports(period: FinancialPeriod): Promise<{ success: boolean; data?: FinancialReport; error?: string }> {
  try {
    const access = await checkAdminOnly()
    if (!access.authorized) return { success: false, error: access.error }

    // Intervalo en días (Hoy = 1, week = 7, month = 30)
    const periodDaysMap: Record<FinancialPeriod, number> = {
      day:   1,
      week:  7,
      month: 30,
    }
    const days = periodDaysMap[period]
    const startOfPeriodSql = `(NOW() AT TIME ZONE 'America/Caracas')::date - ($1::int - 1 || ' days')::interval`

    // Web sales: órdenes en proceso o finalizadas en el período (mismos estados que el Dashboard)
    const webRow = await queryOne<{ total: string; count: string }>(
      `SELECT
         COALESCE(SUM("totalUSD"), 0)::text AS total,
         COUNT(*)::text                     AS count
       FROM "Order"
       WHERE status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
         AND "createdAt" >= ${startOfPeriodSql}`,
      [days]
    )

    // POS sales: ventas individuales del POS en el período (POSSale es la fuente de verdad granular)
    const posRow = await queryOne<{ total: string; count: string }>(
      `SELECT
         COALESCE(SUM("totalUSD"), 0)::text AS total,
         COUNT(*)::text                     AS count
       FROM "POSSale"
       WHERE "createdAt" >= ${startOfPeriodSql}`,
      [days]
    )

    // Tasa de cambio actual
    const settings = await queryOne<{ exchangeRateUSD: string | null }>(
      `SELECT "exchangeRateUSD" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    )
    const exchangeRate = Number(settings?.exchangeRateUSD ?? 40)

    const webSalesUSD  = Number(webRow?.total ?? 0)
    const posSalesUSD  = Number(posRow?.total ?? 0)
    const totalSalesUSD = webSalesUSD + posSalesUSD

    return {
      success: true,
      data: {
        period,
        webSalesUSD,
        posSalesUSD,
        totalSalesUSD,
        totalSalesVES: totalSalesUSD * exchangeRate,
        exchangeRate,
        webOrderCount: Number(webRow?.count ?? 0),
        posSaleCount: Number(posRow?.count ?? 0),
      },
    }
  } catch (err) {
    console.error('[Admin] getFinancialReports error:', err)
    return { success: false, error: 'Error al obtener reporte financiero' }
  }
}

// ── Reporte de desglose de CashShifts (Cierre Z) ────────────────────────────

export interface CashShiftReport {
  id: string
  cashierName: string
  cashierEmail: string
  startTime: Date
  endTime: Date | null
  initialAmount: number
  finalAmount: number | null
  totalSales: number
  difference: number | null // finalAmount - (initialAmount + totalSales)
  status: 'OPEN' | 'CLOSED'
  notes: string | null
}

export async function getCashShiftReports(limit = 50): Promise<{ success: boolean; data?: CashShiftReport[]; error?: string }> {
  try {
    const access = await checkAdminOnly()
    if (!access.authorized) return { success: false, error: access.error }

    const rows = await query<{
      id: string
      cashierName: string | null
      cashierEmail: string
      startTime: Date
      endTime: Date | null
      initialAmount: string
      finalAmount: string | null
      totalSales: string
      status: string
      notes: string | null
    }>(
      `SELECT
         cs.id,
         u.name            AS "cashierName",
         u.email           AS "cashierEmail",
         cs."startTime",
         cs."endTime",
         cs."initialAmount"::text,
         cs."finalAmount"::text,
         cs."totalSales"::text,
         cs.status,
         cs.notes
       FROM "CashShift" cs
       JOIN "User" u ON u.id = cs."userId"
       ORDER BY cs."startTime" DESC
       LIMIT $1`,
      [limit]
    )

    return {
      success: true,
      data: rows.map(r => {
        const init   = Number(r.initialAmount)
        const sales  = Number(r.totalSales)
        const fin    = r.finalAmount ? Number(r.finalAmount) : null
        return {
          id: r.id,
          cashierName: r.cashierName ?? 'Cajero',
          cashierEmail: r.cashierEmail,
          startTime: r.startTime,
          endTime: r.endTime,
          initialAmount: init,
          finalAmount: fin,
          totalSales: sales,
          // Diferencia: efectivo real al cierre vs. lo esperado (inicial + ventas)
          difference: fin !== null ? fin - (init + sales) : null,
          status: r.status as 'OPEN' | 'CLOSED',
          notes: r.notes,
        }
      }),
    }
  } catch (err) {
    console.error('[Admin] getCashShiftReports error:', err)
    return { success: false, error: 'Error al obtener los turnos de caja' }
  }
}
