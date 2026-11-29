-- Migration: add_pos_sale_item
-- Purpose: Track individual items sold via POS terminal so they appear in product reports.
-- Run once against your Postgres database.

CREATE TABLE IF NOT EXISTS "POSSaleItem" (
  "id"          TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "shiftId"     TEXT        NOT NULL,
  "variantId"   TEXT        NOT NULL,
  "productId"   TEXT        NOT NULL,
  "productName" TEXT        NOT NULL,
  "variantInfo" TEXT        NOT NULL DEFAULT '',
  "quantity"    INTEGER     NOT NULL,
  "priceUSD"    DECIMAL(12,2) NOT NULL,
  "createdAt"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "POSSaleItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "POSSaleItem_shiftId_fkey" FOREIGN KEY ("shiftId")
    REFERENCES "CashShift"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "POSSaleItem_variantId_fkey" FOREIGN KEY ("variantId")
    REFERENCES "Variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "POSSaleItem_productId_fkey" FOREIGN KEY ("productId")
    REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "POSSaleItem_shiftId_idx"   ON "POSSaleItem"("shiftId");
CREATE INDEX IF NOT EXISTS "POSSaleItem_variantId_idx" ON "POSSaleItem"("variantId");
CREATE INDEX IF NOT EXISTS "POSSaleItem_createdAt_idx" ON "POSSaleItem"("createdAt");
