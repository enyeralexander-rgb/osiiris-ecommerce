'use client'

import { useRouter } from 'next/navigation'

interface NotificationLinkProps {
  id: string
  link: string
  isRead: boolean
}

export function NotificationLink({ id, link, isRead }: NotificationLinkProps) {
  const router = useRouter()

  const handleClick = async () => {
    if (!isRead) {
      try {
        await fetch(`/api/notifications/${id}`, { method: 'PATCH' })
      } catch (err) {
        console.error('Failed to mark notification as read', err)
      }
    }
    router.push(link)
  }

  return (
    <button
      onClick={handleClick}
      className="text-[10px] uppercase tracking-widest font-bold text-black underline underline-offset-2 hover:no-underline transition-none"
    >
      Ver
    </button>
  )
}
