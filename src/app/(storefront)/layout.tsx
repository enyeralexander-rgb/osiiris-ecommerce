import { auth } from '@/lib/auth'
import { query } from '@/lib/db'
import { Navbar } from '@/components/storefront/Navbar'
import { Footer } from '@/components/storefront/Footer'
import { CartDrawer } from '@/components/storefront/CartDrawer'
import { FloatingSocialButton } from '@/components/storefront/FloatingSocialButton'
import { CookieConsent } from '@/components/storefront/CookieConsent'

import { getActiveSocialLinks } from '@/actions/social.actions'
import { Toaster } from 'sonner'

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  // Single Source of Truth: WhatsApp + redes sociales desde SystemSettings/DB
  const [floatingLinks, settingsRows] = await Promise.all([
    getActiveSocialLinks('floating'),
    query<{ whatsappNumber: string | null }>(
      `SELECT "whatsappNumber" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    ),
  ])

  const whatsappNumber = settingsRows[0]?.whatsappNumber ?? null

  return (
    <div className="flex min-h-screen flex-col bg-[--color-background]">
      <Navbar />
      <main className="flex-1 pt-14">
        {children}
      </main>
      <Footer />
      {/* CartDrawer solo visible para USUARIOS (no admins) */}
      {session?.user && session.user.role === 'USER' && (
        <>
          <CartDrawer />
        </>
      )}
      {/* Floating Social Button — whatsappNumber desde SystemSettings */}
      <FloatingSocialButton links={floatingLinks} whatsappNumber={whatsappNumber} />

      <Toaster position="bottom-right" richColors closeButton />
      {/* T8: Banner de Cookies — oculto si ya fue aceptado (localStorage) */}
      <CookieConsent />
    </div>
  )
}
