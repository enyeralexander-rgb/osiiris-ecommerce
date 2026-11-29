'use client'

import { useEffect } from 'react'
import { usePOSStore } from '@/stores/pos.store'

export default function POSLayout({ children }: { children: React.ReactNode }) {
  const { isOffline, setIsOffline } = usePOSStore()

  useEffect(() => {
    // Initial check
    setIsOffline(!navigator.onLine)

    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [setIsOffline])

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {isOffline && (
        <div className="bg-[--color-error] text-white text-xs font-bold uppercase tracking-widest text-center py-2 px-4 shrink-0 shadow-md z-[100] border-b border-[--color-error]">
          SIN CONEXIÓN: Cobros web deshabilitados. Solo cobro en efectivo registrado localmente.
        </div>
      )}
      <div className="flex-1 overflow-hidden flex flex-col relative z-0">
        {children}
      </div>
    </div>
  )
}
