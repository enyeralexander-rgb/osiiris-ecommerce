import type { ThemeSettingsInput } from '@/lib/zod-schemas'

export interface ThemePreset {
  id: string
  name: string
  emoji: string
  values: Partial<ThemeSettingsInput>
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'classic',
    name: 'OSIIRIS Classic',
    emoji: '🖤',
    values: {
      defaultMode: 'dark',
      bgDarkColor: '#0a0a0a',
      bgLightColor: '#f5f5f7',
      accentColor: '#0071e3',
      accentHoverColor: '#0077ed',
      glassDarkBg: 'rgba(28,28,30,0.72)',
      glassLightBg: 'rgba(255,255,255,0.72)',
      glassDarkBorder: 'rgba(255,255,255,0.08)',
      glassLightBorder: 'rgba(255,255,255,0.18)',
      glassBlur: 20,
      glassShadowIntensity: 30,
      glowOrbColor: 'rgba(0,113,227,0.15)',
      glowOrbSecondary: 'rgba(0,113,227,0.08)',
      enableGlowOrbs: true,
      navbarBlur: 12,
      navbarOpacity: 72,
      fontFamily: 'Inter',
      fontScale: 100,
      radiusScale: 100,
      successColor: '#30d158',
      warningColor: '#ff9f0a',
      errorColor: '#ff453a',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    emoji: '🌙',
    values: {
      bgDarkColor: '#050a18',
      accentColor: '#4f8cff',
      accentHoverColor: '#6ba0ff',
      glassDarkBg: 'rgba(10,18,40,0.75)',
      glassDarkBorder: 'rgba(79,140,255,0.12)',
      glowOrbColor: 'rgba(79,140,255,0.18)',
      glowOrbSecondary: 'rgba(79,140,255,0.08)',
      glassBlur: 24,
      glassShadowIntensity: 40,
    },
  },
  {
    id: 'ocean',
    name: 'Ocean Teal',
    emoji: '🌊',
    values: {
      bgDarkColor: '#041414',
      accentColor: '#14b8a6',
      accentHoverColor: '#2dd4bf',
      glassDarkBg: 'rgba(4,20,20,0.78)',
      glassDarkBorder: 'rgba(20,184,166,0.12)',
      glowOrbColor: 'rgba(20,184,166,0.15)',
      glowOrbSecondary: 'rgba(20,184,166,0.06)',
      glassBlur: 22,
    },
  },
  {
    id: 'rosegold',
    name: 'Rose Gold',
    emoji: '🌸',
    values: {
      bgDarkColor: '#1a0a10',
      accentColor: '#f472b6',
      accentHoverColor: '#fb7cc5',
      glassDarkBg: 'rgba(26,10,16,0.76)',
      glassDarkBorder: 'rgba(244,114,182,0.10)',
      glowOrbColor: 'rgba(244,114,182,0.15)',
      glowOrbSecondary: 'rgba(244,114,182,0.06)',
      glassBlur: 20,
      glassShadowIntensity: 25,
    },
  },
  {
    id: 'arctic',
    name: 'Arctic',
    emoji: '❄️',
    values: {
      bgLightColor: '#f0f4f8',
      bgDarkColor: '#0c1220',
      accentColor: '#38bdf8',
      accentHoverColor: '#7dd3fc',
      glassDarkBg: 'rgba(12,18,32,0.80)',
      glassDarkBorder: 'rgba(56,189,248,0.10)',
      glassLightBg: 'rgba(240,244,248,0.85)',
      glassLightBorder: 'rgba(56,189,248,0.15)',
      glowOrbColor: 'rgba(56,189,248,0.12)',
      glassBlur: 28,
    },
  },
]
