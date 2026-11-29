-- =============================================================================
-- OSIIRIS E-Commerce - Datos Semilla para Producción
-- =============================================================================
-- Ejecutar DESPUÉS de schema.sql
-- Incluye: Configuración del sistema, categorías base, documentos legales,
-- config de homepage, tema, redes sociales, guías de tallas
-- =============================================================================

-- ==================== SYSTEM SETTINGS ====================
INSERT INTO "SystemSettings" (
  id, "exchangeRateUSD", "exchangeRateUpdatedAt", "storeName", "storeSlogan",
  "maintenanceMode", "shippingEnabled", "defaultShippingUSD", "freeShippingMinUSD",
  "paymentPagoMovil", "paymentTransferencia", "paymentZelle", "paymentEfectivo",
  "whatsappNumber", "instagramHandle", "emailContact",
  "updatedAt"
) VALUES (
  'settings', 40.0, NOW(), 'OSIIRIS', 'Moda de Alto Nivel',
  false, true, 5.0, 100.0,
  true, true, false, true,
  '+584121234567', '@osiiris_ve', 'info@osiiris.com',
  NOW()
) ON CONFLICT (id) DO UPDATE SET
  "exchangeRateUSD" = EXCLUDED."exchangeRateUSD",
  "exchangeRateUpdatedAt" = EXCLUDED."exchangeRateUpdatedAt",
  "updatedAt" = NOW();

-- ==================== CATEGORÍAS BASE ====================
INSERT INTO "Category" (id, name, slug, description, "sortOrder", "isActive") VALUES
  (gen_random_uuid()::text, 'Vestidos', 'vestidos', 'Vestidos elegantes para toda ocasión', 1, true),
  (gen_random_uuid()::text, 'Blusas', 'blusas', 'Blusas y tops modernos', 2, true),
  (gen_random_uuid()::text, 'Pantalones', 'pantalones', 'Pantalones de moda', 3, true),
  (gen_random_uuid()::text, 'Faldas', 'faldas', 'Faldas con estilo', 4, true),
  (gen_random_uuid()::text, 'Sets', 'sets', 'Conjuntos coordinados', 5, true),
  (gen_random_uuid()::text, 'Accesorios', 'accesorios', 'Complementa tu look', 6, true)
ON CONFLICT (slug) DO NOTHING;

-- ==================== DOCUMENTOS LEGALES (placeholders) ====================
INSERT INTO "LegalDocument" (id, type, title, content, version, "isPublished", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'terms', 'Términos y Condiciones', '<h1>Términos y Condiciones</h1><p>Contenido a configurar en el panel de administración.</p>', '1.0', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'privacy', 'Política de Privacidad', '<h1>Política de Privacidad</h1><p>Contenido a configurar en el panel de administración.</p>', '1.0', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'refund', 'Política de Devoluciones', '<h1>Política de Devoluciones</h1><p>Contenido a configurar en el panel de administración.</p>', '1.0', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'shipping', 'Política de Envíos', '<h1>Política de Envíos</h1><p>Contenido a configurar en el panel de administración.</p>', '1.0', true, NOW(), NOW())
ON CONFLICT (type) DO NOTHING;

-- ==================== HOMEPAGE CONFIG ====================
INSERT INTO "HomePageConfig" (
  id, "heroEnabled", "heroTitle", "heroSubtitle", "heroButtonText", "heroButtonUrl",
  "heroOverlayOpacity", "heroTextPosition", "heroAnimation",
  "carouselEnabled", "carouselInterval", "carouselAutoPlay",
  "enableParallax", "enableAnimations", "scrollEffects",
  "footerCopyright", "updatedAt"
) VALUES (
  'homepage', true, 'OSIIRIS', 'Moda de Alto Nivel', 'Ver Colección', '/catalogo',
  40, 'center', 'fade',
  false, 5000, true,
  true, true, 'smooth',
  '© 2026 OSIIRIS. Todos los derechos reservados.', NOW()
) ON CONFLICT (id) DO UPDATE SET "updatedAt" = NOW();

-- ==================== SOCIAL PAGE CONFIG ====================
INSERT INTO "SocialPageConfig" (id, "pageTitle", "pageSubtitle", "bgType", "updatedAt")
VALUES ('social-page', 'Síguenos en Redes Sociales', NULL, 'gradient', NOW())
ON CONFLICT (id) DO UPDATE SET "updatedAt" = NOW();

-- ==================== TEMA (Liquid Glass) ====================
INSERT INTO "ThemeSettings" (
  id, "defaultMode", "glassBlur", "accentColor", "fontFamily", "updatedAt"
) VALUES ('theme', 'dark', 20, '#0071e3', 'Inter', NOW())
ON CONFLICT (id) DO UPDATE SET "updatedAt" = NOW();
