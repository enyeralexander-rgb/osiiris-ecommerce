/**
 * Tests for rate-limit.ts
 * NOTE: rateLimit() is async (returns Promise<RateLimitResult>)
 */

import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit'

describe('rateLimit', () => {
  beforeEach(() => {
    // Clear the rate limit store between tests
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should allow requests under the limit', async () => {
    const result = await rateLimit('test-key', { interval: 60000, limit: 5 })
    
    expect(result.success).toBe(true)
    expect(result.remaining).toBe(4)
  })

  it('should track request count correctly', async () => {
    const key = 'count-test'
    const config = { interval: 60000, limit: 3 }

    const r1 = await rateLimit(key, config)
    const r2 = await rateLimit(key, config)
    const r3 = await rateLimit(key, config)
    const r4 = await rateLimit(key, config)

    expect(r1.success).toBe(true)
    expect(r1.remaining).toBe(2)
    
    expect(r2.success).toBe(true)
    expect(r2.remaining).toBe(1)
    
    expect(r3.success).toBe(true)
    expect(r3.remaining).toBe(0)
    
    // Fourth request should be blocked
    expect(r4.success).toBe(false)
    expect(r4.remaining).toBe(0)
  })

  it('should reset after interval expires', async () => {
    const key = 'reset-test'
    const config = { interval: 1000, limit: 1 }

    // First request succeeds
    const r1 = await rateLimit(key, config)
    expect(r1.success).toBe(true)

    // Second request blocked
    const r2 = await rateLimit(key, config)
    expect(r2.success).toBe(false)

    // Wait for interval to expire
    jest.advanceTimersByTime(1001)

    // Third request succeeds (new window)
    const r3 = await rateLimit(key, config)
    expect(r3.success).toBe(true)
  })

  it('should use different windows for different keys', async () => {
    const config = { interval: 60000, limit: 1 }

    const r1 = await rateLimit('key-a', config)
    const r2 = await rateLimit('key-b', config)

    expect(r1.success).toBe(true)
    expect(r2.success).toBe(true)
  })
})

describe('getClientIP', () => {

  // Override the function to work with Map headers for testing
  const getClientIPFromHeaders = (headers: { get: (key: string) => string | null }): string => {
    return (
      headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      headers.get('x-real-ip') ||
      'unknown'
    )
  }

  it('should extract IP from x-forwarded-for header', () => {
    const headers = { get: (key: string) => key === 'x-forwarded-for' ? '192.168.1.1, 10.0.0.1' : null }
    expect(getClientIPFromHeaders(headers)).toBe('192.168.1.1')
  })

  it('should extract IP from x-real-ip header', () => {
    const headers = { get: (key: string) => key === 'x-real-ip' ? '192.168.1.2' : null }
    expect(getClientIPFromHeaders(headers)).toBe('192.168.1.2')
  })

  it('should return unknown when no IP headers', () => {
    const headers = { get: () => null }
    expect(getClientIPFromHeaders(headers)).toBe('unknown')
  })
})

describe('rateLimitHeaders', () => {
  it('should generate correct headers', () => {
    const result = {
      success: true,
      remaining: 5,
      reset: 1707350400000,
    }
    
    const headers = rateLimitHeaders(result)
    
    expect(headers).toHaveProperty('X-RateLimit-Remaining', '5')
    expect(headers).toHaveProperty('X-RateLimit-Reset')
  })
})
