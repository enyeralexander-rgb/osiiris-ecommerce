-- Add imageUrls array to Product table to support the Bershka-style multi-image gallery
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
