'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

interface LegalDocument {
  id: string
  type: string
  title: string
  content: string
  version: string
  isPublished: boolean
  createdAt: Date
  updatedAt: Date
}

// Get legal document by type
export async function getLegalDocument(
  type: string
): Promise<ActionResult<LegalDocument | null>> {
  try {
    const doc = await queryOne<LegalDocument>(
      'SELECT * FROM "LegalDocument" WHERE type = $1',
      [type]
    )
    return { success: true, data: doc ?? null }
  } catch (error) {
    console.error('Error getting legal document:', error)
    return { success: false, error: 'Error al obtener documento' }
  }
}

// Get all legal documents
export async function getAllLegalDocuments(): Promise<ActionResult<LegalDocument[]>> {
  try {
    const docs = await query<LegalDocument>(
      'SELECT * FROM "LegalDocument" ORDER BY type ASC'
    )
    return { success: true, data: docs }
  } catch (error) {
    console.error('Error getting legal documents:', error)
    return { success: false, error: 'Error al obtener documentos' }
  }
}

// Save or update a legal document
export async function saveLegalDocument(data: {
  type: string
  title: string
  content: string
  version?: string
  isPublished?: boolean
}): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'Solo administradores pueden modificar documentos legales' }
    }

    const version = data.version || '1.0'
    const isPublished = data.isPublished ?? true
    const now = new Date()

    await execute(
      `INSERT INTO "LegalDocument" (id, type, title, content, version, "isPublished", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $6)
       ON CONFLICT (type) DO UPDATE SET
         title = EXCLUDED.title,
         content = EXCLUDED.content,
         version = EXCLUDED.version,
         "isPublished" = EXCLUDED."isPublished",
         "updatedAt" = EXCLUDED."updatedAt"`,
      [data.type, data.title, data.content, version, isPublished, now]
    )

    // Revalidate the public pages
    revalidatePath('/admin/legal')
    revalidatePath('/privacidad')
    revalidatePath('/terminos')

    return { success: true }
  } catch (error) {
    console.error('Error saving legal document:', error)
    return { success: false, error: 'Error al guardar documento' }
  }
}
