'use server'

import { query, queryOne, execute } from '@/lib/db'
import { revalidatePath } from 'next/cache'

interface ActionResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

export interface SocialLink {
  id: string
  platform: string
  url: string
  icon: string | null
  isActive: boolean
  sortOrder: number
  showInHeader: boolean
  showInFooter: boolean
  showInFloating: boolean
}

interface SocialPageConfig {
  id: string
  pageTitle: string
  pageSubtitle: string | null
  bgType: string
  bgValue: string | null
}

export async function getSocialLinks(): Promise<ActionResult<SocialLink[]>> {
  try {
    const links = await query<SocialLink>(
      'SELECT id, platform, url, icon, "isActive", "sortOrder", "showInHeader", "showInFooter", "showInFloating" FROM "SocialLink" ORDER BY "sortOrder" ASC'
    )
    return { success: true, data: links }
  } catch (error) {
    console.error('Error getting social links:', error)
    return { success: false, error: 'Error al obtener enlaces' }
  }
}

export async function getActiveSocialLinks(location?: 'header' | 'footer' | 'floating'): Promise<SocialLink[]> {
  try {
    let sql = 'SELECT id, platform, url, icon, "isActive", "sortOrder", "showInHeader", "showInFooter", "showInFloating" FROM "SocialLink" WHERE "isActive" = true'
    const params: unknown[] = []

    if (location === 'header') {
      sql += ' AND "showInHeader" = true'
    } else if (location === 'footer') {
      sql += ' AND "showInFooter" = true'
    } else if (location === 'floating') {
      sql += ' AND "showInFloating" = true'
    }

    sql += ' ORDER BY "sortOrder" ASC'

    const links = await query<SocialLink>(sql, params)
    return links
  } catch (error) {
    console.error('Error getting active social links:', error)
    return []
  }
}

export async function saveSocialLink(
  data: Partial<SocialLink> & { platform: string }
): Promise<ActionResult> {
  try {
    const url = data.url || ''
    const icon = data.icon ?? null
    const isActive = data.isActive ?? false
    const sortOrder = data.sortOrder ?? 0
    const showInHeader = data.showInHeader ?? false
    const showInFooter = data.showInFooter ?? true
    const showInFloating = data.showInFloating ?? false
    const now = new Date()

    await execute(
      `INSERT INTO "SocialLink" (id, platform, url, icon, "isActive", "sortOrder", "showInHeader", "showInFooter", "showInFloating", "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       ON CONFLICT (platform) DO UPDATE SET
         url = EXCLUDED.url, icon = EXCLUDED.icon, "isActive" = EXCLUDED."isActive",
         "sortOrder" = EXCLUDED."sortOrder", "showInHeader" = EXCLUDED."showInHeader",
         "showInFooter" = EXCLUDED."showInFooter", "showInFloating" = EXCLUDED."showInFloating",
         "updatedAt" = EXCLUDED."updatedAt"`,
      [data.platform, url, icon, isActive, sortOrder, showInHeader, showInFooter, showInFloating, now]
    )

    revalidatePath('/admin/social')
    revalidatePath('/')
    return { success: true }
  } catch (error) {
    console.error('Error saving social link:', error)
    return { success: false, error: 'Error al guardar enlace' }
  }
}

export async function saveAllSocialLinks(
  links: Array<Partial<SocialLink> & { platform: string }>
): Promise<ActionResult> {
  try {
    const now = new Date()
    for (const link of links) {
      const url = link.url || ''
      const icon = link.icon ?? null
      const isActive = link.isActive ?? false
      const sortOrder = link.sortOrder ?? 0
      const showInHeader = link.showInHeader ?? false
      const showInFooter = link.showInFooter ?? true
      const showInFloating = link.showInFloating ?? false

      await execute(
        `INSERT INTO "SocialLink" (id, platform, url, icon, "isActive", "sortOrder", "showInHeader", "showInFooter", "showInFloating", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
         ON CONFLICT (platform) DO UPDATE SET
           url = EXCLUDED.url, icon = EXCLUDED.icon, "isActive" = EXCLUDED."isActive",
           "sortOrder" = EXCLUDED."sortOrder", "showInHeader" = EXCLUDED."showInHeader",
           "showInFooter" = EXCLUDED."showInFooter", "showInFloating" = EXCLUDED."showInFloating",
           "updatedAt" = EXCLUDED."updatedAt"`,
        [link.platform, url, icon, isActive, sortOrder, showInHeader, showInFooter, showInFloating, now]
      )
    }

    revalidatePath('/admin/social')
    revalidatePath('/')
    return { success: true }
  } catch (error) {
    console.error('Error saving social links:', error)
    return { success: false, error: 'Error al guardar enlaces' }
  }
}

export async function getSocialPageConfig(): Promise<ActionResult<SocialPageConfig>> {
  try {
    let config = await queryOne<SocialPageConfig>(
      'SELECT id, "pageTitle", "pageSubtitle", "bgType", "bgValue" FROM "SocialPageConfig" WHERE id = $1',
      ['social-page']
    )

    if (!config) {
      await execute(
        `INSERT INTO "SocialPageConfig" (id, "pageTitle", "pageSubtitle", "bgType", "updatedAt")
         VALUES ('social-page', 'Síguenos en Redes Sociales', 'Mantente al día con nuestras últimas novedades', 'gradient', NOW())`
      )
      config = await queryOne<SocialPageConfig>(
        'SELECT id, "pageTitle", "pageSubtitle", "bgType", "bgValue" FROM "SocialPageConfig" WHERE id = $1',
        ['social-page']
      ) as SocialPageConfig
    }

    return { success: true, data: config! }
  } catch (error) {
    console.error('Error getting social page config:', error)
    return { success: false, error: 'Error al obtener configuración' }
  }
}

export async function saveSocialPageConfig(
  data: Partial<SocialPageConfig>
): Promise<ActionResult> {
  try {
    const pageTitle = data.pageTitle || 'Síguenos en Redes Sociales'
    const pageSubtitle = data.pageSubtitle ?? null
    const bgType = data.bgType || 'gradient'
    const bgValue = data.bgValue ?? null
    const now = new Date()

    await execute(
      `INSERT INTO "SocialPageConfig" (id, "pageTitle", "pageSubtitle", "bgType", "bgValue", "updatedAt")
       VALUES ('social-page', $1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET
         "pageTitle" = EXCLUDED."pageTitle",
         "pageSubtitle" = EXCLUDED."pageSubtitle",
         "bgType" = EXCLUDED."bgType",
         "bgValue" = EXCLUDED."bgValue",
         "updatedAt" = EXCLUDED."updatedAt"`,
      [pageTitle, pageSubtitle, bgType, bgValue, now]
    )

    revalidatePath('/admin/social')
    return { success: true }
  } catch (error) {
    console.error('Error saving social page config:', error)
    return { success: false, error: 'Error al guardar configuración' }
  }
}
