import { z } from 'zod'

// ==================== AUTH SCHEMAS ====================

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Contraseña requerida'),
})

export const registerSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(100, 'Nombre muy largo'),
  lastName: z.string().min(2, 'Apellido muy corto').max(100, 'Apellido muy largo'),
  email: z.string().email('Email inválido'),
  phone: z.string().min(10, 'Teléfono inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Las contraseñas no coinciden',
  path: ['confirmPassword'],
})

// ==================== PRODUCT SCHEMAS ====================

export const variantSchema = z.object({
  sku: z.string().min(1, 'SKU requerido'),
  color: z.string().min(1, 'Color requerido'),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Formato de color inválido').optional().nullable(),
  size: z.string().min(1, 'Talla requerida'),
  stock: z.coerce.number().int().min(0, 'Stock no puede ser negativo'),
  imageUrls: z.array(z.string().url()).default([]),
  priceModifier: z.coerce.number().default(0),
  isActive: z.boolean().default(true),
})

export const createProductSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(200, 'Nombre muy largo'),
  slug: z.string()
    .min(2, 'Slug muy corto')
    .regex(/^[a-z0-9-]+(\/[a-z0-9-]+)*$/, 'Slug solo puede contener letras minúsculas, números, guiones y barras'),
  description: z.string().min(10, 'Descripción muy corta'),
  mainImage: z.string().url('URL de imagen inválida'),
  basePriceUSD: z.coerce.number().positive('Precio debe ser positivo'),
  categoryId: z.string().min(1, 'Categoría requerida'),
  imageUrls: z.array(z.string().url('URL de imagen inválida')).min(3, 'Debes agregar al menos 3 imágenes para el carrusel'),
  tags: z.array(z.string()).default([]),
  isVisible: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  metaTitle: z.string().max(60).optional(),
  metaDescription: z.string().max(160).optional(),
  variants: z.array(variantSchema).default([]),
})

export const updateProductSchema = createProductSchema.partial().extend({
  id: z.string().min(1, 'ID de producto inválido'),
})

export const productQuerySchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(12),
  categoryId: z.string().optional(),
  search: z.string().optional(),
  minPrice: z.number().positive().optional(),
  maxPrice: z.number().positive().optional(),
  tags: z.array(z.string()).optional(),
  isVisible: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortBy: z.enum(['name', 'price', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// ==================== CATEGORY SCHEMAS ====================

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(100),
  slug: z.string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, 'Slug inválido'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
})

// ==================== ORDER SCHEMAS ====================

export const cartItemSchema = z.object({
  variantId: z.string().min(1, 'ID de variante inválido'),
  quantity: z.number().int().positive('Cantidad debe ser positiva'),
})

export const shippingAddressSchema = z.object({
  fullName: z.string().min(2, 'Nombre muy corto'),
  phone: z.string().min(10, 'Teléfono inválido'),
  state: z.string().min(2, 'Estado requerido'),
  city: z.string().min(2, 'Ciudad requerida'),
  municipality: z.string().optional(),
  address: z.string().min(5, 'Dirección muy corta'),
  reference: z.string().optional(),
  zipCode: z.string().optional(),
})

export const createOrderSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'Carrito vacío'),
  shippingAddress: shippingAddressSchema,
  customerNotes: z.string().max(500).optional(),
  // Gift Registry
  isGiftPurchase: z.boolean().default(false),
  giftWishlistId: z.string().optional(),
  giftMessage: z.string().max(500).optional(),
  // Campaign tracking
  campaignSlug: z.string().optional(),
})

export const updateOrderStatusSchema = z.object({
  orderId: z.string().min(1, 'ID de orden inválido'),
  status: z.enum([
    'PENDING_PAYMENT',
    'VERIFYING',
    'APPROVED',
    'PACKING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
  note: z.string().max(500).optional(),
})

// ==================== PAYMENT SCHEMAS ====================

export const submitPaymentSchema = z.object({
  orderId: z.string().min(1, 'ID de orden inválido'),
  method: z.enum(['PAGO_MOVIL', 'ZELLE', 'TRANSFERENCIA', 'EFECTIVO', 'PAYPAL', 'ZINLI']),
  cedula: z.string().min(6, 'Cédula inválida').optional(),
  bankOrigin: z.string().optional(),
  phoneNumber: z.string().min(10, 'Teléfono inválido').optional(),
  referenceNumber: z.string().min(4, 'Referencia muy corta').optional(),
  proofImageUrl: z.string().url('URL de comprobante inválida')
    .refine(u => u.startsWith('https://res.cloudinary.com/'), 'URL de comprobante no válida')
    .optional(),
  amountPaid: z.number().positive().optional(),
})

export const verifyPaymentSchema = z.object({
  paymentId: z.string().min(1, 'ID de pago inválido'),
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().max(500).optional(),
})

// ==================== CAMPAIGN SCHEMAS ====================

export const createCampaignSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(200),
  slug: z.string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, 'Slug inválido'),
  description: z.string().optional(),
  source: z.string().optional(),
  medium: z.string().optional(),
  destinationUrl: z.string().default('/'),
  isActive: z.boolean().default(true),
})

export const updateCampaignSchema = createCampaignSchema.partial().extend({
  id: z.string().min(1, 'ID de campaña inválido'),
})

// ==================== WISHLIST SCHEMAS ====================

export const addToWishlistSchema = z.object({
  productId: z.string().min(1, 'ID de producto inválido'),
  variantId: z.string().optional(),
  quantity: z.number().int().positive().default(1),
  priority: z.number().int().min(0).max(2).default(0),
  note: z.string().max(200).optional(),
})

export const updateWishlistSchema = z.object({
  title: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  isPublic: z.boolean().optional(),
  eventName: z.string().max(100).optional(),
  eventDate: z.date().optional(),
})

// ==================== ADMIN SCHEMAS ====================

export const updateSystemSettingsSchema = z.object({
  exchangeRateUSD: z.number().positive().optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().max(500).optional(),
  shippingEnabled: z.boolean().optional(),
  freeShippingMinUSD: z.number().positive().nullable().optional(),
  defaultShippingUSD: z.number().min(0).optional(),
  // Métodos de pago habilitados
  paymentPagoMovil: z.boolean().optional(),
  paymentTransferencia: z.boolean().optional(),
  paymentZelle: z.boolean().optional(),
  paymentPaypal: z.boolean().optional(),
  paymentZinli: z.boolean().optional(),
  paymentEfectivo: z.boolean().optional(),
  // Datos bancarios de la tienda
  bankName: z.string().max(100).optional(),
  bankAccountNumber: z.string().max(50).optional(),
  bankAccountHolder: z.string().max(100).optional(),
  bankAccountCedula: z.string().max(20).optional(),
  pagoMovilPhone: z.string().max(20).optional(),
  pagoMovilBank: z.string().max(100).optional(),
  pagoMovilCedula: z.string().max(20).optional(),
  zelleEmail: z.string().email().optional(),
  // Contacto
  emailContact: z.string().max(100).optional(),
  storeName: z.string().max(100).optional(),
  storeSlogan: z.string().max(200).optional(),
  orderStatusEmailTemplate: z.string().optional(),
})

export const blacklistUserSchema = z.object({
  userId: z.string().min(1, 'ID de usuario inválido'),
  reason: z.string().min(5, 'Razón muy corta').max(500),
})

export const createAdminSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(100),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  role: z.enum(['ADMIN', 'STAFF']),
})

export const updateAdminSchema = z.object({
  id: z.string().min(1, 'ID inválido'),
  name: z.string().min(2, 'Nombre muy corto').max(100),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres').optional().or(z.literal('')),
  role: z.enum(['ADMIN', 'STAFF']),
})

// ==================== BANNER SCHEMAS ====================

export const createBannerSchema = z.object({
  title: z.string().min(2).max(100),
  subtitle: z.string().max(200).optional(),
  imageUrl: z.string().url('URL de imagen inválida'),
  linkUrl: z.string().url().optional(),
  position: z.enum(['home_hero', 'home_secondary', 'category_header']).default('home_hero'),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
})

// ==================== TYPE EXPORTS ====================

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type VariantInput = z.infer<typeof variantSchema>
export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
export type ProductQueryInput = z.infer<typeof productQuerySchema>
export type CreateCategoryInput = z.infer<typeof createCategorySchema>
export type CartItemInput = z.infer<typeof cartItemSchema>
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>
export type CreateOrderInput = z.infer<typeof createOrderSchema>
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>
export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>
export type AddToWishlistInput = z.infer<typeof addToWishlistSchema>
export type UpdateWishlistInput = z.infer<typeof updateWishlistSchema>
export type UpdateSystemSettingsInput = z.infer<typeof updateSystemSettingsSchema>
export type BlacklistUserInput = z.infer<typeof blacklistUserSchema>
export type CreateAdminInput = z.infer<typeof createAdminSchema>
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>
export type CreateBannerInput = z.infer<typeof createBannerSchema>

// ==================== THEME SETTINGS ====================

export const themeSettingsSchema = z.object({
  defaultMode: z.enum(['dark', 'light', 'auto']).default('dark'),

  // Backgrounds
  bgDarkColor: z.string().min(4).max(9).default('#0a0a0a'),
  bgLightColor: z.string().min(4).max(9).default('#f5f5f7'),
  bgDarkGradient: z.string().max(500).optional().nullable(),
  bgLightGradient: z.string().max(500).optional().nullable(),
  bgDarkImage: z.string().url().optional().nullable(),
  bgLightImage: z.string().url().optional().nullable(),

  // Glass
  glassBlur: z.coerce.number().int().min(0).max(60).default(20),
  glassDarkBg: z.string().max(100).default('rgba(28,28,30,0.72)'),
  glassLightBg: z.string().max(100).default('rgba(255,255,255,0.72)'),
  glassDarkBorder: z.string().max(100).default('rgba(255,255,255,0.08)'),
  glassLightBorder: z.string().max(100).default('rgba(255,255,255,0.18)'),
  glassShadowIntensity: z.coerce.number().int().min(0).max(100).default(30),

  // Colors
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#0071e3'),
  accentHoverColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#0077ed'),
  successColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#30d158'),
  warningColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#ff9f0a'),
  errorColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#ff453a'),

  // Typography
  fontFamily: z.string().min(1).max(100).default('Inter'),
  fontScale: z.coerce.number().int().min(80).max(130).default(100),

  // Border Radius
  radiusScale: z.coerce.number().int().min(50).max(200).default(100),

  // Effects
  enableGlowOrbs: z.boolean().default(true),
  glowOrbColor: z.string().max(100).default('rgba(0,113,227,0.15)'),
  glowOrbSecondary: z.string().max(100).default('rgba(0,113,227,0.08)'),
  enableParticles: z.boolean().default(false),

  // Navbar
  navbarBlur: z.coerce.number().int().min(0).max(60).default(12),
  navbarOpacity: z.coerce.number().int().min(0).max(100).default(72),
})

export type ThemeSettingsInput = z.infer<typeof themeSettingsSchema>

