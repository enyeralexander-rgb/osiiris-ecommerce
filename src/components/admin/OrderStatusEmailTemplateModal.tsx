'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui'
import { getSystemSettings, updateSystemSettings } from '@/actions/admin.actions'
import { toast } from 'sonner'

interface OrderStatusEmailTemplateModalProps {
  isOpen: boolean
  onClose: () => void
}

export function OrderStatusEmailTemplateModal({ isOpen, onClose }: OrderStatusEmailTemplateModalProps) {
  const [template, setTemplate] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (isOpen) {
      loadSettings()
    }
  }, [isOpen])

  async function loadSettings() {
    setIsLoading(true)
    const result = await getSystemSettings()
    if (result.success && result.data) {
      const data = result.data as Record<string, string | boolean | number | null>
      setTemplate((data.orderStatusEmailTemplate as string) || '')
    }
    setIsLoading(false)
  }

  async function handleSave() {
    setIsSaving(true)
    const result = await updateSystemSettings({ orderStatusEmailTemplate: template })
    if (result.success) {
      toast.success('Plantilla actualizada correctamente')
      onClose()
    } else {
      toast.error(result.error || 'Error al guardar la plantilla')
    }
    setIsSaving(false)
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="glass-panel p-6 rounded-none w-full max-w-3xl relative z-10 max-h-[90vh] flex flex-col"
          >
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-bold bg-clip-text text-transparent bg-linear-to-r from-[--color-accent] to-purple-500">
                  Modificar Plantilla de Estado de Pedido
                </h2>
                <p className="text-sm text-[--color-muted]">
                  Escribe el texto adicional o HTML que aparecerá al cambiar el estado del pedido.
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-black/5 rounded-full transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 mb-6">
              {isLoading ? (
                <div className="p-12 flex justify-center items-center">
                  <div className="animate-spin w-8 h-8 border-4 border-[--color-accent] border-t-transparent rounded-full" />
                </div>
              ) : (
                <div className="space-y-4">
                  <textarea
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="w-full h-64 p-4 rounded-none bg-black/5 border border-[--color-border] focus:border-[--color-accent] outline-none resize-none font-mono text-sm"
                    placeholder="<p>Tu pedido ha sido actualizado.</p>"
                  />
                  <div className="bg-[--color-warning]/10 border border-[--color-warning]/20 rounded-none p-4 text-sm text-[--color-warning]">
                    <strong>Nota:</strong> Esta plantilla acompañará a los correos automáticos cuando cambies el estado de un pedido a Aprobado, Enviado o Entregado.
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t border-[--color-border] mt-auto">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="button" variant="primary" onClick={handleSave} disabled={isSaving || isLoading}>
                {isSaving ? 'Guardando...' : 'Guardar Plantilla'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
