'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

interface AdminSidebarContextValue {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  toggle: () => void
}

const AdminSidebarContext = createContext<AdminSidebarContextValue | null>(null)

export function AdminSidebarProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)

  const toggle = () => setIsOpen((prev) => !prev)

  return (
    <AdminSidebarContext.Provider value={{ isOpen, setIsOpen, toggle }}>
      {children}
    </AdminSidebarContext.Provider>
  )
}

export function useAdminSidebar() {
  const ctx = useContext(AdminSidebarContext)
  if (!ctx) {
    throw new Error('useAdminSidebar debe usarse dentro de AdminSidebarProvider')
  }
  return ctx
}
