import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { headers } from 'next/headers'

/**
 * Robust rate limiting using Vercel KV (Redis) with a local in-memory fallback.
 * 
 * Usage in Route Handlers:
 * const ip = getClientIP(request)
 * const result = await rateLimit(`api:${ip}`, { limit: 10 })
 * if (!result.success) return Response 429
 * 
 * Usage in Server Actions:
 * const result = await rateLimitAction('login', { limit: 5 })
 * if (!result.success) return { error: 'Seguridad OSIIRIS: Demasiados intentos. Intenta en 1 minuto.' }
 */

let redis: Redis | null = null
const ratelimitInstances = new Map<string, Ratelimit>()

if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
  try {
    redis = new Redis({
      url: process.env.KV_REST_API_URL,
      token: process.env.KV_REST_API_TOKEN,
    })
  } catch (error) {
    console.error('Failed to initialize Vercel KV (Redis):', error)
  }
} else {
  console.warn('⚠️ Vercel KV (Redis) credentials missing. Falling back to in-memory rate limiting.')
}

function getRatelimit(limit: number, window: string): Ratelimit | null {
  if (!redis) return null
  
  const cacheKey = `${limit}:${window}`
  if (!ratelimitInstances.has(cacheKey)) {
    ratelimitInstances.set(cacheKey, new Ratelimit({
      redis: redis,
      limiter: Ratelimit.slidingWindow(limit, window as "1s" | "10s" | "60s" | "1m" | "1h" | "1d" | "28d"),
      analytics: true,
      prefix: 'osiiris_ratelimit',
    }))
  }
  return ratelimitInstances.get(cacheKey)!
}

// --- Local Fallback Logic (In-memory) ---

type RateLimitRecord = {
  count: number
  resetTime: number
}

const localStore = new Map<string, RateLimitRecord>()

// Cleanup old entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    for (const [key, record] of localStore) {
      if (now > record.resetTime) {
        localStore.delete(key)
      }
    }
  }, 5 * 60 * 1000)
}

// --- Interfaces ---

export interface RateLimitConfig {
  /** Time window in milliseconds (local) or string (Upstash) (e.g., '60s', '1h') */
  interval?: number | string
  /** Maximum requests per interval */
  limit: number
}

export interface RateLimitResult {
  /** Whether the request is allowed */
  success: boolean
  /** Remaining requests in current window */
  remaining: number
  /** Timestamp when the limit resets (ms) */
  reset: number
}

const DEFAULT_LIMIT = 60
const DEFAULT_INTERVAL_MS = 60000

// --- Core Function ---

/**
 * Check rate limit for a given key
 * @param key Unique identifier (e.g., `upload:${ip}` or `auth:${email}`)
 * @param config Rate limit configuration
 */
export async function rateLimit(
  key: string,
  config: Partial<RateLimitConfig> = {}
): Promise<RateLimitResult> {
  const limit = config.limit ?? DEFAULT_LIMIT
  
  // 1. Try Vercel KV
  const intervalStr = typeof config.interval === 'string' 
    ? config.interval 
    : `${(config.interval ?? DEFAULT_INTERVAL_MS) / 1000}s`
    
  const ratelimitClient = getRatelimit(limit, intervalStr)

  if (ratelimitClient) {
    try {
      const { success, remaining, reset } = await ratelimitClient.limit(key)
      return { success, remaining, reset }
    } catch (error) {
      console.error('Vercel KV rate limit error, falling back to local:', error)
    }
  }

  // 2. Fallback to Local In-memory
  const intervalMs = typeof config.interval === 'number' 
    ? config.interval 
    : DEFAULT_INTERVAL_MS
    
  const now = Date.now()
  const record = localStore.get(key)

  if (!record || now > record.resetTime) {
    localStore.set(key, { count: 1, resetTime: now + intervalMs })
    return {
      success: true,
      remaining: limit - 1,
      reset: now + intervalMs,
    }
  }

  if (record.count >= limit) {
    return {
      success: false,
      remaining: 0,
      reset: record.resetTime,
    }
  }

  record.count++
  return {
    success: true,
    remaining: limit - record.count,
    reset: record.resetTime,
  }
}

// --- Utility Helpers ---

/**
 * Helper for Server Actions. Automatically detects IP and applies limit.
 */
export async function rateLimitAction(
  actionName: string,
  config: Partial<RateLimitConfig> = {}
): Promise<RateLimitResult> {
  const headersList = await headers()
  const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1'
  return rateLimit(`${actionName}:${ip}`, config)
}

/**
 * Get client IP from request headers (for Route Handlers)
 */
export function getClientIP(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  )
}

/**
 * Create rate limit headers for response
 */
export function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    'X-RateLimit-Limit': '?',
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.reset / 1000)),
  }
}
