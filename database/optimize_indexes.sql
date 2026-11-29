-- database/optimize_indexes.sql
-- Optimización de base de datos OSIIRIS v2.1

-- 1. Obligatorios para rendimiento (POS y Storefront)
CREATE INDEX IF NOT EXISTS idx_variant_sku ON "Variant"(LOWER(sku));
CREATE INDEX IF NOT EXISTS idx_product_slug ON "Product"(slug);
CREATE INDEX IF NOT EXISTS idx_order_user ON "Order"("userId");
CREATE INDEX IF NOT EXISTS idx_cashshift_user ON "CashShift"("userId");

-- 2. Preventivos (Identificados en el OSIIRIS_ROUTES_WORKFLOW.md)
CREATE INDEX IF NOT EXISTS idx_variant_product_color_size ON "Variant"("productId", color, size);
CREATE INDEX IF NOT EXISTS idx_order_status_createdat ON "Order"(status, "createdAt");
CREATE INDEX IF NOT EXISTS idx_order_cashshiftid ON "Order"("cashShiftId") WHERE "cashShiftId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cashshift_report ON "CashShift"("userId", status, "startTime" DESC);

-- Notas sobre redundancias:
-- El escaneo de tablas indica que la parametrización de WhatsApp (whatsappNumber) 
-- reside correctamente y de forma exclusiva en SystemSettings. 
-- No hay columnas residuales "whatsapp" en otras tablas que requieran DROP.
