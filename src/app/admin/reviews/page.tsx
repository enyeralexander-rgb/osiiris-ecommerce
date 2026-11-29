'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, Button, Input } from '@/components/ui'
import { getReviews, moderateReview, respondToReview } from '@/actions/review.actions'
import { toast } from 'sonner'

interface Review {
  id: string
  userId: string
  productId: string
  rating: number
  title: string | null
  content: string
  isApproved: boolean
  isVerified: boolean
  adminResponse: string | null
  respondedAt: Date | null
  helpfulCount: number
  createdAt: Date
  user?: {
    id: string
    name: string | null
    email: string
  }
  product?: {
    id: string
    name: string
    mainImage: string
  }
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all')
  const [respondingTo, setRespondingTo] = useState<string | null>(null)
  const [responseText, setResponseText] = useState('')

  useEffect(() => {
    loadReviews()
  }, [filter])

  const loadReviews = async () => {
    setIsLoading(true)
    const result = await getReviews(filter)
    if (result.success) {
      setReviews(result.data || [])
    }
    setIsLoading(false)
  }

  const handleModerate = async (id: string, action: 'approve' | 'reject') => {
    const result = await moderateReview(id, action)
    if (result.success) {
      toast.success(action === 'approve' ? 'Reseña aprobada' : 'Reseña eliminada')
      loadReviews()
    } else {
      toast.error(result.error || 'Error')
    }
  }

  const handleRespond = async (id: string) => {
    if (!responseText.trim()) return
    
    const result = await respondToReview(id, responseText)
    if (result.success) {
      toast.success('Respuesta enviada')
      setRespondingTo(null)
      setResponseText('')
      loadReviews()
    } else {
      toast.error(result.error || 'Error al responder')
    }
  }

  const renderStars = (rating: number) => {
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <svg
            key={star}
            className={`w-4 h-4 ${star <= rating ? 'text-[--color-warning]' : 'text-gray-600'}`}
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </div>
    )
  }

  const pendingCount = reviews.filter(r => !r.isApproved).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reseñas de Productos</h1>
          <p className="text-[--color-muted]">
            Modera las reseñas de los clientes
          </p>
        </div>
        {pendingCount > 0 && (
          <div className="px-4 py-2 rounded-none bg-[--color-warning]/20 text-[--color-warning]">
            {pendingCount} pendiente{pendingCount !== 1 ? 's' : ''} de aprobación
          </div>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-2">
        {(['all', 'pending', 'approved'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`
              px-4 py-2 rounded-none font-medium transition-all
              ${filter === f 
                ? 'bg-[--color-accent] text-white' 
                : 'glass-panel hover:bg-subtle'}
            `}
          >
            {f === 'all' ? 'Todas' : f === 'pending' ? 'Pendientes' : 'Aprobadas'}
          </button>
        ))}
      </div>

      {/* Lista de Reviews */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-[--color-accent] border-t-transparent rounded-full" />
          </div>
        ) : reviews.length === 0 ? (
          <Card variant="glass">
            <CardContent className="py-12 text-center">
              <svg className="w-16 h-16 mx-auto text-[--color-muted] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
              <p className="text-[--color-muted]">No hay reseñas {filter === 'pending' ? 'pendientes' : ''}</p>
            </CardContent>
          </Card>
        ) : (
          reviews.map((review) => (
            <motion.div
              key={review.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card variant="glass">
                <CardContent className="py-4">
                  <div className="flex gap-4">
                    {/* Producto */}
                    {review.product && (
                      <div className="w-20 h-20 relative rounded-none overflow-hidden flex-shrink-0">
                        <Image
                          src={review.product.mainImage}
                          alt={review.product.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    )}

                    {/* Contenido */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            {renderStars(review.rating)}
                            {review.isVerified && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[--color-success]/20 text-[--color-success]">
                                Compra verificada
                              </span>
                            )}
                            {!review.isApproved && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[--color-warning]/20 text-[--color-warning]">
                                Pendiente
                              </span>
                            )}
                          </div>
                          <p className="font-medium">{review.product?.name}</p>
                          <p className="text-sm text-[--color-muted]">
                            Por {review.user?.name || review.user?.email} • {new Date(review.createdAt).toLocaleDateString('es-VE')}
                          </p>
                        </div>

                        {/* Acciones */}
                        <div className="flex gap-2">
                          {!review.isApproved && (
                            <>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleModerate(review.id, 'approve')}
                                className="text-[--color-success]"
                              >
                                Aprobar
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleModerate(review.id, 'reject')}
                                className="text-[--color-error]"
                              >
                                Rechazar
                              </Button>
                            </>
                          )}
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setRespondingTo(respondingTo === review.id ? null : review.id)}
                          >
                            Responder
                          </Button>
                        </div>
                      </div>

                      {/* Contenido de la reseña */}
                      <div className="mt-3">
                        {review.title && <p className="font-medium">{review.title}</p>}
                        <p className="text-[--color-muted]">{review.content}</p>
                      </div>

                      {/* Respuesta del admin */}
                      {review.adminResponse && (
                        <div className="mt-3 p-3 rounded-none bg-subtle">
                          <p className="text-xs text-[--color-muted] mb-1">Respuesta de OSIIRIS:</p>
                          <p className="text-sm">{review.adminResponse}</p>
                        </div>
                      )}

                      {/* Formulario de respuesta */}
                      <AnimatePresence>
                        {respondingTo === review.id && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-3"
                          >
                            <div className="flex gap-2">
                              <Input
                                value={responseText}
                                onChange={(e) => setResponseText(e.target.value)}
                                placeholder="Escribe tu respuesta..."
                                className="flex-1"
                              />
                              <Button onClick={() => handleRespond(review.id)}>
                                Enviar
                              </Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>
    </div>
  )
}
