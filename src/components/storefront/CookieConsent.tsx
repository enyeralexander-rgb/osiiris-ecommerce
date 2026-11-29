'use client'

import { useState, useEffect } from 'react'

const COOKIE_KEY = 'osiiris-cookies-accepted'

export function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // Solo mostrar si el usuario no ha aceptado antes
    const accepted = localStorage.getItem(COOKIE_KEY)
    if (!accepted) {
      // Pequeño delay para que no aparezca antes de que cargue la página
      const timer = setTimeout(() => setIsVisible(true), 1200)
      return () => clearTimeout(timer)
    }
  }, [])

  const handleAccept = () => {
    localStorage.setItem(COOKIE_KEY, '1')
    setIsVisible(false)
  }

  if (!isVisible) return null

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 bg-black text-white"
      role="dialog"
      aria-label="Aviso de cookies"
      aria-live="polite"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="text-sm text-white/80 max-w-2xl">
          Utilizamos cookies para mejorar tu experiencia de navegación, analizar el tráfico y personalizar el contenido.
          Al continuar navegando, aceptas nuestra{' '}
          <a
            href="/privacidad"
            className="underline text-white hover:text-white/70 transition-colors"
          >
            Política de Privacidad
          </a>
          .
        </p>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleAccept}
            id="cookie-accept-btn"
            className="bg-white text-black text-xs uppercase tracking-widest px-4 py-2 hover:bg-white/90 transition-colors font-medium"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  )
}
