'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { AppNotification } from '@/actions/notification.actions'

// =============================================================================
// UserNotifications — Campana para el navbar del storefront
// Solo muestra notificaciones de cambios de pedidos del usuario autenticado
// Polling cada 60 segundos
// =============================================================================

const USER_TYPES = new Set([
  'ORDER_STATUS', 
  'ORDER_STATUS_CHANGE', 
  'PAYMENT_VERIFIED', 
  'PAYMENT_REJECTED',
  'COMPLAINT_UPDATE'
])
const POLL_MS = 60_000

function timeAgo(date: Date | string): string {
  const diffMs = Date.now() - new Date(date).getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'ahora'
  if (diffMin < 60) return `hace ${diffMin}m`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `hace ${diffHr}h`
  return `hace ${Math.floor(diffHr / 24)}d`
}

interface UserNotificationsProps {
  /** Pasar si el usuario está autenticado — evita fetch innecesario */
  authenticated: boolean
}

export function UserNotifications({ authenticated }: UserNotificationsProps) {
  const router = useRouter()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const fetchNotifications = useCallback(async () => {
    if (!authenticated) return
    try {
      const res = await fetch('/api/notifications?limit=5')
      if (!res.ok) return
      const json = await res.json() as { notifications: AppNotification[] }
      const relevant = (json.notifications ?? []).filter((n) => USER_TYPES.has(n.type))
      setNotifications(relevant.slice(0, 5))
      setUnread(relevant.filter((n) => !n.isRead).length)
    } catch {
      // silencioso
    }
  }, [authenticated])

  useEffect(() => {
    fetchNotifications()
    const interval = setInterval(fetchNotifications, POLL_MS)
    return () => clearInterval(interval)
  }, [fetchNotifications])

  // Cerrar panel al hacer click fuera
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function handleMarkRead(id: string, link?: string | null) {
    try {
      await fetch(`/api/notifications/${id}`, { method: 'PATCH' })
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
      setUnread((prev) => Math.max(0, prev - 1))
      if (link) {
        setIsOpen(false)
        if (link.startsWith('http')) {
          window.open(link, '_blank', 'noopener,noreferrer')
        } else {
          router.push(link)
        }
      }
    } catch {
      // silencioso
    }
  }

  if (!authenticated) return null

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="p-2 hover:bg-gray-100 transition-none relative"
        aria-label="Notificaciones"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-black text-white text-[9px] font-bold flex items-center justify-center rounded-full leading-none">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-[300px] bg-white border border-black/10 shadow-sm z-50">
          <div className="px-4 py-3 border-b border-black/10">
            <span className="text-[10px] font-bold uppercase tracking-widest">Mis notificaciones</span>
          </div>

          <div className="divide-y divide-black/5 max-h-[320px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-gray-400 uppercase tracking-widest">
                Sin notificaciones
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 cursor-pointer hover:bg-gray-50 transition-none ${
                    !n.isRead ? 'bg-gray-50/80' : ''
                  }`}
                  onClick={() => handleMarkRead(n.id, n.link)}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide leading-tight">
                        {n.title}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-widest">
                        {timeAgo(n.createdAt)}
                      </p>
                    </div>
                    {!n.isRead && (
                      <span className="flex-shrink-0 w-2 h-2 rounded-full bg-black mt-1" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-black/10 px-4 py-2">
            <a
              href="/pedidos"
              onClick={() => setIsOpen(false)}
              className="block text-center text-[10px] uppercase tracking-widest text-gray-400 hover:text-black transition-none py-1"
            >
              Ver mis pedidos
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
