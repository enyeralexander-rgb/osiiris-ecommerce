'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ComponentType } from 'react'
import { useAdminSidebar } from '@/contexts/AdminSidebarContext'
import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  Package,
  Truck,
  Ruler,
  Image as ImageIcon,
  Ticket,
  Star,
  Users,
  MessageSquareWarning,
  Megaphone,
  BarChart3,
  FileText,
  Settings,
  Monitor,
  Bell,
  Layout,
} from 'lucide-react'

interface AdminSidebarProps {
  user: {
    name?: string | null
    email?: string | null
    role?: string
  }
}

interface MenuItem {
  name: string
  href: string
  icon: ComponentType<{ className?: string }>
  adminOnly?: boolean
  cashierOk?: boolean
}

const menuSections = [
  {
    title: 'Principal',
    items: [
      { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
      { name: 'Punto de Venta', href: '/admin/pos', icon: Monitor },
    ],
  },
  {
    title: 'Tienda',
    items: [
      { name: 'Página Principal', href: '/admin/homepage', icon: Layout },
      { name: 'Productos', href: '/admin/products', icon: ShoppingBag },
      { name: 'Categorías', href: '/admin/categories', icon: Layers },
      { name: 'Pedidos', href: '/admin/orders', icon: Package },
      { name: 'Estados de Envío', href: '/admin/shipping-states', icon: Truck, adminOnly: true },
      { name: 'Guías de Tallas', href: '/admin/size-guides', icon: Ruler },
      { name: 'Biblioteca de Medios', href: '/admin/media', icon: ImageIcon },
      { name: 'Cupones', href: '/admin/cupones', icon: Ticket },
      { name: 'Reviews', href: '/admin/reviews', icon: Star },
    ],
  },
  {
    title: 'Clientes',
    items: [
      { name: 'Usuarios', href: '/admin/users', icon: Users, adminOnly: true },
      { name: 'Reclamos', href: '/admin/complaints', icon: MessageSquareWarning },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { name: 'Campañas', href: '/admin/campaigns', icon: Megaphone, adminOnly: true },
      { name: 'Reportes', href: '/admin/reportes', icon: BarChart3, adminOnly: true },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { name: 'Notificaciones', href: '/admin/notifications', icon: Bell },
      { name: 'Términos y Condiciones', href: '/admin/legal', icon: FileText, adminOnly: true },
      { name: 'Ajustes del Sistema', href: '/admin/settings', icon: Settings, adminOnly: true },
    ],
  },
]

export function AdminSidebar({ user }: AdminSidebarProps) {
  const pathname = usePathname()
  const { isOpen, setIsOpen } = useAdminSidebar()

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-72
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
        `}
      >
        <div className="h-full bg-white rounded-none border-r border-black/10 flex flex-col">
          {/* Logo */}
          <div className="p-6 border-b border-[--color-border]">
            <Link href="/admin" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-black flex items-center justify-center shadow-none">
                <span className="text-white font-bold text-lg">OS</span>
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight text-[--color-foreground]">OSIIRIS</h1>
                <p className="text-xs text-[--color-muted]">
                  Admin Panel
                </p>
              </div>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 hover:scrollbar-thumb-gray-400">
            {menuSections.map((section, sectionIndex) => {
              const visibleItems = section.items.filter((item: MenuItem) => {
                if (item.adminOnly) return user.role === 'ADMIN'
                if (item.cashierOk) return user.role === 'ADMIN' || user.role === 'CASHIER'
                // STAFF y ADMIN ven todo lo demás; CASHIER solo ve los cashierOk
                return user.role === 'ADMIN' || user.role === 'STAFF'
              });
              if (visibleItems.length === 0) return null;

              return (
                <div key={section.title} className={sectionIndex > 0 ? 'mt-6' : ''}>
                  <p className="px-4 mb-2 text-xs font-semibold uppercase tracking-wider text-[--color-muted]">
                    {section.title}
                  </p>
                  <div className="space-y-1">
                    {visibleItems.map((item: MenuItem) => {
                      const Icon = item.icon
                      const isItemActive = isActive(item.href)
                      
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setIsOpen(false)}
                          className={`
                            flex items-center gap-3 px-4 py-2.5 rounded-none transition-all duration-200 group
                            ${isItemActive
                              ? 'bg-black text-white'
                              : 'bg-transparent text-black hover:bg-black/5'
                            }
                          `}
                        >
                        <Icon className={`w-5 h-5 ${!isItemActive && 'text-[--color-muted] group-hover:text-[--color-foreground] transition-colors'}`} />
                        <span className="font-medium text-sm">{item.name}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            )
          })}
          </nav>

          {/* User info */}
          <div className="p-4 border-t border-[--color-border]">
            <div className="flex items-center gap-3 px-4 py-3 rounded-none hover:bg-black/5 transition-colors">
              <div className="w-10 h-10 bg-black flex items-center justify-center">
                <span className="text-white font-semibold">
                  {user.name?.[0]?.toUpperCase() || 'A'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate text-[--color-foreground]">{user.name || 'Admin'}</p>
                <p className="text-xs text-[--color-muted] truncate uppercase tracking-wider">
                  {user.role}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
