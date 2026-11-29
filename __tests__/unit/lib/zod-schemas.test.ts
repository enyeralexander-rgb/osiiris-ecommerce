/**
 * Tests for zod-schemas.ts
 */

import {
  loginSchema,
  registerSchema,
  createOrderSchema,
  submitPaymentSchema,
} from '@/lib/zod-schemas'

describe('loginSchema', () => {
  it('should validate correct login data', () => {
    const result = loginSchema.safeParse({
      email: 'user@example.com',
      password: 'password123',
    })
    
    expect(result.success).toBe(true)
  })

  it('should reject invalid email', () => {
    const result = loginSchema.safeParse({
      email: 'invalid-email',
      password: 'password123',
    })
    
    expect(result.success).toBe(false)
  })

  it('should reject empty password', () => {
    const result = loginSchema.safeParse({
      email: 'user@example.com',
      password: '',
    })
    
    expect(result.success).toBe(false)
  })
})

describe('registerSchema', () => {
  it('should validate correct registration data', () => {
    const result = registerSchema.safeParse({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'securePassword123',
      confirmPassword: 'securePassword123',
    })
    
    expect(result.success).toBe(true)
  })

  it('should reject mismatched passwords', () => {
    const result = registerSchema.safeParse({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password123',
      confirmPassword: 'differentPassword',
    })
    
    expect(result.success).toBe(false)
  })

  it('should reject short passwords', () => {
    const result = registerSchema.safeParse({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'short',
      confirmPassword: 'short',
    })
    
    expect(result.success).toBe(false)
  })

  it('should reject short names', () => {
    const result = registerSchema.safeParse({
      name: 'J',
      email: 'j@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    })
    
    expect(result.success).toBe(false)
  })
})

describe('createOrderSchema', () => {
  const validOrder = {
    items: [{ variantId: 'clxyz123456789', quantity: 2 }],
    shippingAddress: {
      fullName: 'María García',
      phone: '04141234567',
      state: 'Miranda',
      city: 'Caracas',
      address: 'Calle Principal #123',
    },
  }

  it('should validate correct order data', () => {
    const result = createOrderSchema.safeParse(validOrder)
    expect(result.success).toBe(true)
  })

  it('should reject empty cart', () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      items: [],
    })
    
    expect(result.success).toBe(false)
  })

  it('should reject invalid quantity', () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      items: [{ variantId: 'clxyz123456789', quantity: 0 }],
    })
    
    expect(result.success).toBe(false)
  })

  it('should accept gift purchase data', () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      isGiftPurchase: true,
      giftWishlistId: 'clwishlist12345',
      giftMessage: 'Feliz cumpleaños!',
    })
    
    expect(result.success).toBe(true)
  })
})

describe('submitPaymentSchema', () => {
  it('should validate pago movil data', () => {
    const result = submitPaymentSchema.safeParse({
      orderId: 'clorder123456789',
      method: 'PAGO_MOVIL',
      cedula: 'V12345678',
      phoneNumber: '04141234567',
      referenceNumber: '123456',
    })
    
    expect(result.success).toBe(true)
  })

  it('should validate zelle data', () => {
    const result = submitPaymentSchema.safeParse({
      orderId: 'clorder123456789',
      method: 'ZELLE',
      referenceNumber: 'ZELLE-12345',
    })
    
    expect(result.success).toBe(true)
  })

  it('should validate zinli data', () => {
    const result = submitPaymentSchema.safeParse({
      orderId: 'clorder123456789',
      method: 'ZINLI',
      referenceNumber: 'ZINLI-123456',
    })

    expect(result.success).toBe(true)
  })

  it('should reject invalid payment method', () => {
    const result = submitPaymentSchema.safeParse({
      orderId: 'clorder123456789',
      method: 'INVALID_METHOD',
    })
    
    expect(result.success).toBe(false)
  })
})
