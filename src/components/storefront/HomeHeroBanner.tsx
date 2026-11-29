import Image from 'next/image'
import Link from 'next/link'

interface HomeHeroBannerProps {
  imageUrl: string
  alt?: string
  ctaText?: string
  ctaUrl?: string
}

export function HomeHeroBanner({ imageUrl, alt, ctaText, ctaUrl }: HomeHeroBannerProps) {
  if (!imageUrl) return null

  const inner = (
    <div className="group/hero relative w-full overflow-hidden h-[80vh] md:h-screen">
      <Image
        src={imageUrl}
        alt={alt || 'Hero banner'}
        fill
        priority
        quality={90}
        sizes="100vw"
        className="object-cover transition-all duration-700 ease-out group-hover/hero:brightness-75 group-hover/hero:scale-[1.02]"
      />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="border border-white text-white text-[11px] uppercase tracking-[0.35em] px-10 py-4 translate-y-3 opacity-0 group-hover/hero:translate-y-0 group-hover/hero:opacity-100 transition-all duration-400 ease-out">
          {ctaText || 'VER COLECCIÓN'}
        </span>
      </div>
    </div>
  )

  if (!ctaUrl) return <section>{inner}</section>

  return (
    <section>
      <Link href={ctaUrl} className="block">
        {inner}
      </Link>
    </section>
  )
}
