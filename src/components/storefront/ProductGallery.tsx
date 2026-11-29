'use client'

import { useState, useRef, useEffect } from 'react'
import Image from 'next/image'

interface ProductGalleryProps {
  images: string[]
  productName: string
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [isPaused, setIsPaused] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const trackRef = useRef<HTMLUListElement>(null)

  // Duplicar imágenes para el efecto infinito suave (3x es estándar para marquee circular)
  const displayImages = [...images, ...images, ...images]
  
  // Duración dinámica basada en la cantidad de imágenes
  const animationDuration = `${images.length * 10}s`

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handlePrev = () => {
    if (trackRef.current) {
      trackRef.current.scrollBy({ left: -300, behavior: 'smooth' })
    }
  }

  const handleNext = () => {
    if (trackRef.current) {
      trackRef.current.scrollBy({ left: 300, behavior: 'smooth' })
    }
  }

  if (!images?.length) return null

  return (
    <div 
      className="autoplay-marquee autoplay-marquee--draggable group"
      aria-label="Carrusel de imágenes y videos del producto"
      role="region"
      aria-roledescription="carousel"
    >
      {/* Botones de Navegación (Solo visibles en Desktop al hacer hover o si se desea siempre) */}
      <div role="group" className="autoplay-marquee__nav-buttons opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          type="button" 
          onClick={handlePrev}
          className="autoplay-marquee__nav-button bds-blur-light-regular rounded-full"
          aria-label="Anterior"
        >
          <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
            <path d="m6.737 10.956 4.191-4.48L9.548 5 3 12l6.548 7 1.38-1.476-4.19-4.48H20v-2.088H6.737Z" fill="currentColor" />
          </svg>
        </button>
        <button 
          type="button" 
          onClick={handleNext}
          className="autoplay-marquee__nav-button bds-blur-light-regular rounded-full"
          aria-label="Siguiente"
        >
          <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
            <path d="m17.263 10.956-4.191-4.48L14.452 5 21 12l-6.548 7-1.38-1.476 4.19-4.48H4v-2.088h13.263Z" fill="currentColor" />
          </svg>
        </button>
      </div>

      {/* Track del Marquee */}
      <ul 
        ref={trackRef}
        aria-hidden="true" 
        className={`autoplay-marquee__track ${isMobile ? 'overflow-x-auto snap-x snap-mandatory hide-scrollbar' : ''}`}
        style={{ 
          animationDuration: isMobile ? '0s' : animationDuration,
          animationPlayState: isPaused || isMobile ? 'paused' : 'running'
        }}
      >
        {displayImages.map((image, i) => (
          <li 
            key={`${i}-${image}`} 
            className="autoplay-marquee__item snap-center"
          >
            <div className="relative w-[85vw] md:w-[60vw] lg:w-[45vw] aspect-[4/5] bg-[#F2F2F2]">
              <Image
                src={image || '/placeholder-product.jpg'}
                alt={`${productName} - Vista ${i + 1}`}
                fill
                priority={i < 3}
                sizes="(max-width: 768px) 85vw, (max-width: 1024px) 60vw, 45vw"
                className="object-cover"
              />
            </div>
          </li>
        ))}
      </ul>

      {/* Botón Play/Pause (Estilo Bershka) */}
      {!isMobile && (
        <button 
          type="button" 
          onClick={() => setIsPaused(!isPaused)}
          className="autoplay-marquee__play-pause-button bds-blur-light-regular rounded-full shadow-lg"
          aria-label={isPaused ? "Reproducir carrusel" : "Pausar carrusel"}
        >
          {isPaused ? (
            <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
              <path d="M6.974 21.038V2.961L19.026 12 6.974 21.038Z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" fill="currentColor" />
            </svg>
          )}
        </button>
      )}
    </div>
  )
}
