'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { UserNotifications } from './UserNotifications'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { useCartStore } from '@/stores/cart.store'

const navLinks = [
  { name: 'Inicio', href: '/' },
  { name: 'Catálogo', href: '/catalogo' },
  { name: 'Colecciones', href: '/colecciones' },
]

export function Navbar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  const userMenuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  const cartItems = useCartStore((state) => state.items)
  const toggleCart = useCartStore((state) => state.toggleCart)
  const itemCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)

  const isCheckout = pathname === '/checkout' || (pathname?.startsWith('/checkout/') ?? false)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false)
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [isMobileMenuOpen])

  // Minimal checkout nav
  if (isCheckout) {
    return (
      <header className="relative w-full bg-white border-b border-black/10 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-center">
          <Link href="/">
            <Image
              src="/images/logo-osiiris-negro.png"
              alt="OSIIRIS"
              width={80}
              height={26}
              priority
              unoptimized
              className="w-auto h-5 object-contain"
            />
          </Link>
        </div>
      </header>
    )
  }

  return (
    <>
      {/* ── Main Nav ── */}
      <header className="fixed top-0 left-0 right-0 z-40">
        <nav
          className={`
            w-full transition-none
            ${isScrolled
              ? 'bg-white border-b border-black/10'
              : 'bg-white/95 border-b border-black/5'
            }
          `}
        >
          <div className="max-w-screen-2xl mx-auto px-4 md:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">

              {/* Logo */}
              <Link href="/" className="flex items-center shrink-0">
                <Image
                  src="/images/logo-osiiris-negro.png"
                  alt="OSIIRIS Logo"
                  width={70}
                  height={22}
                  priority
                  unoptimized
                  className="w-auto h-4 lg:h-5 object-contain"
                />
              </Link>

              {/* Desktop nav links */}
              <div className="hidden md:flex items-center gap-8">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`
                      text-[10px] md:text-xs uppercase font-bold tracking-widest transition-none
                      ${pathname === link.href
                        ? 'text-black border-b border-black pb-0.5'
                        : 'text-black/50 hover:text-black'
                      }
                    `}
                  >
                    {link.name}
                  </Link>
                ))}
              </div>

              {/* Right actions */}
              <div className="flex items-center gap-1">

                {/* Search */}
                <div className="relative" ref={searchRef}>
                  <button
                    onClick={() => setIsSearchOpen(!isSearchOpen)}
                    className="p-2 hover:bg-gray-100 transition-none"
                    aria-label="Buscar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </button>
                </div>

                {/* Notification Bell — solo para usuarios autenticados */}
                {session?.user && (
                  <UserNotifications authenticated={!!session?.user} />
                )}

                {/* User Menu */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="p-2 hover:bg-gray-100 transition-none"
                    aria-label="Usuario"
                  >
                    {session?.user?.image ? (
                      <Image
                        src={session.user.image}
                        alt="Avatar"
                        width={20}
                        height={20}
                        className="rounded-none w-5 h-5 object-cover"
                        unoptimized
                      />
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    )}
                  </button>

                  {/* User Dropdown — CSS only */}
                  {isUserMenuOpen && (
                    <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-black/10 z-50 shadow-none">
                      {session ? (
                        <>
                          <div className="px-4 py-3 border-b border-black/10">
                            <p className="text-[10px] font-bold uppercase tracking-widest truncate">{session.user?.name}</p>
                            <p className="text-[9px] text-black/40 truncate mt-0.5">{session.user?.email}</p>
                            {(session.user?.role === 'ADMIN' || session.user?.role === 'STAFF') && (
                              <span className="inline-block mt-1 px-2 py-0.5 text-[9px] bg-black text-white uppercase tracking-widest">
                                {session.user?.role}
                              </span>
                            )}
                          </div>
                          {session.user?.role === 'USER' && (
                            <>
                              <Link href="/perfil" onClick={() => setIsUserMenuOpen(false)}
                                className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                                Mi Perfil
                              </Link>
                              <Link href="/pedidos" onClick={() => setIsUserMenuOpen(false)}
                                className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                                Mis Pedidos
                              </Link>
                              <Link href="/mi-wishlist" onClick={() => setIsUserMenuOpen(false)}
                                className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                                Mi Wishlist
                              </Link>
                            </>
                          )}
                          {(session.user?.role === 'ADMIN' || session.user?.role === 'STAFF') && (
                            <Link href="/admin" onClick={() => setIsUserMenuOpen(false)}
                              className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                              Admin Panel
                            </Link>
                          )}
                          <div className="border-t border-black/10" />
                          <button
                            onClick={() => signOut({ callbackUrl: '/' })}
                            className="w-full text-left px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold text-[--color-error] hover:bg-gray-100 transition-none"
                          >
                            Cerrar Sesión
                          </button>
                        </>
                      ) : (
                        <>
                          <Link href="/login" onClick={() => setIsUserMenuOpen(false)}
                            className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                            Iniciar Sesión
                          </Link>
                          <Link href="/register" onClick={() => setIsUserMenuOpen(false)}
                            className="block px-4 py-2.5 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-100 transition-none">
                            Registrarse
                          </Link>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Cart — USER only */}
                {session?.user?.role === 'USER' && (
                  <button
                    onClick={toggleCart}
                    className="relative p-2 hover:bg-gray-100 transition-none"
                    aria-label="Carrito"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                    {itemCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-black text-white text-[9px] font-bold flex items-center justify-center">
                        {itemCount > 99 ? '99+' : itemCount}
                      </span>
                    )}
                  </button>
                )}

                {/* Mobile hamburger */}
                <button
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="md:hidden p-2 hover:bg-gray-100 transition-none"
                  aria-label="Menú"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    {isMobileMenuOpen
                      ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                    }
                  </svg>
                </button>
              </div>
            </div>

            {/* Search bar — inline expand */}
            {isSearchOpen && (
              <div className="border-t border-black/10 py-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Buscar productos..."
                    autoFocus
                    className="w-full px-4 py-2.5 pl-9 input-flat text-sm"
                  />
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-black/30" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* ── Mobile Full-Screen Menu ── */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-60 bg-white flex flex-col md:hidden">
          {/* Mobile header */}
          <div className="flex items-center justify-between px-6 h-14 border-b border-black/10">
            <Link href="/" onClick={() => setIsMobileMenuOpen(false)}>
              <Image
                src="/images/logo-osiiris-negro.png"
                alt="OSIIRIS"
                width={70}
                height={22}
                unoptimized
                className="w-auto h-4 object-contain"
              />
            </Link>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2"
              aria-label="Cerrar menú"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Nav links — massive, black */}
          <nav className="flex-1 flex flex-col justify-center px-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`
                  text-2xl font-black uppercase tracking-tight border-b border-black/10 py-5
                  ${pathname === link.href ? 'text-black' : 'text-black/40'}
                `}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Bottom auth actions */}
          <div className="px-6 pb-8 flex flex-col gap-2">
            {session ? (
              <button
                onClick={() => { signOut({ callbackUrl: '/' }); setIsMobileMenuOpen(false) }}
                className="w-full py-4 bg-black text-white text-xs uppercase font-bold tracking-widest text-center"
              >
                Cerrar Sesión
              </button>
            ) : (
              <>
                <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}
                  className="block w-full py-4 bg-black text-white text-xs uppercase font-bold tracking-widest text-center">
                  Iniciar Sesión
                </Link>
                <Link href="/register" onClick={() => setIsMobileMenuOpen(false)}
                  className="block w-full py-4 border border-black text-black text-xs uppercase font-bold tracking-widest text-center">
                  Registrarse
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
