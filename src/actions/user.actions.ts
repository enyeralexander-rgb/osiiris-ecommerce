'use server'

import { query, queryOne, execute, getClient } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface BankingDetailsInput {
  pagoMovilPhone: string | null
  pagoMovilBank: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountType: string | null
  zelleEmail: string | null
  zelleHolder: string | null
}

export async function saveBankingDetails(input: BankingDetailsInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'No autenticado' }
    }

    const userId = session.user.id

    const existingDetails = await queryOne<{ lastUserUpdate: Date | null }>(
      'SELECT "lastUserUpdate" FROM "UserBankingDetails" WHERE "userId" = $1',
      [userId]
    )

    if (existingDetails?.lastUserUpdate) {
      const lastUpdate = new Date(existingDetails.lastUserUpdate)
      const now = new Date()
      const diffTime = Math.abs(now.getTime() - lastUpdate.getTime())
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffDays < 7) {
        return { success: false, error: `Solo puedes editar tus datos bancarios una vez cada 7 días. Faltan ${7 - diffDays} días.` }
      }
    }

    const now = new Date()

    if (existingDetails) {
      await execute(
        `UPDATE "UserBankingDetails" SET
          "pagoMovilPhone" = $1, "pagoMovilBank" = $2, "bankName" = $3, "bankAccountNumber" = $4,
          "bankAccountType" = $5, "zelleEmail" = $6, "zelleHolder" = $7,
          "lastUserUpdate" = $8, "updatedAt" = $8
         WHERE "userId" = $9`,
        [
          input.pagoMovilPhone,
          input.pagoMovilBank,
          input.bankName,
          input.bankAccountNumber,
          input.bankAccountType,
          input.zelleEmail,
          input.zelleHolder,
          now,
          userId,
        ]
      )
    } else {
      await execute(
        `INSERT INTO "UserBankingDetails" (id, "userId", "pagoMovilPhone", "pagoMovilBank", "bankName", "bankAccountNumber",
          "bankAccountType", "zelleEmail", "zelleHolder", "lastUserUpdate", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $9)`,
        [
          userId,
          input.pagoMovilPhone,
          input.pagoMovilBank,
          input.bankName,
          input.bankAccountNumber,
          input.bankAccountType,
          input.zelleEmail,
          input.zelleHolder,
          now,
        ]
      )
    }


    const userUpdateParts: string[] = []
    const userUpdateValues: unknown[] = []
    let ui = 1

    if (input.pagoMovilPhone) {
      userUpdateParts.push(`phone = $${ui++}`)
      userUpdateValues.push(input.pagoMovilPhone)
    }

    if (userUpdateParts.length > 0) {
      userUpdateValues.push(userId)
      await execute(
        `UPDATE "User" SET ${userUpdateParts.join(', ')}, "updatedAt" = NOW() WHERE id = $${ui}`,
        userUpdateValues
      )
    }

    revalidatePath('/perfil')

    return { success: true }
  } catch (error) {
    console.error('Error saving banking details:', error)
    return { success: false, error: 'Error al guardar los datos bancarios' }
  }
}

interface UpdateProfileInput {
  name?: string
  lastName?: string
  phone?: string
  cedula?: string
}

export async function updateProfile(input: UpdateProfileInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'No autenticado' }
    }

    const userId = session.user.id

    const currentUser = await queryOne<{ cedula: string | null }>(
      'SELECT cedula FROM "User" WHERE id = $1',
      [userId]
    )

    const updateParts: string[] = ['"updatedAt" = NOW()']
    const values: unknown[] = []
    let i = 1

    if (input.name !== undefined) { updateParts.push(`name = $${i++}`); values.push(input.name) }
    if (input.lastName !== undefined) { updateParts.push(`"lastName" = $${i++}`); values.push(input.lastName) }
    if (input.phone !== undefined) { updateParts.push(`phone = $${i++}`); values.push(input.phone) }
    if (input.cedula && !currentUser?.cedula) { updateParts.push(`cedula = $${i++}`); values.push(input.cedula) }

    if (values.length > 0) {
      values.push(userId)
      await execute(`UPDATE "User" SET ${updateParts.join(', ')} WHERE id = $${i}`, values)
    }

    revalidatePath('/perfil')

    return { success: true }
  } catch (error) {
    console.error('Error updating profile:', error)
    return { success: false, error: 'Error al actualizar el perfil' }
  }
}

export async function deleteUserAccount(): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'No autenticado' }
    }

    const userId = session.user.id

    // Check rate limit: user wants max 2 creations/deletions per day per email/cedula
    const currentUser = await queryOne<{ email: string; cedula: string | null }>(
      'SELECT email, cedula FROM "User" WHERE id = $1',
      [userId]
    )

    if (!currentUser) {
      return { success: false, error: 'Usuario no encontrado' }
    }

    // Check how many deletions today for this email or cedula
    const deleteCount = await queryOne<{ count: number | string }>(
      `SELECT count(*) as count FROM "DeletedAccountLog"
       WHERE (email = $1 OR ($2::text IS NOT NULL AND cedula = $2))
       AND "deletedAt" >= NOW() - INTERVAL '24 HOURS'`,
      [currentUser.email, currentUser.cedula]
    )

    if (deleteCount && Number(deleteCount.count) >= 2) {
      return { 
        success: false, 
        error: 'Por razones de seguridad, has alcanzado el límite de borrado de cuenta para hoy. Intenta de nuevo en 24 horas.' 
      }
    }

    // Backup essential info before nullifying
    const userSnapshot = await queryOne('SELECT * FROM "User" WHERE id = $1', [userId])
    const addressesSnapshot = await query('SELECT * FROM "Address" WHERE "userId" = $1', [userId])
    const bankingSnapshot = await queryOne('SELECT * FROM "UserBankingDetails" WHERE "userId" = $1', [userId])

    const historyData = JSON.stringify({
      user: userSnapshot,
      addresses: addressesSnapshot,
      banking: bankingSnapshot
    })

    const newAnonEmail = `deleted_${Date.now()}_${userId}@anonymized.local`

    // Transaction to safely perform the soft/hard pseudo-delete
    const client = await getClient()
    try {
      await client.query('BEGIN')

      // 1. Insert into Audit Log
      await client.query(
        `INSERT INTO "DeletedAccountLog" (id, "originalUserId", email, cedula, "historyData", "deletedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4::jsonb, NOW())`,
        [userId, currentUser.email, currentUser.cedula, historyData]
      )

      // 2. Erase PII to release unique constraints (email, cedula), keeping orders intact
      await client.query(
        `UPDATE "User"
         SET email = $1, cedula = NULL, password = NULL, "googleId" = NULL, name = 'Usuario Borrado', "lastName" = NULL, phone = NULL
         WHERE id = $2`,
        [newAnonEmail, userId]
      )

      // 3. Clear sessions and oauth bindings that could allow automatic login
      await client.query('DELETE FROM "Session" WHERE "userId" = $1', [userId])
      await client.query('DELETE FROM "Account" WHERE "userId" = $1', [userId])
      // 4. Clear their banking details actively (already backed up)
      await client.query('DELETE FROM "UserBankingDetails" WHERE "userId" = $1', [userId])
      
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }

    return { success: true }
  } catch (error: any) {
    if (error?.code === '23503') {
      return { success: false, error: 'No se puede eliminar este registro porque está siendo utilizado por otros elementos en el sistema (ej. productos, órdenes).' }
    }
    console.error('Error deleting account:', error)
    return { success: false, error: 'Error del servidor al eliminar la cuenta.' }
  }
}

export async function updatePasswordFromProfile(currentPassword: string, newPassword: string): Promise<ActionResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'No autenticado' }
  }
  
  // Can only change password if signed in via credentials (not Google)
  const isGoogleAccount = await queryOne('SELECT id FROM "Account" WHERE "userId" = $1 AND provider = $2', [session.user.id, 'google'])
  if (isGoogleAccount) {
    return { success: false, error: 'Las cuentas creadas con Google no pueden cambiar su contraseña' }
  }

  const currentUser = await queryOne<{ password: string | null }>('SELECT password FROM "User" WHERE id = $1', [session.user.id])
  if (!currentUser || !currentUser.password) {
     return { success: false, error: 'Usuario inválido o no tiene contraseña registrada' }
  }

  const bcrypt = await import('bcryptjs')
  const isValid = await bcrypt.default.compare(currentPassword, currentUser.password)
  
  if (!isValid) {
    return { success: false, error: 'La contraseña actual es incorrecta' }
  }

  if (newPassword.length < 8 || !/\d/.test(newPassword) || !/[@$!%*?&.]/.test(newPassword)) {
    return { success: false, error: 'La nueva contraseña no cumple los requisitos' }
  }

  const hashedNew = await bcrypt.default.hash(newPassword, 12)
  await execute('UPDATE "User" SET password = $1, "updatedAt" = NOW() WHERE id = $2', [hashedNew, session.user.id])
  
  return { success: true }
}

export async function updateEmailFromProfile(newEmail: string): Promise<ActionResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'No autenticado' }
  }

  const isGoogleAccount = await queryOne('SELECT id FROM "Account" WHERE "userId" = $1 AND provider = $2', [session.user.id, 'google'])
  if (isGoogleAccount) {
    return { success: false, error: 'No puedes cambiar el correo de una cuenta vinculada con Google' }
  }

  // Basic email validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return { success: false, error: 'Formato de correo electrónico inválido' }
  }

  const existing = await queryOne('SELECT id FROM "User" WHERE email = $1', [newEmail])
  if (existing) {
    return { success: false, error: 'Este correo ya se encuentra registrado por otro usuario' }
  }

  await execute('UPDATE "User" SET email = $1, "updatedAt" = NOW() WHERE id = $2', [newEmail, session.user.id])
  
  revalidatePath('/perfil')

  return { success: true }
}
