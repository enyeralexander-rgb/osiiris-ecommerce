'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
  getComplaints,
  updateComplaintStatus,
  replyToComplaint,
  deleteComplaint,
} from '@/actions/complaint.actions'

interface ComplaintMessage {
  id: string
  message: string
  isAdmin: boolean
  createdAt: string
}

interface Complaint {
  id: string
  user: {
    name: string | null
    email: string | null
  }
  subject: string
  message: string
  status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  orderId?: string | null
  createdAt: string
  messages: ComplaintMessage[]
}

type FilterStatus = 'all' | 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
type MobileView = 'list' | 'detail'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En Progreso',
  RESOLVED: 'Resuelto',
  CLOSED: 'Cerrado',
}

const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  URGENT: 'Urgente',
}

function StatusBadge({ status }: { status: string }) {
  const base = 'text-[10px] uppercase tracking-widest px-2 py-0.5 font-mono'
  const styles: Record<string, string> = {
    PENDING: `${base} border border-black text-black`,
    IN_PROGRESS: `${base} bg-black text-white`,
    RESOLVED: `${base} bg-black/20 text-black`,
    CLOSED: `${base} border border-black/30 text-black/30`,
  }
  return (
    <span className={styles[status] ?? `${base} border border-black`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

function PriorityLabel({ priority }: { priority: string }) {
  const styles: Record<string, string> = {
    URGENT: 'font-bold text-black text-[10px] uppercase tracking-widest',
    HIGH: 'text-black/80 text-[10px] uppercase tracking-widest',
    MEDIUM: 'text-black/60 text-[10px] uppercase tracking-widest',
    LOW: 'text-black/40 text-[10px] uppercase tracking-widest',
  }
  return (
    <span className={styles[priority] ?? 'text-black/60 text-[10px] uppercase tracking-widest'}>
      {PRIORITY_LABELS[priority] ?? priority}
    </span>
  )
}

function formatDate(date: Date | string) {
  const d = new Date(date)
  return d.toLocaleDateString('es-VE', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: 'numeric',
  })
}

export default function ComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null)
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all')
  const [replyMessage, setReplyMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [mobileView, setMobileView] = useState<MobileView>('list')
  const prevCountRef = useRef<number>(0)

  const loadComplaints = useCallback(async (silent = false) => {
    try {
      const result = await getComplaints()
      if (result.success && result.data) {
        const incoming = result.data as Complaint[]
        if (silent && incoming.length > prevCountRef.current) {
          toast('Nuevo reclamo recibido', {
            description: `Hay ${incoming.length - prevCountRef.current} reclamo(s) nuevos`,
          })
        }
        prevCountRef.current = incoming.length
        setComplaints(incoming)
        // Sync selected complaint with fresh data
        setSelectedComplaint((prev) =>
          prev ? (incoming.find((c) => c.id === prev.id) ?? null) : null
        )
      } else if (!silent) {
        toast.error(result.error ?? 'Error al cargar reclamos')
      }
    } catch {
      if (!silent) toast.error('Error de conexión')
    } finally {
      if (!silent) setIsLoading(false)
    }
  }, [])

  // Initial load
  useEffect(() => {
    loadComplaints(false)
  }, [loadComplaints])

  // Polling every 30 seconds
  useEffect(() => {
    const id = setInterval(() => loadComplaints(true), 30_000)
    return () => clearInterval(id)
  }, [loadComplaints])

  const handleStatusChange = async (complaintId: string, newStatus: string) => {
    try {
      const result = await updateComplaintStatus(complaintId, newStatus)
      if (result.success) {
        setComplaints((prev) =>
          prev.map((c) =>
            c.id === complaintId ? { ...c, status: newStatus as Complaint['status'] } : c
          )
        )
        setSelectedComplaint((prev) =>
          prev?.id === complaintId
            ? { ...prev, status: newStatus as Complaint['status'] }
            : prev
        )
        toast.success('Estado actualizado')
      } else {
        toast.error(result.error ?? 'Error al actualizar')
      }
    } catch {
      toast.error('Error de conexión')
    }
  }

  const handleSendReply = async () => {
    if (!replyMessage.trim() || !selectedComplaint) return
    setIsSending(true)
    try {
      const result = await replyToComplaint(selectedComplaint.id, replyMessage)
      if (result.success) {
        setReplyMessage('')
        toast.success('Respuesta enviada')
        await loadComplaints(true)
      } else {
        toast.error(result.error ?? 'Error al enviar')
      }
    } catch {
      toast.error('Error de conexión')
    } finally {
      setIsSending(false)
    }
  }

  const handleDeleteComplaint = async () => {
    if (!selectedComplaint) return
    const confirmed = window.confirm(
      `¿Eliminar el reclamo "${selectedComplaint.subject}"? Esta acción no se puede deshacer.`
    )
    if (!confirmed) return
    setIsDeleting(true)
    try {
      const result = await deleteComplaint(selectedComplaint.id)
      if (result.success) {
        setComplaints((prev) => prev.filter((c) => c.id !== selectedComplaint.id))
        setSelectedComplaint(null)
        setMobileView('list')
        toast.success('Reclamo eliminado')
      } else {
        toast.error(result.error ?? 'Error al eliminar')
      }
    } catch {
      toast.error('Error de conexión')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleSelectComplaint = (complaint: Complaint) => {
    setSelectedComplaint(complaint)
    setMobileView('detail')
  }

  const handleBack = () => {
    setMobileView('list')
    setSelectedComplaint(null)
  }

  const filteredComplaints = complaints.filter(
    (c) => filterStatus === 'all' || c.status === filterStatus
  )

  const stats = [
    { label: 'Total', value: complaints.length },
    { label: 'Pendientes', value: complaints.filter((c) => c.status === 'PENDING').length },
    { label: 'En Progreso', value: complaints.filter((c) => c.status === 'IN_PROGRESS').length },
    { label: 'Resueltos', value: complaints.filter((c) => c.status === 'RESOLVED').length },
  ]

  const filters: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: 'Todos' },
    { key: 'PENDING', label: 'Pendientes' },
    { key: 'IN_PROGRESS', label: 'En Progreso' },
    { key: 'RESOLVED', label: 'Resueltos' },
  ]

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="border border-black px-8 py-6 text-center">
          <p className="text-xs uppercase tracking-widest font-mono">Cargando reclamos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="border-b border-black px-4 md:px-6 py-4">
        <h1 className="text-xl font-bold uppercase tracking-widest">Reclamos</h1>
        <p className="text-xs text-black/50 uppercase tracking-widest mt-0.5">
          Gestiona los reclamos y consultas de clientes
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 border-b border-black">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={`py-4 px-4 text-center${i < 3 ? ' border-r border-black' : ''}`}
          >
            <p className="font-mono text-2xl font-bold">{stat.value}</p>
            <p className="text-[10px] uppercase tracking-widest text-black/50 mt-0.5">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex border-b border-black overflow-x-auto">
        {filters.map((f, i) => (
          <button
            key={f.key}
            onClick={() => setFilterStatus(f.key)}
            className={`px-4 py-2.5 text-xs uppercase tracking-widest whitespace-nowrap transition-colors flex-shrink-0${
              i < filters.length - 1 ? ' border-r border-black' : ''
            }${
              filterStatus === f.key
                ? ' bg-black text-white'
                : ' hover:bg-black/5'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Main area */}
      <div className="border-b border-black">
        {/* Desktop: side-by-side grid */}
        <div className="hidden md:grid md:grid-cols-5 border-black min-h-[600px]">
          {/* Complaints list — col-span-2 */}
          <div className="col-span-2 border-r border-black overflow-y-auto max-h-[700px]">
            {filteredComplaints.length === 0 ? (
              <div className="flex items-center justify-center h-full py-16">
                <p className="text-xs uppercase tracking-widest text-black/40">
                  Sin reclamos
                </p>
              </div>
            ) : (
              filteredComplaints.map((complaint, i) => (
                <button
                  key={complaint.id}
                  onClick={() => handleSelectComplaint(complaint)}
                  className={`w-full text-left px-4 py-4 transition-colors${
                    i < filteredComplaints.length - 1 ? ' border-b border-black' : ''
                  }${
                    selectedComplaint?.id === complaint.id
                      ? ' bg-black text-white'
                      : ' hover:bg-black/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="text-sm font-bold truncate flex-1">{complaint.subject}</p>
                    <StatusBadge status={complaint.status} />
                  </div>
                  <p
                    className={`text-xs truncate mb-2${
                      selectedComplaint?.id === complaint.id ? ' text-white/70' : ' text-black/50'
                    }`}
                  >
                    {complaint.user?.name ?? 'Usuario desconocido'}
                  </p>
                  <div className="flex items-center justify-between">
                    <PriorityLabel priority={complaint.priority} />
                    <span
                      className={`font-mono text-[10px]${
                        selectedComplaint?.id === complaint.id ? ' text-white/50' : ' text-black/40'
                      }`}
                    >
                      {formatDate(complaint.createdAt)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Complaint detail — col-span-3 */}
          <div className="col-span-3 overflow-y-auto max-h-[700px]">
            <AnimatePresence mode="wait">
              {selectedComplaint ? (
                <motion.div
                  key={selectedComplaint.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <ComplaintDetail
                    complaint={selectedComplaint}
                    replyMessage={replyMessage}
                    setReplyMessage={setReplyMessage}
                    isSending={isSending}
                    isDeleting={isDeleting}
                    onSendReply={handleSendReply}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDeleteComplaint}
                    onClose={() => setSelectedComplaint(null)}
                    showCloseButton
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center h-full py-24 px-8 text-center"
                >
                  <div className="border border-black/20 p-8">
                    <svg
                      className="w-12 h-12 mx-auto mb-4 text-black/20"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1}
                        d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                      />
                    </svg>
                    <p className="text-xs uppercase tracking-widest text-black/30">
                      Selecciona un reclamo para ver los detalles
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Mobile: toggle between list and detail */}
        <div className="md:hidden">
          <AnimatePresence mode="wait">
            {mobileView === 'list' ? (
              <motion.div
                key="mobile-list"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.15 }}
              >
                {filteredComplaints.length === 0 ? (
                  <div className="flex items-center justify-center py-16">
                    <p className="text-xs uppercase tracking-widest text-black/40">
                      Sin reclamos
                    </p>
                  </div>
                ) : (
                  filteredComplaints.map((complaint, i) => (
                    <button
                      key={complaint.id}
                      onClick={() => handleSelectComplaint(complaint)}
                      className={`w-full text-left px-4 py-4 hover:bg-black/5 transition-colors${
                        i < filteredComplaints.length - 1 ? ' border-b border-black' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-bold truncate flex-1">{complaint.subject}</p>
                        <StatusBadge status={complaint.status} />
                      </div>
                      <p className="text-xs text-black/50 truncate mb-2">
                        {complaint.user?.name ?? 'Usuario desconocido'}
                      </p>
                      <div className="flex items-center justify-between">
                        <PriorityLabel priority={complaint.priority} />
                        <span className="font-mono text-[10px] text-black/40">
                          {formatDate(complaint.createdAt)}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </motion.div>
            ) : (
              <motion.div
                key="mobile-detail"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.15 }}
              >
                {/* Back button */}
                <div className="border-b border-black px-4 py-3">
                  <button
                    onClick={handleBack}
                    className="flex items-center gap-2 text-xs uppercase tracking-widest hover:opacity-60 transition-opacity"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                    Volver a la lista
                  </button>
                </div>
                {selectedComplaint && (
                  <ComplaintDetail
                    complaint={selectedComplaint}
                    replyMessage={replyMessage}
                    setReplyMessage={setReplyMessage}
                    isSending={isSending}
                    isDeleting={isDeleting}
                    onSendReply={handleSendReply}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDeleteComplaint}
                    onClose={handleBack}
                    showCloseButton={false}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer hint */}
      <div className="px-4 md:px-6 py-3">
        <p className="text-[10px] uppercase tracking-widest text-black/30 font-mono">
          Actualizacion automatica cada 30 seg
        </p>
      </div>
    </div>
  )
}

// ─── Complaint Detail Sub-component ───────────────────────────────────────────

interface ComplaintDetailProps {
  complaint: Complaint
  replyMessage: string
  setReplyMessage: (v: string) => void
  isSending: boolean
  isDeleting: boolean
  onSendReply: () => void
  onStatusChange: (id: string, status: string) => void
  onDelete: () => void
  onClose: () => void
  showCloseButton: boolean
}

function ComplaintDetail({
  complaint,
  replyMessage,
  setReplyMessage,
  isSending,
  isDeleting,
  onSendReply,
  onStatusChange,
  onDelete,
  onClose,
  showCloseButton,
}: ComplaintDetailProps) {
  const statusOptions = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const

  return (
    <div className="flex flex-col h-full">
      {/* Detail header */}
      <div className="border-b border-black px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold uppercase tracking-widest truncate">
              {complaint.subject}
            </h2>
            <p className="text-xs text-black/50 mt-0.5 font-mono">
              {complaint.user?.name ?? 'N/A'} &mdash; {complaint.user?.email ?? 'N/A'}
            </p>
            {complaint.orderId && (
              <p className="text-[10px] uppercase tracking-widest text-black/40 mt-1 font-mono">
                Pedido: {complaint.orderId}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <StatusBadge status={complaint.status} />
            {showCloseButton && (
              <button
                onClick={onClose}
                className="border border-black p-1 hover:bg-black hover:text-white transition-colors"
                aria-label="Cerrar detalle"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Conversation area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 max-h-[300px]">
        {/* Original message */}
        <div className="bg-black/5 border border-black/10 p-3 mr-8">
          <p className="text-sm leading-relaxed">{complaint.message}</p>
          <p className="font-mono text-[10px] text-black/40 mt-2 uppercase tracking-widest">
            {complaint.user?.name ?? 'Cliente'} &bull; {formatDate(complaint.createdAt)}
          </p>
        </div>

        {/* Thread messages */}
        {complaint.messages && complaint.messages.length > 0 &&
          complaint.messages.map((msg) =>
            msg.isAdmin ? (
              <div key={msg.id} className="bg-black text-white p-3 ml-8">
                <p className="text-sm leading-relaxed">{msg.message}</p>
                <p className="font-mono text-[10px] text-white/40 mt-2 uppercase tracking-widest">
                  Admin &bull; {formatDate(msg.createdAt)}
                </p>
              </div>
            ) : (
              <div key={msg.id} className="bg-black/5 border border-black/10 p-3 mr-8">
                <p className="text-sm leading-relaxed">{msg.message}</p>
                <p className="font-mono text-[10px] text-black/40 mt-2 uppercase tracking-widest">
                  {complaint.user?.name ?? 'Cliente'} &bull; {formatDate(msg.createdAt)}
                </p>
              </div>
            )
          )
        }
      </div>

      {/* Status change */}
      <div className="border-t border-black px-4 py-3">
        <p className="text-[10px] uppercase tracking-widest text-black/40 mb-2">
          Cambiar estado
        </p>
        <div className="flex flex-wrap gap-0 border border-black w-fit">
          {statusOptions.map((status, i) => (
            <button
              key={status}
              onClick={() => onStatusChange(complaint.id, status)}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-widest transition-colors${
                i < statusOptions.length - 1 ? ' border-r border-black' : ''
              }${
                complaint.status === status
                  ? ' bg-black text-white'
                  : ' hover:bg-black/5'
              }`}
            >
              {STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </div>

      {/* Reply area */}
      <div className="border-t border-black px-4 pt-3 pb-4">
        <p className="text-[10px] uppercase tracking-widest text-black/40 mb-2">Responder</p>
        <textarea
          value={replyMessage}
          onChange={(e) => setReplyMessage(e.target.value)}
          rows={3}
          placeholder="Escribe tu respuesta..."
          className="w-full border border-black p-3 text-sm resize-none focus:outline-none placeholder:text-black/30"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              onSendReply()
            }
          }}
        />
        <div className="flex items-center justify-between mt-2 gap-2">
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="border border-black px-3 py-2 text-xs uppercase tracking-widest hover:bg-black hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isDeleting ? 'Eliminando...' : 'Eliminar reclamo'}
          </button>
          <button
            onClick={onSendReply}
            disabled={!replyMessage.trim() || isSending}
            className="px-4 py-2 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-black/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSending ? 'Enviando...' : 'Enviar respuesta'}
          </button>
        </div>
        <p className="text-[10px] text-black/30 uppercase tracking-widest mt-1.5">
          Ctrl+Enter para enviar
        </p>
      </div>
    </div>
  )
}
