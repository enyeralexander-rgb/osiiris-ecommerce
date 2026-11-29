'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { Menu, X } from 'lucide-react'
import { useAdminSidebar } from '@/contexts/AdminSidebarContext'
import { NotificationBell } from './NotificationBell'

interface AdminHeaderProps {
  user: {
    name?: string | null
    email?: string | null
  }
}

const breadcrumbMap: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/products': 'Productos',
  '/admin/products/new': 'Nuevo Producto',
  '/admin/categories': 'Categorías',
  '/admin/orders': 'Pedidos',
  '/admin/users': 'Usuarios',
  '/admin/campaigns': 'Campañas',
  '/admin/settings': 'Configuración',

  '/admin/reportes': 'Reportes',
  '/admin/cupones': 'Cupones',
  '/admin/reviews': 'Reseñas',
  '/admin/complaints': 'Reclamos',
  '/admin/shipping-states': 'Estados de Envío',
  '/admin/size-guides': 'Guías de Tallas',
  '/admin/media': 'Biblioteca de Medios',
  '/admin/legal': 'Legal',
  '/admin/pos': 'Punto de Venta',
  '/admin/notifications': 'Notificaciones',
}

export function AdminHeader({ user }: AdminHeaderProps) {
  const pathname = usePathname()
  const { isOpen, toggle } = useAdminSidebar()

  // Generate breadcrumbs
  const getBreadcrumbs = () => {
    const parts = pathname.split('/').filter(Boolean)
    const breadcrumbs: { name: string; href: string }[] = []
    let currentPath = ''

    for (const part of parts) {
      currentPath += `/${part}`
      const name = breadcrumbMap[currentPath] || part
      breadcrumbs.push({ name, href: currentPath })
    }

    return breadcrumbs
  }

  const breadcrumbs = getBreadcrumbs()
  const pageTitle = breadcrumbMap[pathname] || breadcrumbs[breadcrumbs.length - 1]?.name || 'Admin'

  return (
    <header className="sticky top-0 z-30 bg-white mx-4 lg:mx-6 mt-4 px-6 py-4 rounded-none border-b border-black/10 shadow-none">
      <div className="flex items-center justify-between">
        {/* Hamburger button — visible solo en mobile */}
        <button
          onClick={toggle}
          className="lg:hidden p-2 rounded-none border border-black/20 bg-white text-black hover:bg-black/5 transition-colors mr-3"
          aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Left: Breadcrumbs & Title */}
        <div className="flex-1">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-2 text-sm text-[--color-muted] mb-1">
            {breadcrumbs.map((crumb, index) => (
              <span key={crumb.href} className="flex items-center gap-2">
                {index > 0 && (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
                {index === breadcrumbs.length - 1 ? (
                  <span className="text-[--color-foreground]">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.href} className="hover:text-[--color-accent] transition-colors">
                    {crumb.name}
                  </Link>
                )}
              </span>
            ))}
          </nav>
          
          {/* Page Title */}
          <h1 className="text-xl font-bold">{pageTitle}</h1>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-4">
          {/* Notification Bell */}
          <NotificationBell />

          {/* Store Link */}
          <Link
            href="/"
            className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-none text-[10px] uppercase tracking-widest font-bold hover:bg-subtle transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            <span className="hidden sm:inline">Ver tienda</span>
          </Link>


          {/* User Menu */}
          <div className="relative group">
            <button className="flex items-center gap-2 px-3 py-2 rounded-none hover:bg-subtle transition-colors">
              <div className="w-8 h-8 rounded-none bg-black flex items-center justify-center">
                <span className="text-white font-semibold text-sm">
                  {user.name?.[0]?.toUpperCase() || 'A'}
                </span>
              </div>
              <svg className="w-4 h-4 text-[--color-muted]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Dropdown */}
            <div className="absolute right-0 top-full mt-2 w-56 py-2 bg-white border border-black rounded-none opacity-0 invisible
                            group-hover:opacity-100 group-hover:visible transition-none shadow-none">
              <div className="px-4 py-3 border-b border-[--color-border]">
                <p className="text-xs font-bold uppercase tracking-widest truncate">{user.name}</p>
                <p className="text-[10px] text-[--color-muted] truncate mt-0.5">
                  {user.email}
                </p>
              </div>
              <Link
                href="/admin/settings"
                className="flex items-center gap-2 px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-subtle transition-colors"
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Configuración
              </Link>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold text-[--color-error] hover:bg-[--color-error]/10 transition-colors"
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Cerrar Sesión
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
