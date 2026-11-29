import { getThemeSettings } from '@/actions/theme.actions'
import { unstable_cache } from 'next/cache'

// Cached theme fetch — revalidates when admin saves design changes
const getCachedTheme = unstable_cache(
  async () => {
    try {
      const { data } = await getThemeSettings()
      return data
    } catch {
      return null
    }
  },
  ['theme-settings'],
  { revalidate: 60, tags: ['theme'] }
)

/**
 * ThemeStyleProvider — Server component that injects CSS custom properties
 * from the database ThemeSettings into the document head.
 * 
 * Configured for Fast Fashion Minimalist aesthetics: Pure B&W, No Borders, Sharp Edges.
 */
export async function ThemeStyleProvider() {
  const theme = await getCachedTheme()

  // Defaults (Strict Minimalist B&W Fast Fashion)
  const d = {
    bgDarkColor: theme?.bgDarkColor ?? '#000000',
    bgLightColor: theme?.bgLightColor ?? '#FFFFFF',
    accentColor: theme?.accentColor ?? '#000000',
    accentHoverColor: theme?.accentHoverColor ?? '#333333',
    successColor: theme?.successColor ?? '#000000',
    warningColor: theme?.warningColor ?? '#000000',
    errorColor: theme?.errorColor ?? '#ff453a',
    fontFamily: theme?.fontFamily ?? 'Inter',
    fontScale: theme?.fontScale ?? 100,
  }

  const fontMultiplier = d.fontScale / 100

  const css = `
    :root {
      /* Colors */
      --t-accent: ${d.accentColor};
      --t-accent-hover: ${d.accentHoverColor};
      --t-accent-muted: ${d.accentColor}1f;
      --t-success: ${d.successColor};
      --t-warning: ${d.warningColor};
      --t-error: ${d.errorColor};

      /* Typography */
      --t-font: "${d.fontFamily}", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --t-font-scale: ${fontMultiplier};

      /* Strict Radius (Always 0 for Fast Fashion) */
      --t-radius-sm: 0px;
      --t-radius-md: 0px;
      --t-radius-lg: 0px;
      --t-radius-xl: 0px;

      /* Standard Backgrounds */
      --t-bg-light: ${d.bgLightColor};
      
      /* Effects Disabled */
      --glow-orbs-display: none;
    }

    /* Background overrides */
    body {
      background-color: ${d.bgLightColor};
    }
  `

  return (
    <style
      id="theme-dynamic-vars"
      dangerouslySetInnerHTML={{ __html: css.replace(/\n\s+/g, '\n') }}
    />
  )
}
