import Link from 'next/link'
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen bg-[--color-background]">
      {/* Floating Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 px-4 pt-4">
        <nav className="mx-auto max-w-7xl rounded-none glass-panel shadow-lg">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              {/* Logo */}
              <Link href="/" className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight">OSIIRIS</span>
              </Link>

              {/* Right Section */}
              <div className="flex items-center gap-4">
                {/* Navigation Links */}
                <div className="hidden sm:flex items-center gap-6">
                  <Link 
                    href="/" 
                    className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    Inicio
                  </Link>
                  <Link 
                    href="/catalogo" 
                    className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    Catálogo
                  </Link>
                </div>

                {/* Divider */}
                <div className="hidden sm:block w-px h-6 bg-gray-200" />

              </div>
            </div>
          </div>
        </nav>
      </header>
      
      {/* Background decoration */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-[--color-accent]/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 rounded-full bg-[--color-accent]/5 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-linear-to-br from-[--color-accent]/5 to-purple-500/5 blur-3xl" />
      </div>
      
      {/* Main Content with padding for navbar */}
      <main className="pt-24">
        {children}
      </main>
    </div>
  )
}
