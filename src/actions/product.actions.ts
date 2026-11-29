'use server'

import { query, queryOne, execute, getClient } from '@/lib/db'
import { deleteFiles } from '@/lib/blob'
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  type CreateProductInput,
  type UpdateProductInput,
  type ProductQueryInput,
} from '@/lib/zod-schemas'
import { revalidatePath } from 'next/cache'
import { ensureInventoryIntegrity } from '@/lib/inventory'
import { checkAdminOrStaff } from '@/lib/auth-helpers'
import { createNotification } from './notification.actions'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

// checkAdminAccess() → delegado al helper centralizado checkAdminOrStaff()
// Permite ADMIN y STAFF (ver src/lib/auth-helpers.ts)
const checkAdminAccess = checkAdminOrStaff

// ==================== CREATE PRODUCT ====================

export async function createProduct(input: CreateProductInput): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = createProductSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data
    
    // SANITIZATION: Ensure slug doesn't have redundant category or extra slashes
    const category = await queryOne<{ slug: string }>('SELECT slug FROM "Category" WHERE id = $1', [data.categoryId])
    const catPrefix = category?.slug ? `${category.slug.toLowerCase().trim()}/` : ''
    let cleanSlug = data.slug.toLowerCase().trim().replace(/^\/|\/$/g, '')
    if (cleanSlug.startsWith(catPrefix)) {
      cleanSlug = cleanSlug.replace(catPrefix, '')
    }
    data.slug = cleanSlug

    const existingProduct = await queryOne<{ id: string }>(
      'SELECT id FROM "Product" WHERE slug = $1',
      [data.slug]
    )

    if (existingProduct) {
      return { success: false, error: 'El slug ya existe, usa otro nombre' }
    }

    const client = await getClient()
    try {
      await client.query('BEGIN')

      const productResult = await client.query(
        `INSERT INTO "Product" (id, name, slug, description, "mainImage", "imageUrls", "basePriceUSD", "categoryId", tags, "isVisible", "isFeatured", "metaTitle", "metaDescription", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5::text[], $6, $7, $8::text[], $9, $10, $11, $12, NOW(), NOW())
         RETURNING id, slug`,
        [
          data.name,
          data.slug,
          data.description,
          data.mainImage,
          data.imageUrls ?? [],
          data.basePriceUSD,
          data.categoryId,
          data.tags ?? [],
          data.isVisible ?? true,
          data.isFeatured ?? false,
          data.metaTitle || data.name.slice(0, 60),
          data.metaDescription || data.description.slice(0, 160),
        ]
      )
      const newProduct = productResult.rows[0]
      const productId = newProduct.id

      if (data.variants && data.variants.length > 0) {
        for (const variant of data.variants) {
          await client.query(
            `INSERT INTO "Variant" (id, "productId", sku, color, "colorHex", size, stock, "imageUrls", "priceModifier", "isActive", "createdAt", "updatedAt")
             VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7::text[], $8, $9, NOW(), NOW())`,
            [
              productId,
              variant.sku,
              variant.color,
              variant.colorHex ?? null,
              variant.size,
              variant.stock ?? 0,
              variant.imageUrls ?? [],
              variant.priceModifier ?? 0,
              variant.isActive ?? true,
            ]
          )
        }
      }

      await client.query(
        `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
         VALUES (gen_random_uuid()::text, $1, 'CREATE_PRODUCT', 'products', $2, $3::jsonb)`,
        [access.userId, productId, JSON.stringify({ productName: data.name, variantCount: data.variants?.length || 0 })]
      )

      await client.query('COMMIT')

      revalidatePath('/admin/products')
      revalidatePath('/catalogo')

      return {
        success: true,
        data: { id: newProduct.id, slug: newProduct.slug },
      }
    } catch (txError) {
      await client.query('ROLLBACK')
      throw txError
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Error creating product:', error)
    return { success: false, error: 'Error al crear el producto' }
  }
}

// ==================== UPDATE PRODUCT ====================

export async function updateProduct(input: UpdateProductInput): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const validation = updateProductSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { id, variants, ...data } = validation.data

    // SANITIZATION: If slug is updated, ensure it's clean
    if (data.slug) {
      const catId = data.categoryId || (await queryOne<{ categoryId: string }>('SELECT "categoryId" FROM "Product" WHERE id = $1', [id]))?.categoryId
      const category = await queryOne<{ slug: string }>('SELECT slug FROM "Category" WHERE id = $1', [catId])
      const catPrefix = category?.slug ? `${category.slug.toLowerCase().trim()}/` : ''
      let cleanSlug = data.slug.toLowerCase().trim().replace(/^\/|\/$/g, '')
      if (cleanSlug.startsWith(catPrefix)) {
        cleanSlug = cleanSlug.replace(catPrefix, '')
      }
      data.slug = cleanSlug
    }

    const existingProduct = await queryOne<{ slug: string; name: string; category_slug: string }>(
      `SELECT p.slug, p.name, c.slug as category_slug 
       FROM "Product" p 
       JOIN "Category" c ON c.id = p."categoryId" 
       WHERE p.id = $1`,
      [id]
    )

    if (!existingProduct) {
      return { success: false, error: 'Producto no encontrado' }
    }

    if (data.slug && data.slug !== existingProduct.slug) {
      const slugExists = await queryOne<{ id: string }>(
        'SELECT id FROM "Product" WHERE slug = $1',
        [data.slug]
      )
      if (slugExists) {
        return { success: false, error: 'El slug ya existe' }
      }
    }

    const client = await getClient()
    try {
      await client.query('BEGIN')

      const updates: string[] = ['"updatedAt" = NOW()']
      const values: unknown[] = []
      let i = 1
      if (data.name !== undefined) { updates.push(`name = $${i++}`); values.push(data.name) }
      if (data.slug !== undefined) { updates.push(`slug = $${i++}`); values.push(data.slug) }
      if (data.description !== undefined) { updates.push(`description = $${i++}`); values.push(data.description) }
      if (data.mainImage !== undefined) { updates.push(`"mainImage" = $${i++}`); values.push(data.mainImage) }
      if (data.imageUrls !== undefined) { updates.push(`"imageUrls" = $${i++}::text[]`); values.push(data.imageUrls) }
      if (data.basePriceUSD !== undefined) { updates.push(`"basePriceUSD" = $${i++}`); values.push(data.basePriceUSD) }
      if (data.categoryId !== undefined) { updates.push(`"categoryId" = $${i++}`); values.push(data.categoryId) }
      if (data.tags !== undefined) { updates.push(`tags = $${i++}::text[]`); values.push(data.tags) }
      if (data.isVisible !== undefined) { updates.push(`"isVisible" = $${i++}`); values.push(data.isVisible) }
      if (data.isFeatured !== undefined) { updates.push(`"isFeatured" = $${i++}`); values.push(data.isFeatured) }
      if (data.metaTitle !== undefined) { updates.push(`"metaTitle" = $${i++}`); values.push(data.metaTitle) }
      if (data.metaDescription !== undefined) { updates.push(`"metaDescription" = $${i++}`); values.push(data.metaDescription) }

      if (values.length > 0) {
        values.push(id)
        await client.query(
          `UPDATE "Product" SET ${updates.join(', ')} WHERE id = $${i}`,
          values
        )
      }

      if (variants && variants.length > 0) {
        // IDEMPOTENT VARIANT SYNC (Preserves IDs to protect shopping carts)
        const currentVariants = await query<{ id: string, color: string, size: string, sku: string }>(
          'SELECT id, color, size, sku FROM "Variant" WHERE "productId" = $1',
          [id]
        )

        const incomingVariantIds = new Set<string>()

        for (const v of variants) {
          // Find matching existing variant by SKU or Attributes
          const existing = currentVariants.find(cv => cv.sku === v.sku || (cv.color === v.color && cv.size === v.size))
          
          if (existing) {
            incomingVariantIds.add(existing.id)
            await client.query(
              `UPDATE "Variant" SET sku = $1, color = $2, "colorHex" = $3, size = $4, stock = $5, "imageUrls" = $6, "priceModifier" = $7, "isActive" = $8, "updatedAt" = NOW()
               WHERE id = $9`,
              [v.sku, v.color, v.colorHex ?? null, v.size, v.stock ?? 0, v.imageUrls ?? [], v.priceModifier ?? 0, v.isActive ?? true, existing.id]
            )
          } else {
            const newId = (await client.query(
              `INSERT INTO "Variant" (id, "productId", sku, color, "colorHex", size, stock, "imageUrls", "priceModifier", "isActive", "createdAt", "updatedAt")
               VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7::text[], $8, $9, NOW(), NOW())
               RETURNING id`,
              [id, v.sku, v.color, v.colorHex ?? null, v.size, v.stock ?? 0, v.imageUrls ?? [], v.priceModifier ?? 0, v.isActive ?? true]
            )).rows[0].id
            incomingVariantIds.add(newId)
          }
        }

        // Delete variants that were removed
        const toDelete = currentVariants.filter(cv => !incomingVariantIds.has(cv.id)).map(cv => cv.id)
        if (toDelete.length > 0) {
          await client.query('DELETE FROM "Variant" WHERE id = ANY($1::text[])', [toDelete])
        }
      }

      await client.query(
        `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
         VALUES (gen_random_uuid()::text, $1, 'UPDATE_PRODUCT', 'products', $2, $3::jsonb)`,
        [access.userId, id, JSON.stringify({ updatedFields: Object.keys(data) })]
      )

      await client.query('COMMIT')

      revalidatePath('/admin/products')
      revalidatePath('/catalogo')
      revalidatePath(`/producto/${existingProduct.category_slug}/${existingProduct.slug}`)
      if (data.slug && data.slug !== existingProduct.slug) {
        revalidatePath(`/producto/${existingProduct.category_slug}/${data.slug}`)
      }

      return { success: true }
    } catch (txError) {
      await client.query('ROLLBACK')
      throw txError
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Error updating product:', error)
    return { success: false, error: 'Error al actualizar el producto' }
  }
}

// ==================== DELETE PRODUCT ====================

export async function deleteProduct(id: string, hardDelete: boolean = false): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    const product = await queryOne<{ id: string; name: string; "mainImage": string }>(
      'SELECT id, name, "mainImage" FROM "Product" WHERE id = $1',
      [id]
    )

    if (!product) {
      return { success: false, error: 'Producto no encontrado' }
    }

    const variantRows = await query<{ id: string; "imageUrls": string[] }>(
      'SELECT id, "imageUrls" FROM "Variant" WHERE "productId" = $1',
      [id]
    )
    const variantIds = variantRows.map((v) => v.id)

    if (hardDelete) {
      const orderItemCount = await queryOne<{ count: string }>(
        'SELECT COUNT(*)::text as count FROM "OrderItem" WHERE "variantId" = ANY($1::text[])',
        [variantIds]
      )
      const count = parseInt(orderItemCount?.count ?? '0', 10)
      if (count > 0) {
        return {
          success: false,
          error: 'No se puede borrar: el producto tiene ventas asociadas. Usa "Ocultar".',
        }
      }

      const imageUrls = [product.mainImage]
      variantRows.forEach((v) => {
        if (v.imageUrls && Array.isArray(v.imageUrls)) {
          imageUrls.push(...v.imageUrls)
        }
      })
      await deleteFiles(imageUrls.filter(Boolean))

      await execute('DELETE FROM "Product" WHERE id = $1', [id])

      await execute(
        `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
         VALUES (gen_random_uuid()::text, $1, 'DELETE_PRODUCT_HARD', 'products', $2, $3::jsonb)`,
        [access.userId, id, JSON.stringify({ productName: product.name })]
      )
    } else {
      await execute('UPDATE "Product" SET "isVisible" = false, "updatedAt" = NOW() WHERE id = $1', [id])

      await execute(
        `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
         VALUES (gen_random_uuid()::text, $1, 'DELETE_PRODUCT_SOFT', 'products', $2, $3::jsonb)`,
        [access.userId, id, JSON.stringify({ productName: product.name })]
      )
    }

    revalidatePath('/admin/products')
    revalidatePath('/catalogo')

    return { success: true }
  } catch (error: any) {
    if (error?.code === '23503') {
      return { success: false, error: 'No se puede eliminar este registro porque está siendo utilizado por otros elementos en el sistema (ej. productos, órdenes).' }
    }
    console.error('Error deleting product:', error)
    return { success: false, error: 'Error al eliminar el producto' }
  }
}

// ==================== GET PRODUCTS ====================

export async function getProducts(input?: Partial<ProductQueryInput>) {
  try {
    // Lazy cleanup for expired stock reservations
    await ensureInventoryIntegrity().catch(e => console.error(e))

    const validation = productQuerySchema.safeParse(input || {})
    const queryParams = validation.success ? validation.data : productQuerySchema.parse({})

    const { page, limit, categoryId, search, minPrice, maxPrice, tags, isVisible, isFeatured, sortBy, sortOrder } = queryParams

    const skip = (page - 1) * limit

    const conditions: string[] = ['1=1']
    const params: unknown[] = []
    let paramIdx = 1

    if (categoryId) {
      conditions.push(`p."categoryId" = $${paramIdx++}`)
      params.push(categoryId)
    }
    if (typeof isVisible === 'boolean') {
      conditions.push(`p."isVisible" = $${paramIdx++}`)
      params.push(isVisible)
    }
    if (typeof isFeatured === 'boolean') {
      conditions.push(`p."isFeatured" = $${paramIdx++}`)
      params.push(isFeatured)
    }
    if (search) {
      conditions.push(`(p.name ILIKE $${paramIdx} OR p.description ILIKE $${paramIdx} OR $${paramIdx} = ANY(p.tags))`)
      params.push(`%${search}%`)
      paramIdx++
    }
    if (minPrice != null) {
      conditions.push(`p."basePriceUSD" >= $${paramIdx++}`)
      params.push(minPrice)
    }
    if (maxPrice != null) {
      conditions.push(`p."basePriceUSD" <= $${paramIdx++}`)
      params.push(maxPrice)
    }
    if (tags && tags.length > 0) {
      conditions.push(`p.tags && $${paramIdx++}::text[]`)
      params.push(tags)
    }

    const whereClause = conditions.length > 0 ? conditions.join(' AND ') : 'TRUE'
    const orderCol = sortBy === 'createdAt' ? 'p."createdAt"' : sortBy === 'price' ? 'p."basePriceUSD"' : 'p.name'
    const orderDir = sortOrder === 'desc' ? 'DESC' : 'ASC'

    const products = await query<{
      id: string
      name: string
      slug: string
      description: string
      mainImage: string
      basePriceUSD: string
      categoryId: string
      tags: string[] | null
      isVisible: boolean
      isFeatured: boolean
      metaTitle: string | null
      metaDescription: string | null
      createdAt: Date
      updatedAt: Date
      category_id: string
      category_name: string
      category_slug: string
    }>(
      `SELECT p.id, p.name, p.slug, p.description, p."mainImage", p."basePriceUSD", p."categoryId", p.tags,
              p."isVisible", p."isFeatured", p."metaTitle", p."metaDescription", p."createdAt", p."updatedAt",
              c.id as "category_id", c.name as "category_name", c.slug as "category_slug"
       FROM "Product" p
       JOIN "Category" c ON c.id = p."categoryId"
       WHERE ${whereClause}
       ORDER BY ${orderCol} ${orderDir}
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, skip]
    )

    const totalResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM "Product" p WHERE ${whereClause}`,
      params
    )
    const total = parseInt(totalResult?.count ?? '0', 10)

    const productIds = products.map((p) => p.id)
    const variantsList = productIds.length > 0
      ? await query<{
          productId: string
          id: string
          sku: string
          color: string
          colorHex: string | null
          size: string
          stock: number
          imageUrls: string[] | null
          priceModifier: string
        }>(
          `SELECT "productId", id, sku, color, "colorHex", size, stock, "imageUrls", "priceModifier"
           FROM "Variant" WHERE "productId" = ANY($1::text[]) AND "isActive" = true`,
          [productIds]
        )
      : []

    const variantsByProduct = new Map<string, typeof variantsList>()
    for (const v of variantsList) {
      const list = variantsByProduct.get(v.productId) ?? []
      list.push(v)
      variantsByProduct.set(v.productId, list)
    }

    const productsWithVariants = products.map((p) => ({
      ...p,
      category: { id: p.category_id, name: p.category_name, slug: p.category_slug },
      variants: (variantsByProduct.get(p.id) ?? []).map((v) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        colorHex: v.colorHex,
        size: v.size,
        stock: v.stock,
        imageUrls: v.imageUrls,
        priceModifier: v.priceModifier,
      })),
    }))

    return {
      success: true,
      data: {
        products: productsWithVariants,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    }
  } catch (error) {
    console.error('Error fetching products:', error)
    return { success: false, error: 'Error al obtener productos', data: null }
  }
}

// ==================== GET PRODUCT BY ID (ADMIN) ====================

export async function getProductById(productId: string) {
  try {
    const product = await queryOne<{
      id: string
      name: string
      slug: string
      description: string
      mainImage: string
      basePriceUSD: string
      categoryId: string
      tags: string[] | null
      isVisible: boolean
      isFeatured: boolean
      metaTitle: string | null
      metaDescription: string | null
    }>('SELECT * FROM "Product" WHERE id = $1', [productId])

    if (!product) {
      return { success: false, error: 'Producto no encontrado', data: null }
    }

    const variants = await query<{
      id: string
      sku: string
      color: string
      colorHex: string | null
      size: string
      stock: number
      imageUrls: string[] | null
      priceModifier: string
      isActive: boolean
    }>(
      'SELECT id, sku, color, "colorHex", size, stock, "imageUrls", "priceModifier", "isActive" FROM "Variant" WHERE "productId" = $1 ORDER BY color ASC, size ASC',
      [product.id]
    )

    return {
      success: true,
      data: {
        ...product,
        variants,
      },
    }
  } catch (error) {
    console.error('Error fetching product:', error)
    return { success: false, error: 'Error al obtener el producto', data: null }
  }
}

// ==================== GET SINGLE PRODUCT ====================

export async function getProductBySlug(slug: string, categorySlug?: string) {
  try {
    // ── Fase 4 Opt: 1 JOIN + JSON_AGG en lugar de 3 SELECTs separados ──
    const buildSql = (whereClause: string) => `
      SELECT
        p.*,
        row_to_json(c.*) AS category,
        COALESCE(
          json_agg(
            json_build_object(
              'id', v.id, 'sku', v.sku, 'color', v.color, 'colorHex', v."colorHex",
              'size', v.size, 'stock', v.stock, 'imageUrls', v."imageUrls",
              'priceModifier', v."priceModifier", 'isActive', v."isActive",
              'productId', v."productId", 'createdAt', v."createdAt", 'updatedAt', v."updatedAt"
            ) ORDER BY v.color ASC, v.size ASC
          ) FILTER (WHERE v.id IS NOT NULL AND v."isActive" = true),
          '[]'::json
        ) AS variants
      FROM "Product" p
      LEFT JOIN "Category" c ON c.id = p."categoryId"
      LEFT JOIN "Variant" v ON v."productId" = p.id AND v."isActive" = true
      WHERE ${whereClause}
      GROUP BY p.id, c.id
    `

    type ProductRow = {
      id: string; name: string; slug: string; description: string | null
      mainImage: string; images: string[]; tags: string[] | null
      basePriceUSD: string; isVisible: boolean; isFeatured: boolean
      metaTitle: string | null; metaDescription: string | null
      categoryId: string; createdAt: Date; updatedAt: Date
      category: { id: string; name: string; slug: string } | null
      variants: Array<{
        id: string; sku: string | null; color: string; colorHex: string | null
        size: string; stock: number; imageUrls: string[] | null
        priceModifier: string; isActive: boolean; productId: string
        createdAt: Date; updatedAt: Date
      }>
    }

    let row = await queryOne<ProductRow>(buildSql('LOWER(p.slug) = LOWER($1)'), [slug])

    // FALLBACK: legacy category/slug format
    if (!row) {
      row = await queryOne<ProductRow>(buildSql("LOWER(p.slug) LIKE LOWER($1)"), [`%/${slug}`])
    }

    if (!row) {
      return { success: false, error: 'Producto no encontrado', data: null }
    }

    if (categorySlug && row.category?.slug.toLowerCase() !== categorySlug.toLowerCase()) {
      return { success: false, error: 'Producto no encontrado en esta categoría', data: null }
    }

    return {
      success: true,
      data: { ...row, category: row.category ?? undefined, variants: row.variants ?? [] },
    }
  } catch (error) {
    console.error('Error fetching product:', error)
    return { success: false, error: 'Error al obtener el producto', data: null }
  }
}

// ==================== UPDATE VARIANT STOCK ====================

export async function updateVariantStock(
  variantId: string,
  quantity: number,
  operation: 'add' | 'subtract' | 'set'
): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) {
      return { success: false, error: access.error }
    }

    // ── T3 Atomic stock operations (eliminan race condition Read→Compute→SET) ──
    // execute() retorna rowCount como number directamente
    let rowCount: number
    if (operation === 'add') {
      // stock = stock + delta  (atómico, nunca negativo si el stock base es ≥ 0)
      rowCount = await execute(
        'UPDATE "Variant" SET stock = stock + $1, "updatedAt" = NOW() WHERE id = $2',
        [quantity, variantId]
      )
    } else if (operation === 'subtract') {
      // stock = MAX(0, stock - delta)  (atómico, no puede bajar de 0)
      rowCount = await execute(
        'UPDATE "Variant" SET stock = GREATEST(0, stock - $1), "updatedAt" = NOW() WHERE id = $2',
        [quantity, variantId]
      )
    } else {
      // set: asignación directa (operación administrativa consciente)
      rowCount = await execute(
        'UPDATE "Variant" SET stock = $1, "updatedAt" = NOW() WHERE id = $2',
        [Math.max(0, quantity), variantId]
      )
    }

    // Si no afectó ninguna fila, la variante no existe
    if (rowCount === 0) {
      return { success: false, error: 'Variante no encontrada' }
    }

    // Low-stock observability log + notificación
    const updated = await queryOne<{ stock: number; product_name: string; color: string; size: string }>(
      `SELECT v.stock, p.name as product_name, v.color, v.size
       FROM "Variant" v JOIN "Product" p ON p.id = v."productId"
       WHERE v.id = $1`,
      [variantId]
    )
    if (updated && updated.stock <= 5 && updated.stock >= 0) {
      console.warn(`[OSIIRIS] Low stock alert: Variant ${variantId} → ${updated.stock} unidades restantes`)
      if (updated.stock <= 5) {
        createNotification({
          role: 'ADMIN',
          type: 'LOW_STOCK',
          title: 'Stock bajo',
          message: `${updated.product_name} (${updated.color}/${updated.size}) tiene ${updated.stock} unidades.`,
          data: { variantId, stock: updated.stock },
          link: '/admin/products',
        }).catch((e: unknown) => console.error('[Notifications] Error notificando stock bajo:', e))
      }
    }

    revalidatePath('/admin/products')

    return { success: true }
  } catch (error) {
    console.error('Error updating stock:', error)
    return { success: false, error: 'Error al actualizar stock' }
  }
}


// ==================== GET CATEGORIES ====================

export async function getCategories(): Promise<ActionResult<Array<{ id: string; name: string; slug: string }>>> {
  try {
    const categories = await query<{ id: string; name: string; slug: string }>(
      'SELECT id, name, slug FROM "Category" ORDER BY name ASC'
    )

    return { success: true, data: categories }
  } catch (error) {
    console.error('Error fetching categories:', error)
    return { success: false, error: 'Error al cargar las categorías' }
  }
}

// ==================== GET RELATED PRODUCTS ====================

export async function getRelatedProducts(categoryId: string, excludeProductId: string, limit: number = 4): Promise<ActionResult<any[]>> {
  try {
    const products = await query<any>(
      `
      SELECT 
        p.id, p.name, p.slug, p.description, p."mainImage",
        p."basePriceUSD",
        c.name as "categoryName", c.slug as "categorySlug",
        COALESCE(
          json_agg(
            json_build_object(
              'id', v.id,
              'sku', v.sku,
              'color', v.color,
              'colorHex', v."colorHex",
              'size', v.size,
              'stock', v.stock,
              'priceModifier', v."priceModifier",
              'imageUrls', v."imageUrls",
              'isActive', v."isActive"
            ) ORDER BY v.color, v.size
          ) FILTER (WHERE v.id IS NOT NULL),
          '[]'
        ) as variants
      FROM "Product" p
      LEFT JOIN "Category" c ON p."categoryId" = c.id
      LEFT JOIN "Variant" v ON p.id = v."productId"
      WHERE p."categoryId" = $1 AND p.id != $2 AND p."isVisible" = true
        AND (
          SELECT SUM(stock) FROM "Variant" WHERE "productId" = p.id AND "isActive" = true
        ) > 0
      GROUP BY p.id, c.name, c.slug
      ORDER BY RANDOM()
      LIMIT $3
      `,
      [categoryId, excludeProductId, limit]
    )

    // Map amounts as requested
    const mappedProducts = products.map((p) => ({
      ...p,
      basePriceUSD: Number(p.basePriceUSD),
      variants: Array.isArray(p.variants) ? p.variants.map((v: any) => ({
        ...v,
        priceModifier: Number(v.priceModifier)
      })) : []
    }))

    return { success: true, data: mappedProducts }
  } catch (error) {
    console.error('Error fetching related products:', error)
    return { success: false, error: 'Error al buscar productos sugeridos' }
  }
}
