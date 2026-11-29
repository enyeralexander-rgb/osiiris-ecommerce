'use server'

import { query, queryOne, execute, getClient } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

type ActionResult<T = null> = {
  success: boolean
  data?: T
  error?: string
}

const createAddressSchema = z.object({
  label: z.string().min(1, 'El nombre es requerido').max(50),
  fullName: z.string().min(1, 'El nombre del destinatario es requerido'),
  phone: z.string().min(10, 'Teléfono inválido'),
  state: z.string().min(1, 'El estado es requerido'),
  city: z.string().min(1, 'La ciudad es requerida'),
  address: z.string().min(10, 'La dirección debe tener al menos 10 caracteres'),
  reference: z.string().optional(),
  zipCode: z.string().optional(),
  isDefault: z.boolean().optional(),
})

type CreateAddressInput = z.infer<typeof createAddressSchema>

type AddressRow = {
  id: string
  label: string
  fullName: string
  phone: string
  state: string
  city: string
  address: string
  reference: string | null
  zipCode: string | null
  isDefault: boolean
}

export async function getUserAddresses(): Promise<ActionResult<AddressRow[]>> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const addresses = await query<AddressRow>(
      `SELECT id, label, "fullName", phone, state, city, address, reference, "zipCode", "isDefault"
       FROM "Address" WHERE "userId" = $1
       ORDER BY "isDefault" DESC, "createdAt" DESC`,
      [session.user.id]
    )

    return { success: true, data: addresses }
  } catch (error) {
    console.error('Get addresses error:', error)
    return { success: false, error: 'Error al obtener direcciones' }
  }
}

export async function createAddress(input: CreateAddressInput): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const validation = createAddressSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0].message }
    }

    const data = validation.data
    const client = await getClient()

    try {
      await client.query('BEGIN')

      if (data.isDefault) {
        await client.query(
          'UPDATE "Address" SET "isDefault" = false WHERE "userId" = $1 AND "isDefault" = true',
          [session.user.id]
        )
      }

      const countResult = await client.query(
        'SELECT COUNT(*)::int as c FROM "Address" WHERE "userId" = $1',
        [session.user.id]
      )
      const existingCount = countResult.rows[0]?.c ?? 0
      const isDefault = data.isDefault ?? existingCount === 0

      const result = await client.query(
        `INSERT INTO "Address" (id, "userId", label, "fullName", phone, state, city, address, reference, "zipCode", "isDefault", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
         RETURNING id`,
        [
          session.user.id,
          data.label,
          data.fullName,
          data.phone,
          data.state,
          data.city,
          data.address,
          data.reference || null,
          data.zipCode || null,
          isDefault,
        ]
      )

      await client.query('COMMIT')
      const id = result.rows[0].id

      revalidatePath('/checkout')
      revalidatePath('/perfil')

      return { success: true, data: { id } }
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Create address error:', error)
    return { success: false, error: 'Error al crear la dirección' }
  }
}

export async function updateAddress(
  id: string,
  input: Partial<CreateAddressInput>
): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const existing = await queryOne<{ id: string; isDefault: boolean }>(
      'SELECT id, "isDefault" FROM "Address" WHERE id = $1 AND "userId" = $2',
      [id, session.user.id]
    )

    if (!existing) {
      return { success: false, error: 'Dirección no encontrada' }
    }

    if (input.isDefault) {
      await execute(
        'UPDATE "Address" SET "isDefault" = false WHERE "userId" = $1 AND "isDefault" = true',
        [session.user.id]
      )
    }

    const updates: string[] = ['"updatedAt" = NOW()']
    const values: unknown[] = []
    let i = 1

    if (input.label !== undefined) { updates.push(`label = $${i++}`); values.push(input.label) }
    if (input.fullName !== undefined) { updates.push(`"fullName" = $${i++}`); values.push(input.fullName) }
    if (input.phone !== undefined) { updates.push(`phone = $${i++}`); values.push(input.phone) }
    if (input.state !== undefined) { updates.push(`state = $${i++}`); values.push(input.state) }
    if (input.city !== undefined) { updates.push(`city = $${i++}`); values.push(input.city) }
    if (input.address !== undefined) { updates.push(`address = $${i++}`); values.push(input.address) }
    if (input.reference !== undefined) { updates.push(`reference = $${i++}`); values.push(input.reference || null) }
    if (input.zipCode !== undefined) { updates.push(`"zipCode" = $${i++}`); values.push(input.zipCode || null) }
    if (input.isDefault !== undefined) { updates.push(`"isDefault" = $${i++}`); values.push(input.isDefault) }

    if (values.length > 1) {
      values.push(id)
      await execute(`UPDATE "Address" SET ${updates.join(', ')} WHERE id = $${i}`, values)
    }

    revalidatePath('/checkout')
    revalidatePath('/perfil')

    return { success: true }
  } catch (error) {
    console.error('Update address error:', error)
    return { success: false, error: 'Error al actualizar la dirección' }
  }
}

export async function deleteAddress(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const existing = await queryOne<{ id: string; isDefault: boolean }>(
      'SELECT id, "isDefault" FROM "Address" WHERE id = $1 AND "userId" = $2',
      [id, session.user.id]
    )

    if (!existing) {
      return { success: false, error: 'Dirección no encontrada' }
    }

    await execute('DELETE FROM "Address" WHERE id = $1', [id])

    if (existing.isDefault) {
      const another = await queryOne<{ id: string }>(
        'SELECT id FROM "Address" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 1',
        [session.user.id]
      )
      if (another) {
        await execute('UPDATE "Address" SET "isDefault" = true, "updatedAt" = NOW() WHERE id = $1', [another.id])
      }
    }

    revalidatePath('/checkout')
    revalidatePath('/perfil')

    return { success: true }
  } catch (error) {
    console.error('Delete address error:', error)
    return { success: false, error: 'Error al eliminar la dirección' }
  }
}

export async function setDefaultAddress(id: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const existing = await queryOne(
      'SELECT id FROM "Address" WHERE id = $1 AND "userId" = $2',
      [id, session.user.id]
    )

    if (!existing) {
      return { success: false, error: 'Dirección no encontrada' }
    }

    await execute(
      'UPDATE "Address" SET "isDefault" = false WHERE "userId" = $1 AND "isDefault" = true',
      [session.user.id]
    )
    await execute(
      'UPDATE "Address" SET "isDefault" = true, "updatedAt" = NOW() WHERE id = $1',
      [id]
    )

    revalidatePath('/checkout')
    revalidatePath('/perfil')

    return { success: true }
  } catch (error) {
    console.error('Set default address error:', error)
    return { success: false, error: 'Error al actualizar la dirección' }
  }
}
