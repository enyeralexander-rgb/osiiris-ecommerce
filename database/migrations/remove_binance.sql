-- =============================================================================
-- Migración: Eliminar Binance Pay del sistema
-- Ejecutar en producción con precaución
-- =============================================================================

BEGIN;

-- ─── 1. Reclasificar pagos BINANCE pendientes (si los hay) ───────────────────
-- Los que estén PENDING se cancelan; los VERIFIED ya no son reversibles
UPDATE "Payment"
SET method = 'TRANSFERENCIA'
WHERE method = 'BINANCE'
  AND status = 'PENDING';

-- ─── 2. Eliminar columnas Binance de UserBankingDetails ──────────────────────
ALTER TABLE "UserBankingDetails"
  DROP COLUMN IF EXISTS "binanceEmail",
  DROP COLUMN IF EXISTS "binancePayId";

-- ─── 3. Eliminar columnas Binance de SystemSettings ─────────────────────────
ALTER TABLE "SystemSettings"
  DROP COLUMN IF EXISTS "paymentBinance",
  DROP COLUMN IF EXISTS "binanceEmail",
  DROP COLUMN IF EXISTS "binancePayId";

-- ─── 4. Recrear el ENUM PaymentMethod sin BINANCE ───────────────────────────
-- PostgreSQL no permite DROP VALUE en enums; hay que recrearlo.

-- 4a. Convertir la columna a TEXT temporalmente
ALTER TABLE "Payment"
  ALTER COLUMN method TYPE TEXT USING method::TEXT;

-- 4b. Eliminar el tipo antiguo
DROP TYPE "PaymentMethod";

-- 4c. Crear el tipo nuevo sin BINANCE
CREATE TYPE "PaymentMethod" AS ENUM ('PAGO_MOVIL', 'ZELLE', 'TRANSFERENCIA', 'EFECTIVO');

-- 4d. Restaurar el tipo correcto en la columna
ALTER TABLE "Payment"
  ALTER COLUMN method TYPE "PaymentMethod" USING method::"PaymentMethod";

COMMIT;

-- ─── Verificación ────────────────────────────────────────────────────────────
SELECT enumlabel FROM pg_enum
  JOIN pg_type ON pg_type.oid = pg_enum.enumtypid
WHERE pg_type.typname = 'PaymentMethod'
ORDER BY enumsortorder;
-- Debe mostrar: PAGO_MOVIL, ZELLE, TRANSFERENCIA, EFECTIVO (sin BINANCE)
