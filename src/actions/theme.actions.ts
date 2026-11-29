'use server'

import { queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { themeSettingsSchema, type ThemeSettingsInput } from '@/lib/zod-schemas'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

const DEFAULTS: ThemeSettingsInput = {
  defaultMode: 'dark',
  bgDarkColor: '#0a0a0a',
  bgLightColor: '#f5f5f7',
  bgDarkGradient: null,
  bgLightGradient: null,
  bgDarkImage: null,
  bgLightImage: null,
  glassBlur: 20,
  glassDarkBg: 'rgba(28,28,30,0.72)',
  glassLightBg: 'rgba(255,255,255,0.72)',
  glassDarkBorder: 'rgba(255,255,255,0.08)',
  glassLightBorder: 'rgba(255,255,255,0.18)',
  glassShadowIntensity: 30,
  accentColor: '#0071e3',
  accentHoverColor: '#0077ed',
  successColor: '#30d158',
  warningColor: '#ff9f0a',
  errorColor: '#ff453a',
  fontFamily: 'Inter',
  fontScale: 100,
  radiusScale: 100,
  enableGlowOrbs: true,
  glowOrbColor: 'rgba(0,113,227,0.15)',
  glowOrbSecondary: 'rgba(0,113,227,0.08)',
  enableParticles: false,
  navbarBlur: 12,
  navbarOpacity: 72,
}

export async function getThemeSettings(): Promise<ActionResult<ThemeSettingsInput>> {
  try {
    const settings = await queryOne<Record<string, unknown>>(
      'SELECT * FROM "ThemeSettings" WHERE id = $1',
      ['theme']
    )

    if (!settings) {
      await execute(
        `INSERT INTO "ThemeSettings" (id, "updatedAt") VALUES ('theme', NOW())`
      )
      return { success: true, data: DEFAULTS }
    }

    return { success: true, data: { ...DEFAULTS, ...settings } as ThemeSettingsInput }
  } catch (error) {
    console.error('Error fetching theme settings:', error)
    return { success: true, data: DEFAULTS }
  }
}

export async function updateThemeSettings(input: ThemeSettingsInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'Solo administradores pueden cambiar el tema' }
    }

    const validation = themeSettingsSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const d = validation.data
    const now = new Date()

    await execute(
      `INSERT INTO "ThemeSettings" (id, "defaultMode", "bgDarkColor", "bgLightColor", "bgDarkGradient", "bgLightGradient",
        "bgDarkImage", "bgLightImage", "glassBlur", "glassDarkBg", "glassLightBg", "glassDarkBorder", "glassLightBorder",
        "glassShadowIntensity", "accentColor", "accentHoverColor", "successColor", "warningColor", "errorColor",
        "fontFamily", "fontScale", "radiusScale", "enableGlowOrbs", "glowOrbColor", "glowOrbSecondary",
        "enableParticles", "navbarBlur", "navbarOpacity", "updatedAt")
       VALUES ('theme', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28)
       ON CONFLICT (id) DO UPDATE SET
         "defaultMode" = EXCLUDED."defaultMode", "bgDarkColor" = EXCLUDED."bgDarkColor", "bgLightColor" = EXCLUDED."bgLightColor",
         "bgDarkGradient" = EXCLUDED."bgDarkGradient", "bgLightGradient" = EXCLUDED."bgLightGradient",
         "bgDarkImage" = EXCLUDED."bgDarkImage", "bgLightImage" = EXCLUDED."bgLightImage",
         "glassBlur" = EXCLUDED."glassBlur", "glassDarkBg" = EXCLUDED."glassDarkBg", "glassLightBg" = EXCLUDED."glassLightBg",
         "glassDarkBorder" = EXCLUDED."glassDarkBorder", "glassLightBorder" = EXCLUDED."glassLightBorder",
         "glassShadowIntensity" = EXCLUDED."glassShadowIntensity", "accentColor" = EXCLUDED."accentColor",
         "accentHoverColor" = EXCLUDED."accentHoverColor", "successColor" = EXCLUDED."successColor",
         "warningColor" = EXCLUDED."warningColor", "errorColor" = EXCLUDED."errorColor",
         "fontFamily" = EXCLUDED."fontFamily", "fontScale" = EXCLUDED."fontScale", "radiusScale" = EXCLUDED."radiusScale",
         "enableGlowOrbs" = EXCLUDED."enableGlowOrbs", "glowOrbColor" = EXCLUDED."glowOrbColor", "glowOrbSecondary" = EXCLUDED."glowOrbSecondary",
         "enableParticles" = EXCLUDED."enableParticles", "navbarBlur" = EXCLUDED."navbarBlur", "navbarOpacity" = EXCLUDED."navbarOpacity",
         "updatedAt" = EXCLUDED."updatedAt"`,
      [
        d.defaultMode, d.bgDarkColor, d.bgLightColor, d.bgDarkGradient ?? null, d.bgLightGradient ?? null,
        d.bgDarkImage ?? null, d.bgLightImage ?? null, d.glassBlur, d.glassDarkBg, d.glassLightBg,
        d.glassDarkBorder, d.glassLightBorder, d.glassShadowIntensity, d.accentColor, d.accentHoverColor,
        d.successColor, d.warningColor, d.errorColor, d.fontFamily, d.fontScale, d.radiusScale,
        d.enableGlowOrbs, d.glowOrbColor, d.glowOrbSecondary, d.enableParticles, d.navbarBlur, d.navbarOpacity,
        now,
      ]
    )

    revalidatePath('/', 'layout')
    

    return { success: true }
  } catch (error) {
    console.error('Error updating theme:', error)
    return { success: false, error: 'Error al guardar el tema' }
  }
}

export async function resetThemeSettings(): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || session.user.role !== 'ADMIN') {
      return { success: false, error: 'No autorizado' }
    }

    await execute(
      `INSERT INTO "ThemeSettings" (id, "defaultMode", "bgDarkColor", "bgLightColor", "glassBlur", "glassDarkBg", "glassLightBg",
        "glassDarkBorder", "glassLightBorder", "glassShadowIntensity", "accentColor", "accentHoverColor",
        "successColor", "warningColor", "errorColor", "fontFamily", "fontScale", "radiusScale",
        "enableGlowOrbs", "glowOrbColor", "glowOrbSecondary", "enableParticles", "navbarBlur", "navbarOpacity", "updatedAt")
       VALUES ('theme', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW())
       ON CONFLICT (id) DO UPDATE SET
         "defaultMode" = EXCLUDED."defaultMode", "bgDarkColor" = EXCLUDED."bgDarkColor", "bgLightColor" = EXCLUDED."bgLightColor",
         "glassBlur" = EXCLUDED."glassBlur", "glassDarkBg" = EXCLUDED."glassDarkBg", "glassLightBg" = EXCLUDED."glassLightBg",
         "glassDarkBorder" = EXCLUDED."glassDarkBorder", "glassLightBorder" = EXCLUDED."glassLightBorder",
         "glassShadowIntensity" = EXCLUDED."glassShadowIntensity", "accentColor" = EXCLUDED."accentColor",
         "accentHoverColor" = EXCLUDED."accentHoverColor", "successColor" = EXCLUDED."successColor",
         "warningColor" = EXCLUDED."warningColor", "errorColor" = EXCLUDED."errorColor",
         "fontFamily" = EXCLUDED."fontFamily", "fontScale" = EXCLUDED."fontScale", "radiusScale" = EXCLUDED."radiusScale",
         "enableGlowOrbs" = EXCLUDED."enableGlowOrbs", "glowOrbColor" = EXCLUDED."glowOrbColor", "glowOrbSecondary" = EXCLUDED."glowOrbSecondary",
         "enableParticles" = EXCLUDED."enableParticles", "navbarBlur" = EXCLUDED."navbarBlur", "navbarOpacity" = EXCLUDED."navbarOpacity",
         "updatedAt" = NOW()`,
      [
        DEFAULTS.defaultMode, DEFAULTS.bgDarkColor, DEFAULTS.bgLightColor, DEFAULTS.glassBlur,
        DEFAULTS.glassDarkBg, DEFAULTS.glassLightBg, DEFAULTS.glassDarkBorder, DEFAULTS.glassLightBorder,
        DEFAULTS.glassShadowIntensity, DEFAULTS.accentColor, DEFAULTS.accentHoverColor,
        DEFAULTS.successColor, DEFAULTS.warningColor, DEFAULTS.errorColor, DEFAULTS.fontFamily,
        DEFAULTS.fontScale, DEFAULTS.radiusScale, DEFAULTS.enableGlowOrbs, DEFAULTS.glowOrbColor,
        DEFAULTS.glowOrbSecondary, DEFAULTS.enableParticles, DEFAULTS.navbarBlur, DEFAULTS.navbarOpacity,
      ]
    )

    revalidatePath('/', 'layout')
    

    return { success: true }
  } catch (error) {
    console.error('Error al resetear tema:', error)
    return { success: false, error: 'Error al resetear' }
  }
}
