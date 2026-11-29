'use client'

import { useAdminSidebar } from '@/contexts/AdminSidebarContext'
import { AdminSidebar } from './AdminSidebar'
import { AdminHeader } from './AdminHeader'
import { Toaster } from 'sonner'

interface AdminLayoutWrapperProps {
  user: any
  children: React.ReactNode
}

export function AdminLayoutWrapper({ user, children }: AdminLayoutWrapperProps) {
  const { isOpen } = useAdminSidebar()

  return (
    <div className="min-h-screen bg-[#F5F5F5] transition-colors duration-500">
      {/* Sidebar */}
      <AdminSidebar user={user} />

      {/* Main Content Area */}
      <div className="transition-all duration-500 lg:pl-72">
        <AdminHeader user={user} />

        {/* Page Content */}
        <main className="p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Toast notifications */}
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          className: 'bg-white border border-black/10 shadow-none rounded-none text-black font-sans uppercase font-bold text-[10px]',
        }}
      />
    </div>
  )
}
