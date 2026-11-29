'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { submitComplaint, getUserComplaints, sendUserMessage } from '@/actions/complaint.actions'

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────

interface Message {
  id: string
  message: string
  isAdmin: boolean
  createdAt: string | Date
}

interface Complaint {
  id: string
  subject: string
  message: string
  status: string
  createdAt: string | Date
  messages: Message[]
}

type View = 'closed' | 'list' | 'chat' | 'new'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function fmtDate(d: string | Date) {
  return new Date(d).toLocaleString('es-VE', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En Progreso',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  IN_PROGRESS: 'bg-black text-white',
  RESOLVED: 'bg-green-100 text-green-800',
  CLOSED: 'bg-gray-100 text-gray-600',
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente principal
// ─────────────────────────────────────────────────────────────────────────────

export function ComplaintChatWidget() {
  const { data: session, status: authStatus } = useSession()
  const [view, setView] = useState<View>('closed')
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null)
  const [msgText, setMsgText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  // Form nueva queja
  const [subject, setSubject] = useState('')
  const [newMsg, setNewMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll al fondo cuando hay nuevos mensajes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [activeComplaint?.messages])

  const loadComplaints = useCallback(async () => {
    if (authStatus !== 'authenticated') return
    setIsLoading(true)
    try {
      const result = await getUserComplaints()
      if (result.success && result.data) {
        const data = result.data as Complaint[]
        setComplaints(data)
        // Si hay un reclamo activo, actualizar sus mensajes
        if (activeComplaint) {
          const updated = data.find((c) => c.id === activeComplaint.id)
          if (updated) setActiveComplaint(updated)
        }
      }
    } catch {
      // silencioso
    } finally {
      setIsLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStatus])

  // Cargar al abrir
  useEffect(() => {
    if (view !== 'closed' && authStatus === 'authenticated') {
      loadComplaints()
    }
  }, [view, authStatus, loadComplaints])

  // Polling mientras el chat está abierto (cada 15 seg)
  useEffect(() => {
    if (view === 'chat' && authStatus === 'authenticated') {
      const interval = setInterval(loadComplaints, 15_000)
      return () => clearInterval(interval)
    }
  }, [view, authStatus, loadComplaints])

  // ── Abrir widget ──────────────────────────────────────────────────────────

  function handleOpen() {
    if (authStatus !== 'authenticated') {
      setView('list') // mostrará el estado "no autenticado"
    } else {
      setView('list')
    }
  }

  // ── Nuevo reclamo ──────────────────────────────────────────────────────────

  async function handleSubmitNew(e: React.FormEvent) {
    e.preventDefault()
    if (!subject.trim() || !newMsg.trim()) return

    setIsSubmitting(true)
    try {
      const result = await submitComplaint({ subject: subject.trim(), message: newMsg.trim() })
      if (result.success && result.data) {
        toast.success('Reclamo enviado. Te responderemos pronto.')
        setSubject('')
        setNewMsg('')
        await loadComplaints()
        // Abrir el reclamo recién creado en el chat
        const created = complaints.find((c) => c.id === result.data!.id)
        if (created) {
          setActiveComplaint(created)
          setView('chat')
        } else {
          setView('list')
        }
      } else {
        toast.error(result.error || 'Error al enviar el reclamo')
      }
    } catch {
      toast.error('Error al enviar el reclamo')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Enviar mensaje en chat activo ──────────────────────────────────────────

  async function handleSendMsg(e: React.FormEvent) {
    e.preventDefault()
    if (!msgText.trim() || !activeComplaint || isSending) return

    setIsSending(true)
    try {
      const result = await sendUserMessage(activeComplaint.id, msgText.trim())
      if (result.success) {
        setMsgText('')
        await loadComplaints()
      } else {
        toast.error(result.error || 'Error al enviar mensaje')
      }
    } catch {
      toast.error('Error al enviar mensaje')
    } finally {
      setIsSending(false)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render — solo para usuarios autenticados con rol USER
  // ─────────────────────────────────────────────────────────────────────────

  // No mostrar para admins/staff (tienen su propio panel)
  if (session?.user?.role && session.user.role !== 'USER') return null

  return (
    <>
      {/* ── Panel flotante ──────────────────────────────────────────────────── */}
      {view !== 'closed' && (
        <div
          className="fixed bottom-24 left-4 sm:left-6 z-[100] w-[calc(100vw-2rem)] max-w-sm sm:max-w-96 max-h-[70vh] shadow-2xl overflow-hidden flex flex-col border border-black bg-white"
          style={{ animation: 'fadeSlideUp 0.2s ease' }}
        >
          {/* Header */}
          <div className="p-4 bg-black text-white flex-shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold tracking-wide text-sm uppercase">
                  {view === 'new' ? 'Nuevo Reclamo' : view === 'chat' ? 'Soporte' : 'Mis Reclamos'}
                </h3>
                <p className="text-xs text-white/60 mt-0.5">Te responderemos a la brevedad</p>
              </div>
              <div className="flex items-center gap-2">
                {view === 'chat' && (
                  <button
                    onClick={() => { setActiveComplaint(null); setView('list') }}
                    className="p-1.5 hover:bg-white/10 transition-colors"
                    title="Volver"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}
                <button
                  onClick={() => { setView('closed'); setActiveComplaint(null) }}
                  className="p-1.5 hover:bg-white/10 transition-colors"
                  title="Cerrar"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* ── Contenido según vista ────────────────────────────────────────── */}

          {/* Vista: No autenticado */}
          {authStatus !== 'authenticated' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
              <svg className="w-12 h-12 text-black/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <p className="text-sm text-black/60 uppercase tracking-wide">
                Inicia sesión para abrir un reclamo
              </p>
              <a
                href="/login"
                className="border border-black px-4 py-2 text-xs uppercase tracking-widest font-bold hover:bg-black hover:text-white transition-colors"
              >
                Iniciar Sesión
              </a>
            </div>
          )}

          {/* Vista: Lista de reclamos */}
          {authStatus === 'authenticated' && view === 'list' && (
            <>
              <div className="flex-1 overflow-y-auto bg-white min-h-[200px]" ref={scrollRef}>
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : complaints.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-3">
                    <svg className="w-10 h-10 text-black/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                    <p className="text-xs text-black/40 uppercase tracking-wide">No tienes reclamos activos</p>
                  </div>
                ) : (
                  <div className="divide-y divide-black/10">
                    {complaints.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => { setActiveComplaint(c); setView('chat') }}
                        className="w-full text-left px-4 py-3 hover:bg-black/5 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-xs font-bold uppercase tracking-wide truncate flex-1">{c.subject}</p>
                          <span className={`flex-shrink-0 text-[10px] px-2 py-0.5 uppercase tracking-widest font-medium ${STATUS_STYLE[c.status] ?? 'bg-gray-100 text-gray-500'}`}>
                            {STATUS_LABELS[c.status] ?? c.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-black/40">{fmtDate(c.createdAt)}</p>
                        {c.messages.length > 0 && (
                          <p className="text-[11px] text-black/50 mt-1 truncate">
                            {c.messages[c.messages.length - 1].isAdmin ? '💬 Admin: ' : 'Tú: '}
                            {c.messages[c.messages.length - 1].message}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer: botón nuevo */}
              <div className="border-t border-black p-3 flex-shrink-0">
                <button
                  onClick={() => setView('new')}
                  className="w-full bg-black text-white py-2.5 text-xs uppercase tracking-widest font-bold hover:bg-black/80 transition-colors"
                >
                  + Abrir Nuevo Reclamo
                </button>
              </div>
            </>
          )}

          {/* Vista: Nuevo reclamo */}
          {authStatus === 'authenticated' && view === 'new' && (
            <form onSubmit={handleSubmitNew} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-black/50 mb-1">Asunto *</label>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Describe brevemente tu problema"
                    required
                    className="w-full border-b border-black/30 focus:border-black bg-transparent px-0 py-2 text-sm outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-black/50 mb-1">Mensaje *</label>
                  <textarea
                    value={newMsg}
                    onChange={(e) => setNewMsg(e.target.value)}
                    placeholder="Explica tu situación con detalle..."
                    required
                    rows={4}
                    className="w-full border border-black/20 focus:border-black bg-transparent px-3 py-2 text-sm outline-none transition-colors resize-none"
                  />
                </div>
              </div>
              <div className="border-t border-black p-3 flex gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setView('list')}
                  className="flex-1 border border-black py-2.5 text-xs uppercase tracking-widest hover:bg-black/5 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !subject.trim() || !newMsg.trim()}
                  className="flex-1 bg-black text-white py-2.5 text-xs uppercase tracking-widest font-bold hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            </form>
          )}

          {/* Vista: Chat de reclamo activo */}
          {authStatus === 'authenticated' && view === 'chat' && activeComplaint && (
            <>
              {/* Subject label */}
              <div className="px-4 py-2 border-b border-black/10 flex-shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] border border-black text-black px-3 py-1 font-medium uppercase tracking-wider truncate">
                    {activeComplaint.subject}
                  </span>
                  <span className={`flex-shrink-0 text-[10px] px-2 py-0.5 uppercase tracking-widest font-medium ${STATUS_STYLE[activeComplaint.status] ?? 'bg-gray-100 text-gray-500'}`}>
                    {STATUS_LABELS[activeComplaint.status] ?? activeComplaint.status}
                  </span>
                </div>
              </div>

              {/* Messages */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-white min-h-[200px]">
                {/* Mensaje original del reclamo */}
                <div className="flex justify-start">
                  <div className="max-w-[85%] bg-black/5 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-widest text-black/40 mb-1">Tu reclamo</p>
                    <p className="text-sm text-black leading-snug">{activeComplaint.message}</p>
                    <p className="text-[10px] text-black/30 mt-1 text-right">{fmtDate(activeComplaint.createdAt)}</p>
                  </div>
                </div>

                {/* Mensajes del hilo */}
                {activeComplaint.messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[85%] px-3 py-2 ${msg.isAdmin ? 'bg-black text-white' : 'bg-black/10 text-black'}`}>
                      {msg.isAdmin && (
                        <p className="text-[10px] uppercase tracking-widest text-white/50 mb-1">Soporte</p>
                      )}
                      <p className="text-sm leading-snug">{msg.message}</p>
                      <p className={`text-[10px] mt-1 text-right ${msg.isAdmin ? 'text-white/40' : 'text-black/30'}`}>
                        {fmtDate(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}

                {/* Si está resuelto o cerrado */}
                {(activeComplaint.status === 'RESOLVED' || activeComplaint.status === 'CLOSED') && (
                  <div className="flex justify-center py-2">
                    <span className="text-[10px] border border-black text-black px-3 py-1 font-medium uppercase tracking-wider">
                      Reclamo {STATUS_LABELS[activeComplaint.status]}
                    </span>
                  </div>
                )}
              </div>

              {/* Input — deshabilitado si resuelto/cerrado */}
              <form onSubmit={handleSendMsg} className="p-3 border-t border-black bg-white flex-shrink-0">
                {activeComplaint.status === 'RESOLVED' || activeComplaint.status === 'CLOSED' ? (
                  <p className="text-[10px] text-center text-black/40 uppercase tracking-widest py-1">
                    Este reclamo está {STATUS_LABELS[activeComplaint.status].toLowerCase()}
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Escribe tu mensaje..."
                      className="flex-1 bg-transparent border-b border-black/20 focus:border-black px-2 py-2 text-sm outline-none transition-colors"
                      disabled={isSending}
                    />
                    <button
                      type="submit"
                      disabled={isSending || !msgText.trim()}
                      className="bg-black text-white px-3 py-2 hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center min-w-[40px]"
                    >
                      {isSending ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      )}
                    </button>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      )}

      {/* ── Botón flotante disparador ─────────────────────────────────────────── */}
      <button
        onClick={view === 'closed' ? handleOpen : () => setView('closed')}
        className="fixed bottom-6 left-4 sm:left-6 z-[100] bg-black text-white w-14 h-14 flex items-center justify-center hover:bg-black/80 transition-colors shadow-xl group"
        title={view === 'closed' ? 'Soporte de Reclamos' : 'Cerrar'}
        aria-label="Soporte de Reclamos"
      >
        {view !== 'closed' ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        )}
        {/* Badge de reclamos sin respuesta */}
        {view === 'closed' && complaints.some(c => c.status === 'IN_PROGRESS') && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-white text-black text-[9px] font-bold flex items-center justify-center border border-black">
            {complaints.filter(c => c.status === 'IN_PROGRESS').length}
          </span>
        )}
      </button>

      {/* Animación CSS */}
      <style jsx global>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  )
}
