-- Migración: Agregar PAYPAL y ZINLI al enum PaymentMethod
-- y columna paymentZinli a SystemSettings
-- IMPORTANTE: Ejecutar con la aplicación en modo mantenimiento

BEGIN;

-- 1. Renombrar enum actual para hacer el swap seguro
ALTER TYPE "PaymentMethod" RENAME TO "PaymentMethod_old";

-- 2. Crear nuevo enum con todos los valores
CREATE TYPE "PaymentMethod" AS ENUM (
  'PAGO_MOVIL', 'ZELLE', 'TRANSFERENCIA', 'EFECTIVO', 'PAYPAL', 'ZINLI'
);

-- 3. Migrar la columna Payment.method al nuevo tipo
ALTER TABLE "Payment"
  ALTER COLUMN method TYPE "PaymentMethod"
  USING method::text::"PaymentMethod";

-- 4. Eliminar el enum viejo
DROP TYPE "PaymentMethod_old";

-- 5. Agregar paymentZinli a SystemSettings
ALTER TABLE "SystemSettings"
  ADD COLUMN IF NOT EXISTS "paymentZinli" BOOLEAN NOT NULL DEFAULT false;

COMMIT;
