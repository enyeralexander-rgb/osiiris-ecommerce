-- Migración: Añadir paymentMethod a POSSaleItem
ALTER TABLE "POSSaleItem" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT NOT NULL DEFAULT 'CASH';
