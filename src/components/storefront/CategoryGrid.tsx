import Link from 'next/link'
import Image from 'next/image'

interface Category {
  id: string
  name: string
  slug: string
  description?: string | null
  imageUrl?: string | null
}

const categoryFallbacks: Record<string, string> = {
  vestidos: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&h=1000&fit=crop',
  blusas: 'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?w=800&h=1000&fit=crop',
  pantalones: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&h=1000&fit=crop',
  faldas: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&h=1000&fit=crop',
  accesorios: 'https://images.unsplash.com/photo-1611923134239-b9be5816e23c?w=800&h=1000&fit=crop',
  zapatos: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&h=1000&fit=crop',
}

const FALLBACK = 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=1000&fit=crop'

export function CategoryGrid({ categories }: { categories: Category[] }) {
  if (!categories.length) return null

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {categories.map((cat) => {
        const imgSrc = cat.imageUrl || categoryFallbacks[cat.slug] || FALLBACK
        return (
          <Link
            key={cat.id}
            href={`/catalogo?categoria=${cat.slug}`}
            className="group block relative overflow-hidden bg-zinc-100"
          >
            <div className="relative aspect-[3/4]">
              <Image
                src={imgSrc}
                alt={cat.name}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                className="object-cover transition-all duration-600 ease-out group-hover:brightness-75 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-end pb-6 px-3 z-10">
                <h3 className="text-white text-sm font-bold uppercase tracking-widest text-center leading-tight drop-shadow">
                  {cat.name}
                </h3>
                <span className="text-white text-[10px] uppercase tracking-[0.2em] mt-2 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 ease-out">
                  VER COLECCIÓN
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
