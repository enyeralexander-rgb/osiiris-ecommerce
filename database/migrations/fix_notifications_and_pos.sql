-- =============================================================================
-- OSIIRIS — Migración: Fix Notifications ENUM + Crear POSSaleItem
-- =============================================================================
-- 1. Convierte NotificationType de ENUM a TEXT (más flexible)
-- 2. Hace userId nullable (para notificaciones de rol)
-- 3. Agrega columna role (si no existe)
-- 4. Agrega columna link (para click-through navigation)
-- 5. Crea tabla POSSaleItem para reportes del POS
-- 6. Índices adicionales
-- Idempotente: ejecutable múltiples veces sin error.
-- =============================================================================

-- 1. Convertir columna "type" de ENUM a TEXT
--    Si ya es TEXT, este ALTER es un no-op seguro.
ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE TEXT USING "type"::text;

-- Eliminar el tipo ENUM solo si existe (puede que ya esté eliminado)
DROP TYPE IF EXISTS "NotificationType" CASCADE;

-- 2. Hacer "userId" nullable (para notificaciones de rol)
ALTER TABLE "Notification"
  ALTER COLUMN "userId" DROP NOT NULL;

-- 3. Agregar columna "role" si no existe
ALTER TABLE "Notification"
  ADD COLUMN IF NOT EXISTS "role" TEXT;

-- 4. Agregar columna "link" para click-through navigation
ALTER TABLE "Notification"
  ADD COLUMN IF NOT EXISTS "link" TEXT;

-- 5. Crear tabla POSSaleItem para reportes de ventas POS
CREATE TABLE IF NOT EXISTS "POSSaleItem" (
  "id"          TEXT NOT NULL,
  "shiftId"     TEXT NOT NULL,
  "productId"   TEXT,
  "variantId"   TEXT,
  "productName" TEXT NOT NULL,
  "variantInfo" TEXT,
  "quantity"    INTEGER NOT NULL DEFAULT 1,
  "priceUSD"    DECIMAL(10,2) NOT NULL,
  "priceVES"    DECIMAL(15,2),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "POSSaleItem_pkey" PRIMARY KEY ("id")
);

-- 6. Índices para POSSaleItem
CREATE INDEX IF NOT EXISTS "POSSaleItem_shiftId_idx"   ON "POSSaleItem"("shiftId");
CREATE INDEX IF NOT EXISTS "POSSaleItem_createdAt_idx" ON "POSSaleItem"("createdAt");

-- 7. Índices para las nuevas columnas de Notification
CREATE INDEX IF NOT EXISTS "Notification_role_idx" ON "Notification"("role");
CREATE INDEX IF NOT EXISTS idx_notification_user ON "Notification"("userId");
CREATE INDEX IF NOT EXISTS idx_notification_type ON "Notification"("type");
CREATE INDEX IF NOT EXISTS idx_notification_isread ON "Notification"("isRead");

-- =============================================================================
-- Fin de la migración
-- =============================================================================
