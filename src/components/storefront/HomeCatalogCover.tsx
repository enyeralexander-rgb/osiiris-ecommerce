import Image from 'next/image'

interface HomeCatalogCoverProps {
  imageUrl: string
  alt?: string
}

/**
 * Full-bleed catalog cover — side-to-side, responsive.
 * Uses GPU-accelerated transforms for silky scroll.
 */
export function HomeCatalogCover({ imageUrl, alt }: HomeCatalogCoverProps) {
  if (!imageUrl) return null

  return (
    <section
      className="relative w-full overflow-hidden"
      style={{ willChange: 'transform', transform: 'translateZ(0)' }}
    >
      <div className="relative w-full" style={{ aspectRatio: '21/9', minHeight: 280 }}>
        <Image
          src={imageUrl}
          alt={alt || 'Portada del catálogo'}
          fill
          sizes="100vw"
          quality={90}
          priority={false}
          className="object-cover"
          style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
        />
      </div>
    </section>
  )
}
