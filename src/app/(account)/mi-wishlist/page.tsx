import { auth } from '@/lib/auth'
import { getMyWishlist } from '@/actions/wishlist.actions'
import Link from 'next/link'
import Image from 'next/image'
import { Card, CardContent, Button } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { getExchangeRate } from '@/lib/currency.server'

export const metadata = {
  title: 'Mi Wishlist | OSIIRIS',
  description: 'Tu lista de deseos',
}

export default async function WishlistPage() {
  const session = await auth()
  
  if (!session?.user?.id) {
    return null
  }

  const [wishlistResult, exchangeRate] = await Promise.all([
    getMyWishlist(),
    getExchangeRate(),
  ])

  const wishlistData = wishlistResult.data
  const wishlist = wishlistData as typeof wishlistData & {
    items: Array<{
      id: string
      createdAt: Date
      product: {
        id: string
        name: string
        slug: string
        mainImage: string
        basePriceUSD: { toString: () => string } | number
        isVisible: boolean
        categorySlug: string
      }
    }>
  }

  const items = wishlist?.items || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mi Wishlist</h1>
          <p className="text-[--color-muted]">
            {items.length} productos guardados
          </p>
        </div>
        
        {wishlist?.isPublic && wishlist.publicToken && (
          <div className="text-right">
            <p className="text-sm text-[--color-muted]">Enlace público:</p>
            <code className="text-xs bg-black/5 px-2 py-1 rounded">
              /wishlist/{wishlist.publicToken}
            </code>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <Card variant="glass">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-black/5 flex items-center justify-center">
              <svg className="w-8 h-8 text-[--color-muted]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-2">Tu wishlist está vacía</h3>
            <p className="text-[--color-muted] mb-6">
              Explora nuestro catálogo y guarda tus productos favoritos
            </p>
            <Link href="/catalogo">
              <Button>Explorar Catálogo</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const product = item.product
            if (!product || !product.isVisible) return null
            
            const priceUSD = Number(product.basePriceUSD)
            const priceVES = priceUSD * exchangeRate

            return (
              <Card key={item.id} variant="glass" className="overflow-hidden">
                <Link href={`/producto/${(product.categorySlug || 'general').replace(/^\/|\/$/g, '')}/${product.slug}`}>
                  <div className="relative aspect-square">
                    <Image
                      src={product.mainImage || '/placeholder-product.jpg'}
                      alt={product.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-medium truncate">{product.name}</h3>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-bold">{formatCurrency(priceUSD, 'USD')}</span>
                      <span className="text-sm text-[--color-muted]">
                        ≈ {formatCurrency(priceVES, 'VES')}
                      </span>
                    </div>
                  </CardContent>
                </Link>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
