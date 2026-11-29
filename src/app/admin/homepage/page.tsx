import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getHomeSections } from '@/actions/homepage.actions'
import { HomepageManager } from './HomepageManager'

export const dynamic = 'force-dynamic'

export default async function HomepagePage() {
  const session = await auth()
  if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
    redirect('/admin')
  }

  const result = await getHomeSections()
  const sections = result.success ? (result.data ?? []) : []

  return (
    <div className="space-y-8">
      <div className="border-b border-black/10 pb-6">
        <h1 className="text-3xl font-black uppercase tracking-tight">PÁGINA PRINCIPAL</h1>
        <p className="text-sm text-black/50 uppercase tracking-widest mt-1">
          Configura el diseño y los bloques de contenido de la tienda
        </p>
      </div>
      <HomepageManager initialSections={sections} />
    </div>
  )
}
