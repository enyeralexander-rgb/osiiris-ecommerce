import { queryOne } from '@/lib/db'

// Type for Prisma Decimal (legacy compatibility)
type DecimalValue = { toString: () => string } | number | string

// Fallback exchange rate (will be overridden by SystemSettings)
const FALLBACK_EXCHANGE_RATE = 40.0

/**
 * Get current exchange rate from SystemSettings
 * Falls back to FALLBACK_EXCHANGE_RATE if not configured
 * SERVER ONLY - Do not use in client components
 */
export async function getExchangeRate(): Promise<number> {
  try {
    const settings = await queryOne<{ exchangeRateUSD: string }>(
      'SELECT "exchangeRateUSD" FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    if (settings?.exchangeRateUSD) {
      return Number(settings.exchangeRateUSD)
    }

    return FALLBACK_EXCHANGE_RATE
  } catch {
    return FALLBACK_EXCHANGE_RATE
  }
}

/**
 * Convert USD to VES using current exchange rate
 * SERVER ONLY
 */
export async function convertUSDtoVES(amountUSD: number | DecimalValue): Promise<number> {
  const rate = await getExchangeRate()
  const usd = typeof amountUSD === 'number' ? amountUSD : Number(amountUSD)
  return Number((usd * rate).toFixed(2))
}

/**
 * Convert VES to USD using current exchange rate
 * SERVER ONLY
 */
export async function convertVEStoUSD(amountVES: number): Promise<number> {
  const rate = await getExchangeRate()
  return Number((amountVES / rate).toFixed(2))
}
