import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default async function AdminOnlyLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (session?.user?.role !== 'ADMIN') {
    redirect('/admin')
  }
  return <>{children}</>
}
