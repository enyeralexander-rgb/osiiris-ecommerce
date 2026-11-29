import Image from 'next/image'
import Link from 'next/link'

interface HomeClickableMediaProps {
  mediaUrl: string
  alt?: string
  linkUrl?: string
  isExternal?: boolean
  ctaText?: string
}

export function HomeClickableMedia({ mediaUrl, alt, linkUrl, isExternal, ctaText }: HomeClickableMediaProps) {
  if (!mediaUrl) return null

  const inner = (
    <div className="group relative w-full overflow-hidden">
      <div className="relative w-full" style={{ aspectRatio: '21/9', minHeight: 260 }}>
        <Image
          src={mediaUrl}
          alt={alt || 'Banner promocional'}
          fill
          sizes="100vw"
          quality={90}
          className="object-cover transition-all duration-700 ease-out group-hover:brightness-75 group-hover:scale-[1.015]"
          style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
        />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="border border-white text-white text-[11px] uppercase tracking-[0.35em] px-10 py-4 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-400 ease-out">
            {ctaText || 'VER COLECCIÓN'}
          </span>
        </div>
      </div>
    </div>
  )

  if (!linkUrl) return <section>{inner}</section>

  if (isExternal) {
    return (
      <section>
        <a href={linkUrl} target="_blank" rel="noopener noreferrer" className="block">
          {inner}
        </a>
      </section>
    )
  }

  return (
    <section>
      <Link href={linkUrl} className="block">
        {inner}
      </Link>
    </section>
  )
}
