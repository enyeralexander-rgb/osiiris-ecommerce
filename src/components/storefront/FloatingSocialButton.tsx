'use client'

import { getUserComplaints, sendUserMessage, submitComplaint } from '@/actions/complaint.actions'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useState, useEffect, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'

interface SocialLink {
  id: string
  platform: string
  url: string
  icon: string | null
  isActive: boolean
  showInFloating: boolean
}

interface FloatingSocialButtonProps {
  links: SocialLink[]
  whatsappNumber: string | null
}

const platformIcons: Record<string, React.ReactNode> = {
  // ... (keep existing icons, I'll inline them below to ensure they're kept)
  whatsapp: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>,
  instagram: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>,
  facebook: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
  tiktok: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>,
  twitter: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
  youtube: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>,
}

const platformColors: Record<string, string> = {
  whatsapp: 'bg-black text-white hover:bg-gray-900',
  instagram: 'bg-linear-to-br from-purple-600 via-pink-500 to-orange-400',
  facebook: 'bg-black text-white hover:bg-black text-white',
  tiktok: 'bg-black hover:bg-gray-900',
  twitter: 'bg-black hover:bg-gray-900',
  youtube: 'bg-[--color-error] hover:bg-[--color-error]',
}

export function FloatingSocialButton({ links, whatsappNumber }: FloatingSocialButtonProps) {
  const { data: session } = useSession()
  const [isOpen, setIsOpen] = useState(true)
  const router = useRouter()
  const searchParams = useSearchParams()
  const complaintParam = searchParams.get('complaint')

  // Chat state
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [complaints, setComplaints] = useState<any[]>([])
  const [activeComplaint, setActiveComplaint] = useState<any | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [subject, setSubject] = useState('')
  const [step, setStep] = useState<'list' | 'chat' | 'new_subject' | 'new_message'>('list')
  const [isLoading, setIsLoading] = useState(false)
  
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const resolvedLinks = links.map((link) =>
    link.platform === 'whatsapp'
      ? {
          ...link,
          url: whatsappNumber
            ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}`
            : link.url,
          isActive: whatsappNumber ? link.isActive : false,
        }
      : link
  )

  const fetchComplaints = useCallback(async () => {
    setIsLoading(true)
    const result = await getUserComplaints()
    if (result.success && result.data) {
      setComplaints(result.data)
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    if (isChatOpen) {
      fetchComplaints()
    }
  }, [isChatOpen, fetchComplaints])

  useEffect(() => {
    if (complaintParam && isChatOpen && complaints.length > 0) {
      const found = complaints.find(c => c.id === complaintParam)
      if (found) {
        setActiveComplaint(found)
        setStep('chat')
        // Limpiar URL sin recargar
        window.history.replaceState({}, '', '/')
      }
    }
  }, [complaintParam, isChatOpen, complaints])

  useEffect(() => {
    if (complaintParam && session?.user && session?.user.role === 'USER') {
      setIsOpen(true)
      setIsChatOpen(true)
    }
  }, [complaintParam, session])

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    if (step === 'chat' || step === 'new_message') {
      scrollToBottom()
    }
  }, [activeComplaint?.messages, step, scrollToBottom])

  const handleNewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (step === 'new_subject') {
      if (!subject.trim()) {
        toast.error('Por favor ingresa un asunto')
        return
      }
      setStep('new_message')
      return
    }

    if (!inputValue.trim()) return
    setIsSubmitting(true)
    try {
      const result = await submitComplaint({ subject, message: inputValue })
      if (!result.success) {
        toast.error(result.error || 'Error al enviar el reclamo')
        return
      }
      setInputValue('')
      setSubject('')
      await fetchComplaints()
      // Cambiar a chat view de la nueva (estará primera)
      setStep('list')
      toast.success('Reclamo enviado correctamente')
    } catch {
      toast.error('Error al enviar el mensaje')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputValue.trim() || !activeComplaint) return
    setIsSubmitting(true)

    // Optimistic UI
    const tempMsg = {
      id: crypto.randomUUID(),
      complaintId: activeComplaint.id,
      senderId: session?.user?.id,
      message: inputValue,
      isAdmin: false,
      createdAt: new Date()
    }
    setActiveComplaint((prev: any) => ({
      ...prev,
      messages: [...(prev.messages || []), tempMsg]
    }))
    
    const text = inputValue
    setInputValue('')

    try {
      const result = await sendUserMessage(activeComplaint.id, text)
      if (!result.success) {
        toast.error(result.error || 'Error al enviar mensaje')
        // Revert optimistic on fail
        await fetchComplaints()
        return
      }
      await fetchComplaints()
      // Re-set active complaint to get real DB ids
      setActiveComplaint((prev: any) => complaints.find(c => c.id === prev.id) || prev)
    } catch {
      toast.error('Error al enviar mensaje')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getStatusLabel = (status: string) => {
    switch(status) {
      case 'PENDING': return 'Pendiente'
      case 'IN_PROGRESS': return 'En Progreso'
      case 'RESOLVED': return 'Resuelto'
      case 'CLOSED': return 'Cerrado'
      default: return status
    }
  }

  return (
    <>
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="fixed bottom-6 left-6 z-[100] flex flex-col-reverse items-start gap-3"
        >
          <motion.button
            onClick={() => {
              setIsOpen(!isOpen)
              if (!isOpen && isChatOpen) setIsChatOpen(false)
            }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className={`p-4 rounded-full text-white shadow-xl transition-colors ${isOpen ? 'bg-gray-700 hover:bg-gray-800' : 'bg-[--color-accent] hover:bg-[--color-accent]/90'}`}
            aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            <motion.div animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.2 }}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </motion.div>
          </motion.button>

          <AnimatePresence>
            {isOpen && (
              <div className="flex flex-col items-start gap-3 mb-2">
                {session?.user && session?.user.role === 'USER' && (
                  <motion.button
                    onClick={async () => {
                      if (!isChatOpen) {
                        setIsChatOpen(true)
                        // Fetch first to decide step
                        setIsLoading(true)
                        const result = await getUserComplaints()
                        if (result.success && result.data) {
                          setComplaints(result.data)
                          if (result.data.length === 0) setStep('new_subject')
                          else setStep('list')
                        }
                        setIsLoading(false)
                      } else {
                        setIsChatOpen(false)
                      }
                    }}
                    initial={{ opacity: 0, scale: 0, x: -20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0, x: -20 }}
                    transition={{ delay: 0.05 }}
                    className="w-14 h-14 rounded-full bg-black text-white flex items-center justify-center hover:bg-black/80 transition-transform hover:scale-110 shadow-xl group relative"
                    title="Soporte de Reclamos"
                    aria-label="Soporte de Reclamos"
                  >
                    <span className="absolute left-16 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Soporte de Reclamos</span>
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-6 h-6">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </motion.button>
                )}

                {resolvedLinks.map((link, index) => (
                  <motion.a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    initial={{ opacity: 0, scale: 0, x: -20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0, x: -20 }}
                    transition={{ delay: (index + 1) * 0.05 }}
                    className={`w-14 h-14 rounded-full text-white flex items-center justify-center shadow-lg transition-transform hover:scale-110 relative group ${platformColors[link.platform] || 'bg-gray-600'}`}
                  >
                    <span className="absolute left-16 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity capitalize">{link.platform}</span>
                    <div className="w-6 h-6 flex items-center justify-center">
                      {platformIcons[link.platform] || <span className="text-xl">🔗</span>}
                    </div>
                  </motion.a>
                ))}
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {isChatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95, originX: 0, originY: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 left-6 z-[100] w-[90vw] sm:w-96 max-h-[75vh] shadow-2xl overflow-hidden flex flex-col border border-black bg-white"
          >
            <div className="p-4 bg-black text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                {step === 'chat' && (
                  <button onClick={() => { setStep('list'); setActiveComplaint(null); fetchComplaints(); }} className="p-1 hover:bg-white/10 rounded">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
                  </button>
                )}
                {step === 'new_subject' && complaints.length > 0 && (
                  <button onClick={() => setStep('list')} className="p-1 hover:bg-white/10 rounded">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
                  </button>
                )}
                <div>
                  <h3 className="font-bold tracking-wide text-sm uppercase">Soporte</h3>
                  <p className="text-[10px] text-white/60">Te responderemos a la brevedad</p>
                </div>
              </div>
              <button onClick={() => setIsChatOpen(false)} className="p-1.5 hover:bg-white/10">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-gray-50 flex flex-col">
              {isLoading && step === 'list' ? (
                <div className="flex-1 flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                </div>
              ) : step === 'list' ? (
                <div className="p-2 space-y-2 flex-1">
                  {complaints.map(c => (
                    <button
                      key={c.id}
                      onClick={() => { setActiveComplaint(c); setStep('chat'); }}
                      className="w-full text-left p-3 bg-white border border-black/10 hover:border-black transition-colors"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-sm truncate pr-2">{c.subject}</span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 bg-black/5">{getStatusLabel(c.status)}</span>
                      </div>
                      <p className="text-xs text-black/60 truncate">{c.messages[c.messages.length - 1]?.message || c.message}</p>
                    </button>
                  ))}
                  <div className="p-4 flex flex-col items-center gap-2">
                    {complaints.length < 5 ? (
                      <button onClick={() => setStep('new_subject')} className="text-sm font-bold underline hover:no-underline">
                        + Iniciar nuevo reclamo
                      </button>
                    ) : (
                      <span className="text-[10px] text-red-500 font-bold uppercase tracking-widest text-center px-4">
                        Has alcanzado el límite de 5 reclamos activos
                      </span>
                    )}
                  </div>
                </div>
              ) : step === 'new_subject' ? (
                <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 border-2 border-black flex items-center justify-center mb-4">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
                  </div>
                  <h4 className="font-bold mb-2">¿En qué podemos ayudarte?</h4>
                  <p className="text-xs text-black/60">Ingresa el asunto para comenzar</p>
                </div>
              ) : (
                <div className="p-4 space-y-4 flex-1">
                  {(step === 'chat' && activeComplaint) && (
                    <div className="flex justify-center mb-6">
                      <span className="text-[10px] font-bold uppercase tracking-widest bg-black/5 px-2 py-1">
                        Asunto: {activeComplaint.subject}
                      </span>
                    </div>
                  )}
                  {step === 'new_message' && (
                    <div className="flex justify-center mb-6">
                      <span className="text-[10px] font-bold uppercase tracking-widest bg-black/5 px-2 py-1">
                        Asunto: {subject}
                      </span>
                    </div>
                  )}

                  {/* Initial message in chat view */}
                  {step === 'chat' && activeComplaint && (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] p-3 text-sm bg-black text-white rounded-bl-xl rounded-t-xl">
                        <p>{activeComplaint.message}</p>
                        <span className="text-[9px] block mt-1 text-white/50 text-right">
                          {new Date(activeComplaint.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  {step === 'chat' && activeComplaint?.messages.map((msg: any) => (
                    <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-start' : 'justify-end'}`}>
                      <div className={`max-w-[85%] p-3 text-sm ${msg.isAdmin ? 'bg-white border border-black/10 rounded-br-xl rounded-t-xl' : 'bg-black text-white rounded-bl-xl rounded-t-xl'}`}>
                        {msg.isAdmin && <span className="text-[9px] font-bold block mb-1 uppercase tracking-widest text-black/40">Soporte OSIIRIS</span>}
                        <p>{msg.message}</p>
                        <span className={`text-[9px] block mt-1 text-right ${msg.isAdmin ? 'text-black/40' : 'text-white/50'}`}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Form */}
            {(step === 'new_subject' || step === 'new_message' || (step === 'chat' && activeComplaint?.status !== 'CLOSED')) && (
              <form onSubmit={step === 'chat' ? handleReplySubmit : handleNewSubmit} className="p-3 border-t border-black bg-white shrink-0">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={step === 'new_subject' ? subject : inputValue}
                    onChange={(e) => step === 'new_subject' ? setSubject(e.target.value) : setInputValue(e.target.value)}
                    placeholder={step === 'new_subject' ? "Ej: Problema con pedido..." : "Escribe tu mensaje..."}
                    className="flex-1 bg-gray-50 border border-black/20 focus:border-black px-3 py-2 text-sm outline-none"
                    disabled={isSubmitting}
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || (step === 'new_subject' ? !subject.trim() : !inputValue.trim())}
                    className="bg-black text-white px-4 py-2 hover:bg-black/80 disabled:opacity-50 min-w-[50px] flex items-center justify-center"
                  >
                    {isSubmitting ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
                    )}
                  </button>
                </div>
              </form>
            )}
            
            {step === 'chat' && activeComplaint?.status === 'CLOSED' && (
              <div className="p-3 bg-gray-100 text-center text-xs font-bold text-black/50 uppercase tracking-widest shrink-0 border-t border-black/10">
                Este reclamo está cerrado
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
