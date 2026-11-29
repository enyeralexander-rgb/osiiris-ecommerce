/**
 * Utility functions for consistent date formatting across the project.
 * Forces the 'America/Caracas' timezone to ensure all dates are displayed
 * correctly according to the project's requirements, ignoring the client's local timezone.
 */

const TIMEZONE = 'America/Caracas'

export function formatDateVE(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = new Date(date)
  if (isNaN(d.getTime())) return 'Fecha inválida'
  
  return d.toLocaleDateString('es-VE', {
    timeZone: TIMEZONE,
    ...options
  })
}

export function formatTimeVE(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = new Date(date)
  if (isNaN(d.getTime())) return 'Hora inválida'

  return d.toLocaleTimeString('es-VE', {
    timeZone: TIMEZONE,
    ...options
  })
}

export function formatDateTimeVE(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = new Date(date)
  if (isNaN(d.getTime())) return 'Fecha/Hora inválida'

  return d.toLocaleString('es-VE', {
    timeZone: TIMEZONE,
    ...options
  })
}
