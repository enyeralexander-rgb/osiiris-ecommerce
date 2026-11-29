import { MetadataRoute } from 'next'
import { query } from '@/lib/db'

const SITE_URL = 'https://osiiris.com'

interface ProductRow {
  slug: string
  category_slug: string
  updated_at: Date
}

interface CategoryRow {
  slug: string
  updated_at: Date
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Páginas estáticas con prioridades
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/catalogo`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/colecciones`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/contacto`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/envios`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/terminos`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/privacidad`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ]

  // Páginas de producto dinámicas
  let productPages: MetadataRoute.Sitemap = []
  try {
    const products = await query<ProductRow>(
      `SELECT p.slug, c.slug AS category_slug, p."updatedAt" AS updated_at
       FROM "Product" p
       JOIN "Category" c ON c.id = p."categoryId"
       WHERE p."isVisible" = true AND c."isActive" = true
       ORDER BY p."updatedAt" DESC`
    )
    productPages = products.map((p) => ({
      url: `${SITE_URL}/producto/${p.category_slug}/${p.slug}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }))
  } catch {
    // En build sin DB, devolver vacío para no romper el build
    productPages = []
  }

  // Páginas de categoría dinámicas
  let categoryPages: MetadataRoute.Sitemap = []
  try {
    const categories = await query<CategoryRow>(
      `SELECT slug, NOW() AS updated_at
       FROM "Category"
       WHERE "isActive" = true
       ORDER BY "sortOrder" ASC`
    )
    categoryPages = categories.map((c) => ({
      url: `${SITE_URL}/catalogo?categoria=${c.slug}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }))
  } catch {
    categoryPages = []
  }

  return [...staticPages, ...productPages, ...categoryPages]
}
