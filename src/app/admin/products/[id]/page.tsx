import { notFound } from 'next/navigation'
import { getProductById } from '@/actions/product.actions'
import { getCategories } from '@/actions/admin.actions'
import { ProductForm } from '@/components/admin/ProductForm'

interface EditProductPageProps {
  params: Promise<{ id: string }>
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params

  const [{ data: product }, { data: categories }] = await Promise.all([
    getProductById(id),
    getCategories(),
  ])

  if (!product) {
    notFound()
  }

  const initialData = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    mainImage: product.mainImage,
    basePriceUSD: Number(product.basePriceUSD),
    categoryId: product.categoryId,
    tags: (product.tags || []) as string[],
    isVisible: product.isVisible,
    isFeatured: product.isFeatured,
    metaTitle: product.metaTitle || '',
    metaDescription: product.metaDescription || '',
    variants: product.variants.map((v) => ({
      sku: v.sku,
      color: v.color,
      colorHex: v.colorHex || '',
      size: v.size,
      stock: v.stock,
      priceModifier: Number(v.priceModifier),
      imageUrls: v.imageUrls ?? [],
      isActive: v.isActive,
    })),
  }

  return (
    <div className="max-w-4xl mx-auto">
      <ProductForm 
        categories={categories || []} 
        initialData={initialData}
      />
    </div>
  )
}
