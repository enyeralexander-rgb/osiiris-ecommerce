'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import type { AppNotification } from '@/actions/notification.actions'

// =============================================================================
// POSNotifications — Toast lateral para el terminal POS
// Solo muestra NEW_ORDER y PAYMENT_VERIFIED
// Auto-dismiss en 10 segundos
// =============================================================================

const POS_TYPES = new Set(['NEW_ORDER', 'PAYMENT_VERIFIED'])
const POLL_MS = 20_000
const DISMISS_MS = 10_000

interface POSToast extends AppNotification {
  dismissAt: number
}

export function POSNotifications() {
  const [toasts, setToasts] = useState<POSToast[]>([])
  const seenIds = useRef<Set<string>>(new Set())
  const initialized = useRef(false)

  const fetchAndFilter = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications?limit=20')
      if (!res.ok) return
      const json = await res.json() as { notifications: AppNotification[] }
      const relevant = (json.notifications ?? []).filter(
        (n) => POS_TYPES.has(n.type) && !n.isRead && !seenIds.current.has(n.id)
      )

      if (relevant.length === 0) return

      // En el primer poll solo marcamos como vistos (sin mostrar toasts históricos)
      if (!initialized.current) {
        relevant.forEach((n) => seenIds.current.add(n.id))
        initialized.current = true
        return
      }

      const now = Date.now()
      const newToasts: POSToast[] = relevant.map((n) => ({
        ...n,
        dismissAt: now + DISMISS_MS,
      }))

      relevant.forEach((n) => seenIds.current.add(n.id))
      setToasts((prev) => [...newToasts, ...prev].slice(0, 5))
    } catch {
      // silencioso
    }
  }, [])

  // Primer fetch + polling
  useEffect(() => {
    fetchAndFilter()
    const interval = setInterval(fetchAndFilter, POLL_MS)
    return () => clearInterval(interval)
  }, [fetchAndFilter])

  // Auto-dismiss
  useEffect(() => {
    if (toasts.length === 0) return
    const timer = setInterval(() => {
      const now = Date.now()
      setToasts((prev) => prev.filter((t) => t.dismissAt > now))
    }, 1000)
    return () => clearInterval(timer)
  }, [toasts.length])

  async function dismiss(id: string) {
    setToasts((prev) => prev.filter((t) => t.id !== id))
    try {
      await fetch(`/api/notifications/${id}`, { method: 'PATCH' })
    } catch {
      // silencioso
    }
  }

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[300px]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-black text-white px-4 py-3 shadow-none border border-white/10 animate-in slide-in-from-right-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-widest font-bold leading-tight">
                {toast.title}
              </p>
              <p className="text-xs text-white/70 mt-1 leading-snug">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => dismiss(toast.id)}
              className="flex-shrink-0 text-white/50 hover:text-white transition-colors mt-0.5"
              aria-label="Cerrar"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {/* Progress bar */}
          <div className="mt-2 h-0.5 bg-white/20 w-full overflow-hidden">
            <div
              className="h-full bg-white/60 transition-none"
              style={{
                width: `${Math.max(0, ((toast.dismissAt - Date.now()) / DISMISS_MS) * 100)}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
