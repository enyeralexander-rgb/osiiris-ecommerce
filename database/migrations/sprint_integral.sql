-- =============================================================================
-- OSIIRIS Sprint Integral — Migración de Base de Datos
-- Ejecutar en orden sobre la base de datos de desarrollo y producción
-- =============================================================================

-- 1. Agregar columna "role" a Notification (notificaciones por rol, sin userId específico)
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "role" TEXT;

-- 2. Agregar columna "link" a Notification (URL de redirección al hacer clic)
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "link" TEXT;

-- 3. Hacer userId nullable (para notificaciones de rol sin usuario específico)
ALTER TABLE "Notification" ALTER COLUMN "userId" DROP NOT NULL;

-- 4. Actualizar índices de Notification
DROP INDEX IF EXISTS "Notification_userId_isRead_idx";
CREATE INDEX IF NOT EXISTS "Notification_userId_isRead_idx"  ON "Notification"("userId", "isRead") WHERE "userId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "Notification_role_isRead_idx"    ON "Notification"("role", "isRead")   WHERE "role"   IS NOT NULL;

-- 5. Tabla de Tarifas de Envío por Estado
CREATE TABLE IF NOT EXISTS "ShippingRate" (
  "id"            TEXT          NOT NULL,
  "stateName"     TEXT          NOT NULL,
  "rateUSD"       DECIMAL(10,2) NOT NULL DEFAULT 5.00,
  "isEnabled"     BOOLEAN       NOT NULL DEFAULT true,
  "estimatedDays" TEXT,
  "updatedAt"     TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShippingRate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ShippingRate_stateName_key" ON "ShippingRate"("stateName");

-- 6. POSSale: Tabla de ventas individuales del POS con método de pago
CREATE TABLE IF NOT EXISTS "POSSale" (
  "id"              TEXT          NOT NULL,
  "shiftId"         TEXT          NOT NULL,
  "totalUSD"        DECIMAL(10,2) NOT NULL,
  "paymentMethod"   TEXT          NOT NULL DEFAULT 'EFECTIVO',
  "amountPaidVES"   DECIMAL(15,2),
  "amountPaidUSD"   DECIMAL(10,2),
  "exchangeRate"    DECIMAL(10,4),
  "notes"           TEXT,
  "createdAt"       TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "POSSale_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "POSSale_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashShift"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "POSSale_shiftId_idx"   ON "POSSale"("shiftId");
CREATE INDEX IF NOT EXISTS "POSSale_createdAt_idx" ON "POSSale"("createdAt");

-- 7. POSSaleItem: Items de cada venta POS
CREATE TABLE IF NOT EXISTS "POSSaleItem" (
  "id"          TEXT          NOT NULL,
  "saleId"      TEXT,
  "shiftId"     TEXT          NOT NULL,
  "variantId"   TEXT          NOT NULL,
  "productId"   TEXT          NOT NULL DEFAULT '',
  "productName" TEXT          NOT NULL,
  "variantInfo" TEXT          NOT NULL DEFAULT '',
  "quantity"    INTEGER       NOT NULL,
  "priceUSD"    DECIMAL(10,2) NOT NULL,
  "createdAt"   TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "POSSaleItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "POSSaleItem_saleId_idx"    ON "POSSaleItem"("saleId")  WHERE "saleId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "POSSaleItem_shiftId_idx"   ON "POSSaleItem"("shiftId");
CREATE INDEX IF NOT EXISTS "POSSaleItem_createdAt_idx" ON "POSSaleItem"("createdAt");

SELECT 'Sprint Integral migration completed successfully' AS status;
