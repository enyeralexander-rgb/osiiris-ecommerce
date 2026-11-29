import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { Navbar } from '@/components/storefront/Navbar'
import { Footer } from '@/components/storefront/Footer'
import { CartDrawer } from '@/components/storefront/CartDrawer'
import { Toaster } from 'sonner'

const accountLinks = [
  { name: 'Mi Perfil', href: '/perfil', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  { name: 'Mis Pedidos', href: '/pedidos', icon: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z' },
  { name: 'Mi Wishlist', href: '/mi-wishlist', icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z' },
  { name: 'Direcciones', href: '/direcciones', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z' },
]

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  
  if (!session?.user) {
    redirect('/login?callbackUrl=/perfil')
  }

  // Redirect ADMIN/STAFF to admin panel - they cannot access user account area
  if (session.user.role === 'ADMIN' || session.user.role === 'STAFF') {
    redirect('/admin')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[--color-background]">
      <Navbar />
      <main className="flex-1 pt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar */}
            <aside className="lg:w-64 flex-shrink-0">
              <nav className="glass-panel rounded-none p-4 sticky top-28">
                <div className="p-4 border-b border-black/10 mb-4">
                  <p className="font-bold truncate">{session.user.name}</p>
                  <p className="text-sm text-[--color-muted] truncate">{session.user.email}</p>
                </div>
                <div className="space-y-1">
                  {accountLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-3 px-4 py-3 rounded-none hover:bg-black/5 transition-colors"
                    >
                      <svg className="w-5 h-5 text-[--color-muted]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={link.icon} />
                      </svg>
                      <span>{link.name}</span>
                    </Link>
                  ))}
                </div>
              </nav>
            </aside>

            {/* Content */}
            <div className="flex-1 min-w-0">
              {children}
            </div>
          </div>
        </div>
      </main>
      <Footer />
      <CartDrawer />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  )
}
