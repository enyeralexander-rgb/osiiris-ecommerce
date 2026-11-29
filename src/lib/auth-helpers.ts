'use server'

import { auth } from '@/lib/auth'
import type { Role } from '@/types/auth'

export interface AccessResult {
  authorized: boolean
  userId?: string
  role?: Role
  error?: string
}

/**
 * Centralized RBAC helper — Single Source of Truth for access control.
 *
 * Replaces the two divergent local `checkAdminAccess()` implementations:
 *   - admin.actions.ts  → checkAccess(['ADMIN'])
 *   - product.actions.ts → checkAccess(['ADMIN', 'STAFF'])
 *
 * Usage:
 *   const access = await checkAccess(['ADMIN', 'STAFF'])
 *   if (!access.authorized) return { success: false, error: access.error }
 */
export async function checkAccess(allowedRoles: Role[]): Promise<AccessResult> {
  const session = await auth()

  if (!session?.user) {
    return { authorized: false, error: 'No autenticado' }
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      authorized: false,
      error: `No autorizado. Roles permitidos: ${allowedRoles.join(', ')}`,
    }
  }

  return {
    authorized: true,
    userId: session.user.id,
    role: session.user.role,
  }
}

/**
 * Shorthand: solo ADMIN puede acceder.
 * Equivalente a checkAccess(['ADMIN']).
 */
export async function checkAdminOnly(): Promise<AccessResult> {
  return checkAccess(['ADMIN'])
}

/**
 * Shorthand: ADMIN o STAFF pueden acceder.
 * Equivalente a checkAccess(['ADMIN', 'STAFF']).
 */
export async function checkAdminOrStaff(): Promise<AccessResult> {
  return checkAccess(['ADMIN', 'STAFF'])
}

/**
 * Shorthand: ADMIN o CASHIER pueden acceder.
 * Usado para rutas del sistema POS (/admin/pos).
 * Equivalente a checkAccess(['ADMIN', 'CASHIER']).
 */
export async function checkCashierAccess(): Promise<AccessResult> {
  return checkAccess(['ADMIN', 'CASHIER'])
}

/**
 * Shorthand: todos los roles staff + cajero (excluye USER).
 * Equivalente a checkAccess(['ADMIN', 'STAFF', 'CASHIER']).
 */
export async function checkStaffOrCashier(): Promise<AccessResult> {
  return checkAccess(['ADMIN', 'STAFF', 'CASHIER'])
}
