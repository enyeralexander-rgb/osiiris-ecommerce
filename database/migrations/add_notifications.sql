-- =============================================================================
-- OSIIRIS — Migración: Sistema de Notificaciones (ampliado)
-- =============================================================================
-- Convierte el campo "type" de ENUM a TEXT para soportar tipos extensibles,
-- agrega la columna "role" para notificaciones dirigidas a un rol,
-- hace "userId" nullable y crea los índices adicionales necesarios.
-- Idempotente: ejecutable múltiples veces sin error.
-- =============================================================================

-- 1. Convertir columna "type" de ENUM a TEXT (si todavía es de tipo enum)
--    Usamos ALTER COLUMN ... TYPE TEXT para desacoplar del ENUM "NotificationType".
--    Si ya es TEXT, este comando es un no-op seguro.
ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE TEXT USING "type"::text;

-- 2. Agregar columna "role" para notificaciones dirigidas a un rol completo
--    (ADMIN, STAFF, etc.) en lugar de un usuario específico.
ALTER TABLE "Notification"
  ADD COLUMN IF NOT EXISTS "role" TEXT;

-- 3. Hacer "userId" nullable para notificaciones de rol (sin usuario específico).
ALTER TABLE "Notification"
  ALTER COLUMN "userId" DROP NOT NULL;

-- 4. Índices adicionales para las nuevas consultas de rol y tipo.
CREATE INDEX IF NOT EXISTS idx_notification_user
  ON "Notification"("userId");

CREATE INDEX IF NOT EXISTS idx_notification_role
  ON "Notification"("role")
  WHERE "role" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notification_type
  ON "Notification"("type");

CREATE INDEX IF NOT EXISTS idx_notification_isread
  ON "Notification"("isRead");

-- =============================================================================
-- Fin de la migración
-- =============================================================================
