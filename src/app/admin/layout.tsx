import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { AdminSidebarProvider } from '@/contexts/AdminSidebarContext'
import { AdminLayoutWrapper } from '@/components/admin/AdminLayoutWrapper'

export const metadata = {
  title: 'Admin | OSIIRIS',
  description: 'Panel de administración - OSIIRIS',
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  // Protect admin routes
  if (!session?.user) {
    redirect('/login?callbackUrl=/admin')
  }

  if (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF') {
    redirect('/?error=unauthorized')
  }

  return (
    <AdminSidebarProvider>
      <AdminLayoutWrapper user={session.user}>
        {children}
      </AdminLayoutWrapper>
    </AdminSidebarProvider>
  )
}
