'use client'

import { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'

interface CarouselImage {
  id: string
  url: string
  alt: string
  order: number
  linkUrl?: string
  linkText?: string
}

type Breakpoint = 'mobile' | 'tablet' | 'desktop' | 'wide'

function getBreakpoint(width: number): Breakpoint {
  if (width < 768) return 'mobile'
  if (width < 1280) return 'tablet'
  if (width < 2560) return 'desktop'
  return 'wide'
}

function getSlidesPerView(bp: Breakpoint, count: number): number {
  if (bp === 'mobile') return 1
  if (bp === 'tablet') return Math.min(2, count)
  if (bp === 'desktop') return Math.min(3, count)
  return Math.min(4, count)
}

export function HomeCarouselFullBleed({ images }: { images: CarouselImage[] }) {
  const [isPaused, setIsPaused] = useState(false)
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('desktop')
  const [currentIndex, setCurrentIndex] = useState(0)
  const trackRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const check = () => setBreakpoint(getBreakpoint(window.innerWidth))
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const handleScroll = () => {
    if (!trackRef.current) return
    const idx = Math.round(trackRef.current.scrollLeft / trackRef.current.clientWidth)
    setCurrentIndex(idx % images.length)
  }

  if (!images.length) return null

  const isMobile = breakpoint === 'mobile'
  const slidesPerView = getSlidesPerView(breakpoint, images.length)
  const useMarquee = !isMobile && images.length > 1

  const displayImages = useMarquee ? [...images, ...images, ...images] : images
  const slideWidthVw = 100 / slidesPerView
  const animDuration = `${Math.max(images.length * (7 / slidesPerView), 6)}s`

  return (
    <section className="relative w-full overflow-hidden h-[80vh] md:h-screen group/hero">
      <ul
        ref={trackRef}
        onScroll={handleScroll}
        className={[
          'flex h-full list-none p-0 m-0',
          useMarquee ? 'hero-carousel__track' : '',
          isMobile && images.length > 1 ? 'overflow-x-auto snap-x snap-mandatory hide-scrollbar' : '',
        ].join(' ')}
        style={
          useMarquee
            ? {
                width: `${displayImages.length * slideWidthVw}vw`,
                animationDuration: animDuration,
                animationPlayState: isPaused ? 'paused' : 'running',
              }
            : {
                width: isMobile && images.length > 1 ? `${images.length * 100}vw` : '100%',
              }
        }
      >
        {displayImages.map((image, i) => {
          const slide = (
            <div className="relative w-full h-full overflow-hidden">
              <Image
                src={image.url || '/placeholder-product.jpg'}
                alt={image.alt || `Banner ${(i % images.length) + 1}`}
                fill
                priority={i < slidesPerView}
                quality={90}
                className="object-cover"
              />
            </div>
          )

          return (
            <li
              key={`${image.id}-${i}`}
              className="relative shrink-0 snap-center"
              style={{ width: `${slideWidthVw}vw`, height: '100%' }}
            >
              {image.linkUrl ? (
                <Link href={image.linkUrl} className="block w-full h-full">
                  {slide}
                </Link>
              ) : (
                slide
              )}
            </li>
          )
        })}
      </ul>

      {/* CTA global centrado sobre todo el contenedor */}
      <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
        <Link
          href={images[0]?.linkUrl || '/catalogo'}
          className="pointer-events-auto border border-white text-white text-[11px] uppercase tracking-[0.35em] px-10 py-4 opacity-0 translate-y-3 group-hover/hero:translate-y-0 group-hover/hero:opacity-100 transition-all duration-400 ease-out hover:bg-white hover:text-black"
        >
          {images[0]?.linkText || 'VER COLECCIÓN'}
        </Link>
      </div>

      {/* Play / Pause — solo desktop con marquee */}
      {useMarquee && (
        <button
          onClick={() => setIsPaused((p) => !p)}
          className="absolute bottom-6 right-6 z-10 w-11 h-11 bg-white/80 hover:bg-white border border-black/10 flex items-center justify-center transition-all opacity-0 group-hover/hero:opacity-100"
          aria-label={isPaused ? 'Reproducir carrusel' : 'Pausar carrusel'}
        >
          {isPaused ? (
            <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
              <path d="M6.974 21.038V2.961L19.026 12 6.974 21.038Z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" fill="currentColor" />
            </svg>
          )}
        </button>
      )}

      {/* Indicadores de posición — solo mobile con múltiples imágenes */}
      {isMobile && images.length > 1 && (
        <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-2 px-4 z-10 pointer-events-none">
          {images.map((_, i) => (
            <div
              key={i}
              className={`flex-1 max-w-16 h-px transition-colors duration-300 ${
                i === currentIndex ? 'bg-white' : 'bg-white/30'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  )
}
