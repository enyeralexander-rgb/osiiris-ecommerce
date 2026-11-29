import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { getExchangeRate } from '@/lib/currency.server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get('page') ?? 1))
  const limit = Math.min(24, Math.max(4, Number(searchParams.get('limit') ?? 8)))
  const offset = (page - 1) * limit

  try {
    const [exchangeRate, countRows, products] = await Promise.all([
      getExchangeRate(),
      query<{ total: number }>(
        `SELECT COUNT(id)::int AS total FROM "Product" WHERE "isVisible" = true`,
        []
      ),
      query<Record<string, unknown>>(
        `SELECT
           p.id, p.name, p.slug, p."mainImage",
           p."basePriceUSD"::float8 AS "basePriceUSD",
           p."isFeatured",
           c.name AS "categoryName", c.slug AS "categorySlug",
           COALESCE(
             json_agg(
               json_build_object(
                 'id', v.id, 'color', v.color, 'colorHex', v."colorHex",
                 'size', v.size, 'stock', v.stock,
                 'priceModifier', v."priceModifier"::float8
               ) ORDER BY v.color, v.size
             ) FILTER (WHERE v.id IS NOT NULL),
             '[]'
           ) AS variants
         FROM "Product" p
         LEFT JOIN "Category" c ON c.id = p."categoryId"
         LEFT JOIN "Variant" v ON v."productId" = p.id
         WHERE p."isVisible" = true
         GROUP BY p.id, c.name, c.slug
         ORDER BY p."isFeatured" DESC, p."createdAt" DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ])

    const total = countRows[0]?.total ?? 0

    return NextResponse.json({ products, total, exchangeRate, page, limit })
  } catch (err) {
    console.error('[GET /api/products/homepage]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
