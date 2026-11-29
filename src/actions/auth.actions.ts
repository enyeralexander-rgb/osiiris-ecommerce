'use server'

import { signIn, signOut, auth } from '@/lib/auth'
import { queryOne, getClient, execute } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { sendEmail, emailTemplates } from '@/lib/email'
import { rateLimitAction } from '@/lib/rate-limit'

export interface RegisterResult {
  success: boolean
  error?: string
}

export interface LoginResult {
  success: boolean
  error?: string
  redirectTo?: string
}

export async function registerUser(formData: FormData): Promise<RegisterResult> {
  const name = formData.get('name') as string
  const lastName = formData.get('lastName') as string
  const email = formData.get('email') as string
  const cedula = formData.get('cedula') as string
  const phone = formData.get('phone') as string
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  // Rate Limiting (Brute force protection)
  const ratelimitResult = await rateLimitAction('register', { limit: 5 })
  if (!ratelimitResult.success) {
    return { success: false, error: 'Seguridad OSIIRIS: Demasiados intentos. Intenta en 1 minuto.' }
  }

  // Validation
  if (!name || !lastName || !email || !cedula || !phone || !password) {
    return { success: false, error: 'Todos los campos son requeridos' }
  }

  // Password validation: min 8 chars, 1 number, 1 special character
  if (password.length < 8) {
    return { success: false, error: 'La contraseña debe tener al menos 8 caracteres' }
  }

  if (!/\d/.test(password)) {
    return { success: false, error: 'La contraseña debe contener al menos 1 número' }
  }

  if (!/[@$!%*?&.]/.test(password)) {
    return { success: false, error: 'La contraseña debe contener al menos 1 carácter especial (@$!%*?&.)' }
  }

  if (password !== confirmPassword) {
    return { success: false, error: 'Las contraseñas no coinciden' }
  }

  // Check if user exists
  const existingUser = await queryOne('SELECT id FROM "User" WHERE email = $1', [email])

  if (existingUser) {
    return { success: false, error: 'Este email ya está registrado' }
  }

  // Rate limit check: max 2 deletions/creations per day for this email OR cedula
  const deleteCount = await queryOne<{ count: number | string }>(
    `SELECT count(*) as count FROM "DeletedAccountLog"
     WHERE (email = $1 OR cedula = $2)
     AND "deletedAt" >= NOW() - INTERVAL '24 HOURS'`,
    [email, cedula]
  )

  if (deleteCount && Number(deleteCount.count) >= 2) {
    return { success: false, error: 'Por razones de seguridad, has superado el límite de creación de cuentas para este correo o cédula hoy.' }
  }

  // Check unique cedula constraint
  const existingCedula = await queryOne('SELECT id FROM "User" WHERE cedula = $1', [cedula])
  if (existingCedula) {
    return { success: false, error: 'Esta cédula ya está registrada en otra cuenta' }
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 12)

  try {
    const client = await getClient()
    try {
      await client.query('BEGIN')
      const userResult = await client.query(
        `INSERT INTO "User" (id, name, "lastName", email, cedula, phone, password, role, "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, 'USER', NOW(), NOW())
         RETURNING id`,
        [name, lastName, email, cedula, phone, hashedPassword]
      )
      const userId = userResult.rows[0].id
      await client.query(
        `INSERT INTO "Wishlist" (id, "userId", title, "publicToken", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, 'Mi Lista de Deseos', gen_random_uuid()::text, NOW(), NOW())`,
        [userId]
      )
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }

    return { success: true }
  } catch {
    return { success: false, error: 'Error al crear la cuenta. Intenta de nuevo.' }
  }
}

export async function loginWithCredentials(formData: FormData, callbackUrl?: string): Promise<LoginResult> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { success: false, error: 'Email y contraseña son requeridos' }
  }

  // Rate Limiting (Brute force protection)
  const ratelimitResult = await rateLimitAction('login', { limit: 5 })
  if (!ratelimitResult.success) {
    return { success: false, error: 'Seguridad OSIIRIS: Demasiados intentos. Intenta en 1 minuto.' }
  }

  try {
    const user = await queryOne<{ id: string; role: string; password: string | null; isBlacklisted: boolean }>(
      'SELECT id, role, password, "isBlacklisted" FROM "User" WHERE email = $1',
      [email]
    )

    if (!user || !user.password) {
      return { success: false, error: 'Email o contraseña incorrectos' }
    }

    if (user.isBlacklisted) {
      return { success: false, error: 'Tu cuenta ha sido suspendida. Contacta al soporte.' }
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      return { success: false, error: 'Email o contraseña incorrectos' }
    }

    const rawCallback = callbackUrl || '/'
    const redirectTo = rawCallback.startsWith('/') && !rawCallback.startsWith('//')
      ? rawCallback
      : '/'

    await signIn('credentials', {
      email,
      password,
      redirectTo,
    })

    return { success: true, redirectTo }
  } catch (error) {
    const err = error as Error & { digest?: string; type?: string }

    // NEXT_REDIRECT es el comportamiento normal tras un login exitoso
    if (err?.digest?.startsWith('NEXT_REDIRECT') || err?.message?.includes('NEXT_REDIRECT')) {
      throw error
    }

    const errorMessage = err?.message || ''
    const errorType = err?.type || ''

    if (errorType === 'CredentialsSignin' || errorMessage.includes('CredentialsSignin')) {
      return { success: false, error: 'Email o contraseña incorrectos' }
    }

    // Error de conexión a la DB
    if (errorMessage.includes('connect ECONNREFUSED') || errorMessage.includes('ENOTFOUND') || errorMessage.includes('pool')) {
      return { success: false, error: 'Error de conexión al servidor. Por favor intenta en unos minutos.' }
    }

    console.error('Login error:', { message: errorMessage, type: errorType })
    return { success: false, error: 'Error inesperado al iniciar sesión. Por favor intenta de nuevo.' }
  }
}

export async function loginWithGoogle(callbackUrl?: string) {
  const rawCallback = callbackUrl || '/'
  const safeCallback = rawCallback.startsWith('/') && !rawCallback.startsWith('//')
    ? rawCallback
    : '/'
  await signIn('google', { redirectTo: safeCallback })
}

export async function logout() {
  await signOut({ redirectTo: '/login' })
}

// Get current session (for client components)
export async function getSession() {
  return await auth()
}

// Check if email exists in the database
export async function checkEmailExists(email: string): Promise<{ success: boolean; exists: boolean }> {
  // Solo disponible durante registro — no revelar si email existe en login
  const session = await auth()
  if (!session?.user) {
    // Sin sesión: retornar false siempre para evitar enumeración
    return { success: true, exists: false }
  }
  try {
    const user = await queryOne('SELECT id FROM "User" WHERE email = $1', [email])
    return { success: true, exists: !!user }
  } catch {
    return { success: false, exists: false }
  }
}

export async function requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await queryOne<{ id: string; name: string }>('SELECT id, name FROM "User" WHERE email = $1', [email])
    if (!user) {
      // Retornar success para evitar enumeración de correos
      return { success: true }
    }

    const token = crypto.randomUUID()
    const expires = new Date(Date.now() + 1 * 60 * 60 * 1000) // 1 hora

    const client = await getClient()
    try {
      await client.query('BEGIN')
      await client.query('DELETE FROM "VerificationToken" WHERE identifier = $1', [email])
      await client.query(
        'INSERT INTO "VerificationToken" (identifier, token, expires) VALUES ($1, $2, $3)',
        [email, token, expires]
      )
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }

    const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/restablecer-password?token=${token}`
    
    await sendEmail({
      to: email,
      ...emailTemplates.passwordReset({
        userName: user.name || 'Usuario',
        resetUrl,
      }),
    })

    return { success: true }
  } catch (error) {
    console.error('Error requesting password reset:', error)
    return { success: false, error: 'Error al procesar la solicitud' }
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
  if (newPassword.length < 8 || !/\d/.test(newPassword) || !/[@$!%*?&.]/.test(newPassword)) {
    return { success: false, error: 'La contraseña no cumple con los requisitos de seguridad' }
  }

  try {
    const verificationData = await queryOne<{ identifier: string; expires: Date }>(
      'SELECT identifier, expires FROM "VerificationToken" WHERE token = $1',
      [token]
    )

    if (!verificationData) {
      return { success: false, error: 'Token inválido o expirado' }
    }

    if (new Date() > new Date(verificationData.expires)) {
      await execute('DELETE FROM "VerificationToken" WHERE token = $1', [token])
      return { success: false, error: 'El enlace ha expirado' }
    }

    const email = verificationData.identifier
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    const client = await getClient()
    try {
      await client.query('BEGIN')
      await client.query('UPDATE "User" SET password = $1, "updatedAt" = NOW() WHERE email = $2', [hashedPassword, email])
      await client.query('DELETE FROM "VerificationToken" WHERE identifier = $1', [email])
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }

    return { success: true }
  } catch (error) {
    console.error('Error resetting password:', error)
    return { success: false, error: 'Error al restablecer la contraseña' }
  }
}
