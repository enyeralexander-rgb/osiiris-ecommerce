-- ============================================================
-- OSIIRIS v2.0 — Migración de Rol CASHIER y tabla CashShift
-- Ejecutar en Vercel Postgres (psql $DATABASE_URL -f migrate_cashier_pos.sql)
-- ============================================================

-- 1. Añadir el valor 'CASHIER' al enum Role (si no existe)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'CASHIER'
      AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'Role')
  ) THEN
    ALTER TYPE "Role" ADD VALUE 'CASHIER';
  END IF;
END
$$;

-- 2. Crear tabla CashShift (Cierre de Caja POS)
CREATE TABLE IF NOT EXISTS "CashShift" (
  "id"            TEXT        NOT NULL,
  "userId"        TEXT        NOT NULL,
  "startTime"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endTime"       TIMESTAMP(3),
  "initialAmount" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  "finalAmount"   DECIMAL(10,2),
  "totalSales"    DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  "status"        TEXT        NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  "notes"         TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashShift_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CashShift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CashShift_userId_idx" ON "CashShift"("userId");
CREATE INDEX IF NOT EXISTS "CashShift_status_idx"  ON "CashShift"("status");

-- 3. Columna posOrderId en Order para vincular venta POS a turno de caja
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cashShiftId" TEXT REFERENCES "CashShift"("id") ON DELETE SET NULL;

-- ============================================================
-- FIN — Verificar con:
--   SELECT * FROM pg_enum WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'Role');
--   \d "CashShift"
-- ============================================================
