/**
 * OSIIRIS - Cliente PostgreSQL (SQL puro)
 * Reemplaza Prisma para todas las operaciones de base de datos.
 */

import { Pool } from 'pg'

const connectionString =
  process.env.DIRECT_URL || process.env.DATABASE_URL

// Fix PostgreSQL SSL Warning
let parsedConnectionString = connectionString

if (parsedConnectionString) {
  try {
    const url = new URL(parsedConnectionString)
    if (url.searchParams.has('sslmode') && !url.searchParams.has('uselibpqcompat')) {
        url.searchParams.append('uselibpqcompat', 'true')
        parsedConnectionString = url.toString()
    }
  } catch {
    // Ignore invalid URLs
  }
}

const globalForDb = globalThis as unknown as { pool: Pool | undefined }

export const pool =
  globalForDb.pool ??
  new Pool({
    // Provide a dummy string during build if env vars are missing so the build doesn't crash on import
    connectionString: parsedConnectionString || 'postgres://dummy:dummy@localhost:5432/dummy',
    ssl: process.env.NODE_ENV === 'production' && parsedConnectionString ? { rejectUnauthorized: true } : undefined,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDb.pool = pool
}

/** Ejecuta una query parametrizada. Retorna rows. */
export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await pool.query(text, params)
  return result.rows as T[]
}

/** Ejecuta una query y retorna la primera fila o null. */
export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

/** Ejecuta una query sin retornar filas (INSERT/UPDATE/DELETE). Retorna rowCount. */
export async function execute(text: string, params?: unknown[]): Promise<number> {
  const result = await pool.query(text, params)
  return result.rowCount ?? 0
}

/** Obtiene un cliente para transacciones. */
export async function getClient() {
  return pool.connect()
}
