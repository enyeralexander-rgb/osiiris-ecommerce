import Link from 'next/link'
import { Metadata } from 'next'
import { query } from '@/lib/db'
import { Card, CardContent, Button } from '@/components/ui'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Colecciones de Moda | OSIIRIS',
  description: 'Descubre las colecciones exclusivas de OSIIRIS. Piezas únicas de moda venezolana cuidadosamente seleccionadas para cada ocasión.',
  keywords: ['colecciones moda Venezuela', 'ropa exclusiva Venezuela', 'colecciones OSIIRIS', 'moda venezolana'],
  alternates: {
    canonical: 'https://osiiris.com/colecciones',
  },
  openGraph: {
    title: 'Colecciones de Moda | OSIIRIS',
    description: 'Descubre las colecciones exclusivas de OSIIRIS. Piezas únicas de moda venezolana.',
    url: 'https://osiiris.com/colecciones',
    type: 'website',
  },
}

type CategoryRow = {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  product_count: string
}

export default async function ColeccionesPage() {
  const rawCategories = await query<CategoryRow>(
    `SELECT c.id, c.name, c.slug, c.description, c."imageUrl",
            (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = c.id AND p."isVisible" = true) as product_count
     FROM "Category" c
     WHERE c."isActive" = true
     ORDER BY c."sortOrder" ASC`
  )

  const categories = rawCategories
    .map((cat) => ({
      ...cat,
      _count: { products: parseInt(cat.product_count, 10) },
    }))
    .filter((cat) => cat._count.products > 0)

  // Images for categories
  const categoryImages: Record<string, string> = {
    vestidos: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800',
    blusas: 'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?w=800',
    pantalones: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800',
    faldas: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800',
    sets: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800',
    accesorios: 'https://images.unsplash.com/photo-1611923134239-b9be5816e23c?w=800',
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Nuestras Colecciones</h1>
        <p className="text-lg text-[--color-muted] max-w-2xl mx-auto">
          Descubre piezas únicas cuidadosamente seleccionadas para cada ocasión
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {categories.map((category) => (
          <Link key={category.id} href={`/catalogo?categoria=${category.slug}`}>
            <Card variant="glass" className="group overflow-hidden hover:shadow-xl transition-all duration-300">
              <div 
                className="relative h-64 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                style={{
                  backgroundImage: `url(${category.imageUrl || categoryImages[category.slug] || 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800'})`,
                }}
              >
                <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <h2 className="text-2xl font-bold text-white mb-1">{category.name}</h2>
                  <p className="text-white/70 text-sm">{category._count.products} productos</p>
                </div>
              </div>
              <CardContent className="p-4">
                <p className="text-[--color-muted] text-sm line-clamp-2">
                  {category.description || `Explora nuestra colección de ${category.name.toLowerCase()}`}
                </p>
                <div className="mt-4 flex items-center text-[--color-accent] font-medium text-sm group-hover:gap-2 transition-all">
                  <span>Ver colección</span>
                  <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {categories.length === 0 && (
        <Card variant="glass">
          <CardContent className="py-16 text-center">
            <h3 className="text-xl font-semibold mb-2">Próximamente</h3>
            <p className="text-[--color-muted] mb-6">
              Estamos preparando nuevas colecciones para ti
            </p>
            <Link href="/catalogo">
              <Button>Ver Catálogo</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
