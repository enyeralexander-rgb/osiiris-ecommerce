import Link from 'next/link'
import { getProducts } from '@/actions/product.actions'
import { getCategories } from '@/actions/admin.actions'
import { Button, Card, CardContent } from '@/components/ui'
import { ProductsTable } from '@/components/admin/ProductsTable'

export default async function ProductsPage() {
  const [productsResult, categoriesResult] = await Promise.all([
    getProducts({ limit: 50 }),
    getCategories(),
  ])

  const rawProducts = productsResult.data?.products || []
  const categories = categoriesResult.data || []

  // Serialize Decimal fields for Client Components
  const products = rawProducts.map((product) => ({
    ...product,
    basePriceUSD: Number(product.basePriceUSD),
    variants: product.variants?.map((variant) => ({
      ...variant,
      priceModifier: variant.priceModifier ? Number(variant.priceModifier) : 0,
    })) || [],
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium text-[--color-muted]">
            {products.length} productos en catálogo
          </h2>
        </div>
        <Link href="/admin/products/new">
          <Button>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nuevo Producto
          </Button>
        </Link>
      </div>

      {/* Products Table */}
      {products.length === 0 ? (
        <Card variant="glass">
          <CardContent className="py-16 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[--color-accent]/10 flex items-center justify-center">
              <svg className="w-8 h-8 text-[--color-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-2">No hay productos todavía</h3>
            <p className="text-[--color-muted] mb-6">
              Comienza creando tu primer producto para el catálogo.
            </p>
            <Link href="/admin/products/new">
              <Button>Crear Primer Producto</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ProductsTable products={products} categories={categories} />
      )}
    </div>
  )
}
