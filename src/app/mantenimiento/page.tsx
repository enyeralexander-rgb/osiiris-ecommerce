import { Metadata } from 'next'
import Link from 'next/link'
import { queryOne } from '@/lib/db'

export const metadata: Metadata = {
  title: 'En Mantenimiento | OSIIRIS',
  description: 'Estamos realizando mejoras. Volvemos pronto.',
}

export const dynamic = 'force-dynamic'

export default async function MaintenancePage() {
  const settings = await queryOne<{ maintenanceMessage: string | null }>(
    'SELECT "maintenanceMessage" FROM "SystemSettings" WHERE id = $1',
    ['settings']
  )

  const message = settings?.maintenanceMessage || 'Estamos realizando mejoras para brindarte una mejor experiencia.'

  // Fallback de contingencia: número de WhatsApp de emergencia vía ENV
  // (La página de mantenimiento no puede acceder a la DB de forma confiable
  // cuando el sitio está en modo mantenimiento, por eso usamos una variable de entorno)
  const emergencyWhatsApp = process.env.NEXT_PUBLIC_EMERGENCY_WHATSAPP ?? null

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-[--color-background] to-[--color-background]">
      <div className="text-center px-6">
        {/* Icono animado */}
        <div className="mb-8">
          <div className="relative w-32 h-32 mx-auto">
            {/* Círculos animados */}
            <div className="absolute inset-0 border-4 border-[--color-accent]/20 rounded-full animate-ping" />
            <div className="absolute inset-4 border-4 border-[--color-accent]/40 rounded-full animate-pulse" />
            <div className="absolute inset-8 bg-[--color-accent]/10 backdrop-blur-sm rounded-full flex items-center justify-center">
              <svg 
                className="w-12 h-12 text-[--color-accent]" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={1.5} 
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={1.5} 
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Logo */}
        <h1 className="text-4xl font-bold mb-4 bg-linear-to-r from-[--color-accent] to-purple-500 bg-clip-text text-transparent">
          OSIIRIS
        </h1>

        {/* Mensaje principal */}
        <h2 className="text-2xl font-semibold mb-4">
          Sitio en Mantenimiento
        </h2>

        {/* Mensaje personalizado */}
        <p className="text-[--color-muted] max-w-md mx-auto mb-8 leading-relaxed">
          {message}
        </p>

        {/* Información adicional */}
        <div className="glass-panel p-6 max-w-sm mx-auto mb-8">
          <p className="text-sm text-[--color-muted]">
            Mientras tanto, puedes contactarnos por:
          </p>
          <div className="flex justify-center gap-4 mt-4">
            <a 
              href="https://instagram.com/osiiris" 
              target="_blank" 
              rel="noopener noreferrer"
              className="p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            </a>

            {/* WhatsApp de contingencia — NEXT_PUBLIC_EMERGENCY_WHATSAPP en .env.local */}
            {emergencyWhatsApp && (
              <a
                href={`https://wa.me/${emergencyWhatsApp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </a>
            )}
          </div>
        </div>

        {/* Link de acceso/admin */}
        <Link 
          href="/admin" 
          className="text-sm text-[--color-muted] hover:text-[--color-accent] transition-colors"
        >
          Acceso →
        </Link>
      </div>
    </div>
  )
}
