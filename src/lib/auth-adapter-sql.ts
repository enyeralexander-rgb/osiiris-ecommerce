/**
 * Auth.js Adapter - SQL Puro (PostgreSQL)
 * Implementa la interface Adapter usando consultas SQL directas.
 * Compatible con las tablas User, Account, Session, VerificationToken.
 */

import type { Adapter, AdapterAccount, AdapterSession, AdapterUser } from 'next-auth/adapters'
import { pool, getClient } from '@/lib/db'
import { randomBytes } from 'crypto'
import { sendEmail, emailTemplates } from '@/lib/email'

function generateId() {
  return randomBytes(12).toString('base64url')
}

// Helper para convertir snake_case de DB a camelCase si es necesario
function rowToUser(row: Record<string, unknown>): AdapterUser {
  return {
    id: row.id as string,
    email: row.email as string,
    emailVerified: row.emailVerified ? new Date(row.emailVerified as string) : null,
    name: (row.name as string) ?? null,
    image: (row.image as string) ?? null,
  }
}

function rowToSession(row: Record<string, unknown>): AdapterSession {
  return {
    userId: row.userId as string,
    sessionToken: row.sessionToken as string,
    expires: new Date(row.expires as string),
  }
}

export function SqlAdapter(): Adapter {
  return {
    async createUser(data) {
      const id = data.id ?? generateId()
      const now = new Date()
      const client = await getClient()
      try {
        await client.query('BEGIN')
        await client.query(
          `INSERT INTO "User" (id, email, name, "lastName", role, "emailVerified", image, "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, 'USER', $5, $6, $7, $7)`,
          [
            id,
            data.email ?? null,
            data.name ?? null,
            ('lastName' in data ? (data as { lastName?: string }).lastName : undefined) ?? null,
            data.emailVerified ?? null,
            data.image ?? null,
            now,
          ]
        )
        // Automatically create a Wishlist for the user
        await client.query(
          `INSERT INTO "Wishlist" (id, "userId", title, "publicToken", "createdAt", "updatedAt")
           VALUES ($1, $2, 'Mi Lista de Deseos', $3, $4, $4)
           ON CONFLICT ("userId") DO NOTHING`,
          [generateId(), id, generateId(), now]
        )
        await client.query('COMMIT')

        // Enviar correo de bienvenida asincrónicamente
        if (data.email && data.name) {
          try {
            sendEmail({
              to: data.email,
              ...emailTemplates.welcomeEmail({ userName: data.name })
            }).catch(e => console.error('Error background welcome email:', e))
          } catch (e) {
            console.error('Error preparando welcome email:', e)
          }
        }
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }

      const row = await pool.query(
        'SELECT * FROM "User" WHERE id = $1',
        [id]
      ).then((r) => r.rows[0])
      return rowToUser(row)
    },

    async getUser(id) {
      const row = await pool.query(
        'SELECT * FROM "User" WHERE id = $1',
        [id]
      ).then((r) => r.rows[0])
      return row ? rowToUser(row) : null
    },

    async getUserByEmail(email) {
      const row = await pool.query(
        'SELECT * FROM "User" WHERE email = $1',
        [email]
      ).then((r) => r.rows[0])
      return row ? rowToUser(row) : null
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const row = await pool.query(
        `SELECT u.* FROM "Account" a
         JOIN "User" u ON u.id = a."userId"
         WHERE a.provider = $1 AND a."providerAccountId" = $2`,
        [provider, providerAccountId]
      ).then((r) => r.rows[0])
      return row ? rowToUser(row) : null
    },

    async updateUser(data) {
      const { id, ...rest } = data
      const fields: string[] = []
      const values: unknown[] = []
      let i = 1
      if (rest.email !== undefined) { fields.push(`email = $${i++}`); values.push(rest.email) }
      if (rest.name !== undefined) { fields.push(`name = $${i++}`); values.push(rest.name) }
      if (rest.image !== undefined) { fields.push(`image = $${i++}`); values.push(rest.image) }
      if (rest.emailVerified !== undefined) { fields.push(`"emailVerified" = $${i++}`); values.push(rest.emailVerified) }
      fields.push(`"updatedAt" = $${i++}`)
      values.push(new Date())
      values.push(id)
      await pool.query(
        `UPDATE "User" SET ${fields.join(', ')} WHERE id = $${i}`,
        values
      )
      const row = await pool.query(
        'SELECT * FROM "User" WHERE id = $1',
        [id]
      ).then((r) => r.rows[0])
      return row ? rowToUser(row) : (data as AdapterUser)
    },

    async deleteUser(id) {
      const row = await pool.query(
        'SELECT * FROM "User" WHERE id = $1',
        [id]
      ).then((r) => r.rows[0])
      await pool.query('DELETE FROM "User" WHERE id = $1', [id])
      return row ? rowToUser(row) : ({ id, email: '', emailVerified: null } as AdapterUser)
    },

    async linkAccount(data) {
      const id = generateId()
      await pool.query(
        `INSERT INTO "Account" (id, "userId", type, provider, "providerAccountId", "refresh_token", "access_token", "expires_at", "token_type", scope, "id_token", "session_state")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          id,
          data.userId,
          data.type,
          data.provider,
          data.providerAccountId,
          data.refresh_token ?? null,
          data.access_token ?? null,
          data.expires_at ?? null,
          data.token_type ?? null,
          data.scope ?? null,
          data.id_token ?? null,
          data.session_state ?? null,
        ]
      )
      return data as AdapterAccount
    },

    async unlinkAccount({ provider, providerAccountId }) {
      const row = await pool.query(
        'SELECT * FROM "Account" WHERE provider = $1 AND "providerAccountId" = $2',
        [provider, providerAccountId]
      ).then((r) => r.rows[0])
      await pool.query(
        'DELETE FROM "Account" WHERE provider = $1 AND "providerAccountId" = $2',
        [provider, providerAccountId]
      )
      return row as unknown as AdapterAccount
    },

    async createSession(data) {
      await pool.query(
        `INSERT INTO "Session" (id, "sessionToken", "userId", expires)
         VALUES ($1, $2, $3, $4)`,
        [
          generateId(),
          data.sessionToken,
          data.userId,
          data.expires,
        ]
      )
      return data
    },

    async getSessionAndUser(sessionToken) {
      const row = await pool.query(
        `SELECT s.*, u.id as "u_id", u.email as "u_email", u."emailVerified" as "u_emailVerified",
                u.name as "u_name", u.image as "u_image"
         FROM "Session" s
         JOIN "User" u ON u.id = s."userId"
         WHERE s."sessionToken" = $1 AND s.expires > NOW()`,
        [sessionToken]
      ).then((r) => r.rows[0])
      if (!row) return null
      const user = rowToUser({
        id: row.u_id,
        email: row.u_email,
        emailVerified: row.u_emailVerified,
        name: row.u_name,
        image: row.u_image,
      })
      const session = rowToSession(row)
      return { user, session }
    },

    async updateSession(data) {
      await pool.query(
        `UPDATE "Session" SET expires = $1 WHERE "sessionToken" = $2`,
        [data.expires, data.sessionToken]
      )
      const row = await pool.query(
        'SELECT * FROM "Session" WHERE "sessionToken" = $1',
        [data.sessionToken]
      ).then((r) => r.rows[0])
      return row ? rowToSession(row) : null
    },

    async deleteSession(sessionToken) {
      await pool.query(
        'DELETE FROM "Session" WHERE "sessionToken" = $1',
        [sessionToken]
      )
    },

    async createVerificationToken(data) {
      await pool.query(
        `INSERT INTO "VerificationToken" (identifier, token, expires)
         VALUES ($1, $2, $3)`,
        [data.identifier, data.token, data.expires]
      )
      return data
    },

    async useVerificationToken({ identifier, token }) {
      const row = await pool.query(
        'SELECT * FROM "VerificationToken" WHERE identifier = $1 AND token = $2',
        [identifier, token]
      ).then((r) => r.rows[0])
      if (!row) return null
      await pool.query(
        'DELETE FROM "VerificationToken" WHERE identifier = $1 AND token = $2',
        [identifier, token]
      )
      return {
        identifier: row.identifier,
        token: row.token,
        expires: new Date(row.expires),
      }
    },
  }
}
