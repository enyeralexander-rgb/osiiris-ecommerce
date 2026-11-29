import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { getProductBySlug, getRelatedProducts } from '@/actions/product.actions'
import { getExchangeRate } from '@/lib/currency.server'
import { ProductDetails } from '@/components/storefront/ProductDetails'
import { ProductCard } from '@/components/storefront/ProductCard'
import { FadeIn } from '@/components/shared/FadeIn'
import { StructuredData } from '@/components/seo/StructuredData'
import { query } from '@/lib/db'

const SITE_URL = 'https://osiiris.com'

export const dynamic = 'force-dynamic'

interface ProductPageProps {
  params: Promise<{ category: string; slug: string }>
}

interface ProductWithRelations {
  id: string
  name: string
  slug: string
  description: string
  mainImage: string
  imageUrls: string[]
  basePriceUSD: { toString: () => string } | number
  isVisible: boolean
  metaTitle: string | null
  metaDescription: string | null
  tags?: string[]
  category: { id: string; name: string; slug: string } | null
  variants: Array<{
    id: string
    sku: string
    color: string
    colorHex: string | null
    size: string
    stock: number
    imageUrls: string[]
    priceModifier: { toString: () => string } | number
    isActive: boolean
  }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { category, slug } = await params
  const result = await getProductBySlug(slug, category)

  if (!result.success || !result.data) {
    return { title: 'Producto no encontrado | OSIIRIS' }
  }

  const product = result.data
  const title = product.metaTitle || `${product.name} | OSIIRIS`
  const description =
    product.metaDescription ||
    product.description?.slice(0, 160) ||
    `Descubre ${product.name} en OSIIRIS - Moda de alto nivel`
  const price = Number(product.basePriceUSD)
  const canonicalUrl = `${SITE_URL}/producto/${category}/${slug}`

  return {
    title,
    description,
    keywords: [product.name, product.category?.name || 'moda', 'OSIIRIS', 'moda venezolana', ...(product.tags || [])],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      images: [{ url: product.mainImage, width: 800, height: 800, alt: product.name, type: 'image/jpeg' }],
      type: 'website',
      siteName: 'OSIIRIS',
      locale: 'es_VE',
      url: canonicalUrl,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [product.mainImage],
    },
    other: {
      'product:price:amount': price.toString(),
      'product:price:currency': 'USD',
      'product:availability': product.variants?.some((v: { stock: number }) => v.stock > 0)
        ? 'in stock'
        : 'out of stock',
      'product:brand': 'OSIIRIS',
    },
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { category, slug } = await params

  // Fetch en paralelo: producto + tasa de cambio + whatsappNumber (SSOT)
  const [result, exchangeRate, settingsRows] = await Promise.all([
    getProductBySlug(slug, category),
    getExchangeRate(),
    query<{ whatsappNumber: string | null }>(
      `SELECT "whatsappNumber" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    ),
  ])

  if (!result.success || !result.data) notFound()

  const rawProduct = result.data as unknown as ProductWithRelations

  if (!rawProduct.isVisible) notFound()

  const normalizedCategory = category.replace(/^\/|\/$/g, '').toLowerCase()
  const normalizedProductCategory = (rawProduct.category?.slug || '').replace(/^\/|\/$/g, '').toLowerCase()
  if (normalizedProductCategory !== normalizedCategory) notFound()

  // Serialize DECIMAL fields for Client Components
  const product = {
    ...rawProduct,
    basePriceUSD: Number(rawProduct.basePriceUSD),
    variants: rawProduct.variants?.map((v) => ({
      ...v,
      priceModifier: v.priceModifier ? Number(v.priceModifier) : 0,
    })) || [],
  }

  const whatsappNumber = settingsRows[0]?.whatsappNumber ?? null

  // Fecth related products based on category, excluding current product
  const relatedResult = product.category?.id
    ? await getRelatedProducts(product.category.id, product.id, 4)
    : { success: false, data: [] }
  const relatedProducts = relatedResult.success ? relatedResult.data || [] : []

  const hasStock = product.variants?.some((v) => v.stock > 0)
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.imageUrls?.length > 0 ? product.imageUrls : [product.mainImage],
    url: `${SITE_URL}/producto/${category}/${slug}`,
    brand: {
      '@type': 'Brand',
      name: 'OSIIRIS',
    },
    category: product.category?.name || 'Moda',
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/producto/${category}/${slug}`,
      priceCurrency: 'USD',
      price: product.basePriceUSD.toFixed(2),
      availability: hasStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'OSIIRIS',
      },
    },
  }

  return (
    <FadeIn duration={1.2} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <StructuredData data={productSchema} />
      <ProductDetails
        product={product}
        exchangeRate={exchangeRate}
        whatsappNumber={whatsappNumber}
        wishlistItemId={null}
      />

      {relatedProducts.length > 0 && (
        <section className="border-t border-black/10 mt-24 pt-16">
          <h2 className="text-2xl font-serif italic text-center mb-8">También podría interesarte</h2>
          <div className="flex md:grid md:grid-cols-4 gap-6 overflow-x-auto snap-x hide-scrollbar pb-4 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
            {relatedProducts.map((relatedProduct: any) => (
              <div key={relatedProduct.id} className="min-w-[70vw] md:min-w-0 snap-center shrink-0">
                <ProductCard product={relatedProduct} exchangeRate={exchangeRate} />
              </div>
            ))}
          </div>
        </section>
      )}
    </FadeIn>
  )
}
