-- =============================================================================
-- OSIIRIS E-Commerce - Esquema de Base de Datos PostgreSQL
-- =============================================================================
-- Migración desde Prisma ORM a SQL puro
-- Ejecutar en orden: 1) schema.sql  2) seed.sql  3) master-user.sql
-- =============================================================================

-- Extensión para hashing de contraseñas (bcrypt)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==================== ENUMS ====================
CREATE TYPE "Role" AS ENUM ('ADMIN', 'STAFF', 'USER');
CREATE TYPE "OrderStatus" AS ENUM (
  'PENDING_PAYMENT', 'VERIFYING', 'APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED', 'CANCELLED'
);
CREATE TYPE "PaymentMethod" AS ENUM ('PAGO_MOVIL', 'ZELLE', 'TRANSFERENCIA', 'EFECTIVO');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE "ComplaintStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "ComplaintPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED');
CREATE TYPE "NotificationType" AS ENUM (
  'ORDER_STATUS', 'PAYMENT_VERIFIED', 'PAYMENT_REJECTED',
  'PRODUCT_STOCK', 'PROMOTION', 'SYSTEM'
);
CREATE TYPE "EmailStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- ==================== USER & AUTH ====================
CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "name" TEXT,
  "lastName" TEXT,
  "email" TEXT NOT NULL,
  "emailVerified" TIMESTAMP(3),
  "password" TEXT,
  "image" TEXT,
  "role" "Role" NOT NULL DEFAULT 'USER',
  "googleId" TEXT,
  "isBlacklisted" BOOLEAN NOT NULL DEFAULT false,
  "blacklistReason" TEXT,
  "cedula" TEXT,
  "phone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
CREATE UNIQUE INDEX "User_cedula_key" ON "User"("cedula");

CREATE TABLE "Account" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "providerAccountId" TEXT NOT NULL,
  "refresh_token" TEXT,
  "access_token" TEXT,
  "expires_at" INTEGER,
  "token_type" TEXT,
  "scope" TEXT,
  "id_token" TEXT,
  "session_state" TEXT,
  CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Session" (
  "id" TEXT NOT NULL,
  "sessionToken" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UserBankingDetails" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "pagoMovilPhone" TEXT,
  "pagoMovilBank" TEXT,
  "bankName" TEXT,
  "bankAccountNumber" TEXT,
  "bankAccountType" TEXT,
  "zelleEmail" TEXT,
  "zelleHolder" TEXT,
  "lastUserUpdate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserBankingDetails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UserBankingDetails_userId_key" ON "UserBankingDetails"("userId");
ALTER TABLE "UserBankingDetails" ADD CONSTRAINT "UserBankingDetails_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VerificationToken" (
  "identifier" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

CREATE TABLE "DeletedAccountLog" (
  "id" TEXT NOT NULL,
  "originalUserId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "cedula" TEXT,
  "historyData" JSONB NOT NULL,
  "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeletedAccountLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeletedAccountLog_email_deletedAt_idx" ON "DeletedAccountLog"("email", "deletedAt");
CREATE INDEX "DeletedAccountLog_cedula_deletedAt_idx" ON "DeletedAccountLog"("cedula", "deletedAt");

CREATE TABLE "Address" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "label" TEXT NOT NULL DEFAULT 'Casa',
  "fullName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "municipality" TEXT,
  "address" TEXT NOT NULL,
  "reference" TEXT,
  "zipCode" TEXT,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Address_userId_idx" ON "Address"("userId");
ALTER TABLE "Address" ADD CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== PRODUCTOS ====================
CREATE TABLE "Category" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "imageUrl" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

CREATE TABLE "Product" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "mainImage" TEXT NOT NULL,
  "basePriceUSD" DECIMAL(10,2) NOT NULL,
  "categoryId" TEXT NOT NULL,
  "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isVisible" BOOLEAN NOT NULL DEFAULT true,
  "isFeatured" BOOLEAN NOT NULL DEFAULT false,
  "metaTitle" TEXT,
  "metaDescription" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX "Product_slug_idx" ON "Product"("slug");
CREATE INDEX "Product_isVisible_isFeatured_idx" ON "Product"("isVisible", "isFeatured");
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Variant" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "color" TEXT NOT NULL,
  "colorHex" TEXT,
  "size" TEXT NOT NULL,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "priceModifier" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Variant_sku_key" ON "Variant"("sku");
CREATE UNIQUE INDEX "Variant_productId_color_size_key" ON "Variant"("productId", "color", "size");
CREATE INDEX "Variant_productId_idx" ON "Variant"("productId");
CREATE INDEX "Variant_stock_idx" ON "Variant"("stock");
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== PEDIDOS Y PAGOS ====================
CREATE TABLE "Order" (
  "id" TEXT NOT NULL,
  "orderNumber" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "subtotalUSD" DECIMAL(10,2) NOT NULL,
  "shippingUSD" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "totalUSD" DECIMAL(10,2) NOT NULL,
  "totalVES" DECIMAL(15,2) NOT NULL,
  "exchangeRateUsed" DECIMAL(10,4) NOT NULL,
  "shippingAddress" JSONB NOT NULL,
  "isGiftPurchase" BOOLEAN NOT NULL DEFAULT false,
  "giftWishlistId" TEXT,
  "giftMessage" TEXT,
  "campaignLinkId" TEXT,
  "customerNotes" TEXT,
  "adminNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");
CREATE INDEX "Order_userId_idx" ON "Order"("userId");
CREATE INDEX "Order_status_idx" ON "Order"("status");
CREATE INDEX "Order_orderNumber_idx" ON "Order"("orderNumber");
CREATE INDEX "Order_campaignLinkId_idx" ON "Order"("campaignLinkId");
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "OrderItem" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "priceUSD" DECIMAL(10,2) NOT NULL,
  "productName" TEXT NOT NULL,
  "variantInfo" TEXT NOT NULL,
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "OrderStatusHistory" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "status" "OrderStatus" NOT NULL,
  "note" TEXT,
  "changedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderStatusHistory_orderId_idx" ON "OrderStatusHistory"("orderId");
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Payment" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "cedula" TEXT,
  "bankOrigin" TEXT,
  "phoneNumber" TEXT,
  "referenceNumber" TEXT,
  "proofImageUrl" TEXT,
  "amountPaid" DECIMAL(15,2),
  "verifiedAt" TIMESTAMP(3),
  "verifiedBy" TEXT,
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Payment_orderId_key" ON "Payment"("orderId");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== WISHLIST (GIFT REGISTRY) ====================
CREATE TABLE "Wishlist" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "publicToken" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT 'Mi Lista de Deseos',
  "description" TEXT,
  "isPublic" BOOLEAN NOT NULL DEFAULT false,
  "eventName" TEXT,
  "eventDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Wishlist_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Wishlist_userId_key" ON "Wishlist"("userId");
CREATE UNIQUE INDEX "Wishlist_publicToken_key" ON "Wishlist"("publicToken");
ALTER TABLE "Wishlist" ADD CONSTRAINT "Wishlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WishlistItem" (
  "id" TEXT NOT NULL,
  "wishlistId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "priority" INTEGER NOT NULL DEFAULT 0,
  "note" TEXT,
  "isPurchased" BOOLEAN NOT NULL DEFAULT false,
  "purchasedById" TEXT,
  "purchasedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WishlistItem_wishlistId_productId_variantId_key" ON "WishlistItem"("wishlistId", "productId", "variantId");
CREATE INDEX "WishlistItem_wishlistId_idx" ON "WishlistItem"("wishlistId");
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_wishlistId_fkey" FOREIGN KEY ("wishlistId") REFERENCES "Wishlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ==================== CAMPAÑAS ====================
CREATE TABLE "CampaignLink" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "source" TEXT,
  "medium" TEXT,
  "destinationUrl" TEXT NOT NULL DEFAULT '/',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "clicks" INTEGER NOT NULL DEFAULT 0,
  "registrations" INTEGER NOT NULL DEFAULT 0,
  "purchases" INTEGER NOT NULL DEFAULT 0,
  "revenueUSD" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CampaignLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CampaignLink_slug_key" ON "CampaignLink"("slug");
CREATE INDEX "CampaignLink_slug_idx" ON "CampaignLink"("slug");
CREATE INDEX "CampaignLink_isActive_idx" ON "CampaignLink"("isActive");

ALTER TABLE "Order" ADD CONSTRAINT "Order_campaignLinkId_fkey" FOREIGN KEY ("campaignLinkId") REFERENCES "CampaignLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_giftWishlistId_fkey" FOREIGN KEY ("giftWishlistId") REFERENCES "Wishlist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ==================== ADMINISTRACIÓN ====================
CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL,
  "adminId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "targetResource" TEXT NOT NULL,
  "targetId" TEXT,
  "details" JSONB,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_adminId_idx" ON "AuditLog"("adminId");
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Banner" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subtitle" TEXT,
  "imageUrl" TEXT NOT NULL,
  "linkUrl" TEXT,
  "position" TEXT NOT NULL DEFAULT 'home_hero',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "startDate" TIMESTAMP(3),
  "endDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Banner_position_isActive_idx" ON "Banner"("position", "isActive");
CREATE INDEX "Banner_startDate_endDate_idx" ON "Banner"("startDate", "endDate");

CREATE TABLE "SystemSettings" (
  "id" TEXT NOT NULL,
  "exchangeRateUSD" DECIMAL(10,4) NOT NULL,
  "exchangeRateUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
  "maintenanceMessage" TEXT,
  "shippingEnabled" BOOLEAN NOT NULL DEFAULT true,
  "freeShippingMinUSD" DECIMAL(10,2),
  "defaultShippingUSD" DECIMAL(10,2) NOT NULL DEFAULT 5,
  "paymentPagoMovil" BOOLEAN NOT NULL DEFAULT true,
  "paymentTransferencia" BOOLEAN NOT NULL DEFAULT true,
  "paymentZelle" BOOLEAN NOT NULL DEFAULT false,
  "paymentEfectivo" BOOLEAN NOT NULL DEFAULT true,
  "bankName" TEXT,
  "bankAccountNumber" TEXT,
  "bankAccountHolder" TEXT,
  "bankAccountCedula" TEXT,
  "pagoMovilPhone" TEXT,
  "pagoMovilBank" TEXT,
  "pagoMovilCedula" TEXT,
  "zelleEmail" TEXT,
  "zelleHolder" TEXT,
  "whatsappNumber" TEXT,
  "instagramHandle" TEXT,
  "emailContact" TEXT,
  "storeName" TEXT NOT NULL DEFAULT 'OSIIRIS',
  "storeSlogan" TEXT,
  "enabledShippingStates" JSONB NOT NULL DEFAULT '["Amazonas","Anzoátegui","Apure","Aragua","Barinas","Bolívar","Carabobo","Cojedes","Delta Amacuro","Distrito Capital","Falcón","Guárico","Lara","Mérida","Miranda","Monagas","Nueva Esparta","Portuguesa","Sucre","Táchira","Trujillo","Vargas","Yaracuy","Zulia"]'::jsonb,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SizeGuide" (
  "id" TEXT NOT NULL,
  "categoryId" TEXT,
  "name" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "imageUrl" TEXT,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SizeGuide_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SizeGuide_categoryId_idx" ON "SizeGuide"("categoryId");
ALTER TABLE "SizeGuide" ADD CONSTRAINT "SizeGuide_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "HomePageConfig" (
  "id" TEXT NOT NULL,
  "heroEnabled" BOOLEAN NOT NULL DEFAULT true,
  "heroTitle" TEXT NOT NULL DEFAULT 'OSIIRIS',
  "heroSubtitle" TEXT,
  "heroButtonText" TEXT NOT NULL DEFAULT 'Ver Colección',
  "heroButtonUrl" TEXT NOT NULL DEFAULT '/catalogo',
  "heroOverlayOpacity" INTEGER NOT NULL DEFAULT 40,
  "heroTextPosition" TEXT NOT NULL DEFAULT 'center',
  "heroAnimation" TEXT NOT NULL DEFAULT 'fade',
  "heroImageUrl" TEXT,
  "carouselEnabled" BOOLEAN NOT NULL DEFAULT false,
  "carouselImages" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "carouselInterval" INTEGER NOT NULL DEFAULT 5000,
  "carouselAutoPlay" BOOLEAN NOT NULL DEFAULT true,
  "sectionsOrder" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "enableParallax" BOOLEAN NOT NULL DEFAULT true,
  "enableAnimations" BOOLEAN NOT NULL DEFAULT true,
  "scrollEffects" TEXT NOT NULL DEFAULT 'smooth',
  "footerAboutText" TEXT,
  "footerCopyright" TEXT NOT NULL DEFAULT '© 2026 OSIIRIS. Todos los derechos reservados.',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HomePageConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HomeSection" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "paddingTop" INTEGER NOT NULL DEFAULT 50,
  "paddingBottom" INTEGER NOT NULL DEFAULT 50,
  "opacity" INTEGER NOT NULL DEFAULT 100,
  "bgType" TEXT NOT NULL DEFAULT 'none',
  "bgValue" TEXT,
  "bgOverlay" INTEGER NOT NULL DEFAULT 0,
  "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "animation" TEXT NOT NULL DEFAULT 'fade-up',
  "animationDelay" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HomeSection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MediaLibrary" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "thumbnailUrl" TEXT,
  "size" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "alt" TEXT,
  "folder" TEXT NOT NULL DEFAULT 'general',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MediaLibrary_pkey" PRIMARY KEY ("id")
);

-- ==================== LEGAL ====================
CREATE TABLE "LegalDocument" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "version" TEXT NOT NULL DEFAULT '1.0',
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LegalDocument_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LegalDocument_type_key" ON "LegalDocument"("type");

-- ==================== SOCIAL ====================
CREATE TABLE "SocialLink" (
  "id" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "icon" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "showInHeader" BOOLEAN NOT NULL DEFAULT false,
  "showInFooter" BOOLEAN NOT NULL DEFAULT true,
  "showInFloating" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SocialLink_platform_key" ON "SocialLink"("platform");

CREATE TABLE "SocialPageConfig" (
  "id" TEXT NOT NULL,
  "pageTitle" TEXT NOT NULL DEFAULT 'Síguenos en Redes Sociales',
  "pageSubtitle" TEXT,
  "bgType" TEXT NOT NULL DEFAULT 'gradient',
  "bgValue" TEXT,
  "instagramToken" TEXT,
  "showInstagramFeed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialPageConfig_pkey" PRIMARY KEY ("id")
);

-- ==================== COMPLAINTS ====================
CREATE TABLE "Complaint" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderId" TEXT,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" "ComplaintStatus" NOT NULL DEFAULT 'PENDING',
  "priority" "ComplaintPriority" NOT NULL DEFAULT 'MEDIUM',
  "response" TEXT,
  "respondedBy" TEXT,
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Complaint_userId_idx" ON "Complaint"("userId");
CREATE INDEX "Complaint_status_idx" ON "Complaint"("status");
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ComplaintMessage" (
  "id" TEXT NOT NULL,
  "complaintId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "isAdmin" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ComplaintMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComplaintMessage_complaintId_idx" ON "ComplaintMessage"("complaintId");
ALTER TABLE "ComplaintMessage" ADD CONSTRAINT "ComplaintMessage_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "Complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== CUPONES ====================
CREATE TABLE "Coupon" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "discountType" "DiscountType" NOT NULL DEFAULT 'PERCENTAGE',
  "discountValue" DECIMAL(10,2) NOT NULL,
  "minOrderUSD" DECIMAL(10,2),
  "maxDiscountUSD" DECIMAL(10,2),
  "usageLimit" INTEGER,
  "usagePerUser" INTEGER NOT NULL DEFAULT 1,
  "usageCount" INTEGER NOT NULL DEFAULT 0,
  "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endDate" TIMESTAMP(3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "categoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "productIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
CREATE INDEX "Coupon_code_idx" ON "Coupon"("code");
CREATE INDEX "Coupon_isActive_startDate_endDate_idx" ON "Coupon"("isActive", "startDate", "endDate");

CREATE TABLE "CouponUsage" (
  "id" TEXT NOT NULL,
  "couponId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CouponUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CouponUsage_couponId_userId_orderId_key" ON "CouponUsage"("couponId", "userId", "orderId");
CREATE INDEX "CouponUsage_userId_idx" ON "CouponUsage"("userId");
ALTER TABLE "CouponUsage" ADD CONSTRAINT "CouponUsage_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== REVIEWS ====================
CREATE TABLE "Review" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "orderId" TEXT,
  "rating" INTEGER NOT NULL,
  "title" TEXT,
  "content" TEXT NOT NULL,
  "isApproved" BOOLEAN NOT NULL DEFAULT false,
  "isVerified" BOOLEAN NOT NULL DEFAULT false,
  "adminResponse" TEXT,
  "respondedAt" TIMESTAMP(3),
  "helpfulCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Review_userId_productId_key" ON "Review"("userId", "productId");
CREATE INDEX "Review_productId_isApproved_idx" ON "Review"("productId", "isApproved");
CREATE INDEX "Review_rating_idx" ON "Review"("rating");
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== NOTIFICACIONES ====================
CREATE TABLE "Notification" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "NotificationType" NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "data" JSONB,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "readAt" TIMESTAMP(3),
  "pushSent" BOOLEAN NOT NULL DEFAULT false,
  "pushSentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==================== EMAIL ====================
CREATE TABLE "EmailTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "htmlContent" TEXT NOT NULL,
  "textContent" TEXT,
  "variables" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmailTemplate_name_key" ON "EmailTemplate"("name");

CREATE TABLE "EmailLog" (
  "id" TEXT NOT NULL,
  "to" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "templateId" TEXT,
  "status" "EmailStatus" NOT NULL DEFAULT 'PENDING',
  "error" TEXT,
  "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EmailLog_status_idx" ON "EmailLog"("status");
CREATE INDEX "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");

-- ==================== TEMA ====================
CREATE TABLE "ThemeSettings" (
  "id" TEXT NOT NULL,
  "defaultMode" TEXT NOT NULL DEFAULT 'dark',
  "bgDarkColor" TEXT NOT NULL DEFAULT '#0a0a0a',
  "bgLightColor" TEXT NOT NULL DEFAULT '#f5f5f7',
  "bgDarkGradient" TEXT,
  "bgLightGradient" TEXT,
  "bgDarkImage" TEXT,
  "bgLightImage" TEXT,
  "glassBlur" INTEGER NOT NULL DEFAULT 20,
  "glassDarkBg" TEXT NOT NULL DEFAULT 'rgba(28,28,30,0.72)',
  "glassLightBg" TEXT NOT NULL DEFAULT 'rgba(255,255,255,0.72)',
  "glassDarkBorder" TEXT NOT NULL DEFAULT 'rgba(255,255,255,0.08)',
  "glassLightBorder" TEXT NOT NULL DEFAULT 'rgba(255,255,255,0.18)',
  "glassShadowIntensity" INTEGER NOT NULL DEFAULT 30,
  "accentColor" TEXT NOT NULL DEFAULT '#0071e3',
  "accentHoverColor" TEXT NOT NULL DEFAULT '#0077ed',
  "successColor" TEXT NOT NULL DEFAULT '#30d158',
  "warningColor" TEXT NOT NULL DEFAULT '#ff9f0a',
  "errorColor" TEXT NOT NULL DEFAULT '#ff453a',
  "fontFamily" TEXT NOT NULL DEFAULT 'Inter',
  "fontScale" INTEGER NOT NULL DEFAULT 100,
  "radiusScale" INTEGER NOT NULL DEFAULT 100,
  "enableGlowOrbs" BOOLEAN NOT NULL DEFAULT true,
  "glowOrbColor" TEXT NOT NULL DEFAULT 'rgba(0,113,227,0.15)',
  "glowOrbSecondary" TEXT NOT NULL DEFAULT 'rgba(0,113,227,0.08)',
  "enableParticles" BOOLEAN NOT NULL DEFAULT false,
  "navbarBlur" INTEGER NOT NULL DEFAULT 12,
  "navbarOpacity" INTEGER NOT NULL DEFAULT 72,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ThemeSettings_pkey" PRIMARY KEY ("id")
);

-- ==================== SISTEMA POS v2.0 ====================

-- Añadir CASHIER al enum Role (ejecutar via migrate_cashier_pos.sql si ya existe)
-- ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'CASHIER';

CREATE TABLE IF NOT EXISTS "CashShift" (
  "id"            TEXT          NOT NULL,
  "userId"        TEXT          NOT NULL,
  "startTime"     TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endTime"       TIMESTAMP(3),
  "initialAmount" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  "finalAmount"   DECIMAL(10,2),
  "totalSales"    DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  "status"        TEXT          NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  "notes"         TEXT,
  "createdAt"     TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashShift_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CashShift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CashShift_userId_idx" ON "CashShift"("userId");
CREATE INDEX IF NOT EXISTS "CashShift_status_idx"  ON "CashShift"("status");
