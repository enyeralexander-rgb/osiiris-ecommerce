'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { Button, Input } from '@/components/ui'
import { createAddress } from '@/actions/address.actions'
import { toast } from 'sonner'

interface AddressFormData {
  label: string
  fullName: string
  phone: string
  state: string
  city: string
  address: string
  reference?: string
  isDefault?: boolean
}

interface AddressModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (address: {
    id: string
    label: string
    fullName: string
    phone: string
    state: string
    city: string
    address: string
    reference: string | null
    isDefault: boolean
  }) => void
  enabledStates?: string[]
}

const allVenezuelanStates = [
  'Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas', 'Bolívar',
  'Carabobo', 'Cojedes', 'Delta Amacuro', 'Distrito Capital', 'Falcón',
  'Guárico', 'Lara', 'Mérida', 'Miranda', 'Monagas', 'Nueva Esparta',
  'Portuguesa', 'Sucre', 'Táchira', 'Trujillo', 'Vargas', 'Yaracuy', 'Zulia',
]

export function AddressModal({ isOpen, onClose, onSuccess, enabledStates }: AddressModalProps) {
  // Use enabled states if provided, otherwise use all states
  const venezuelanStates = enabledStates && enabledStates.length > 0 
    ? allVenezuelanStates.filter(state => enabledStates.includes(state))
    : allVenezuelanStates
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<AddressFormData>({
    defaultValues: {
      label: 'Casa',
      isDefault: false,
    },
  })

  const onSubmit = async (data: AddressFormData) => {
    setIsSubmitting(true)
    try {
      const result = await createAddress(data)
      
      if (!result.success) {
        throw new Error(result.error)
      }

      toast.success('Dirección guardada')
      onSuccess({
        id: result.data!.id,
        label: data.label,
        fullName: data.fullName,
        phone: data.phone,
        state: data.state,
        city: data.city,
        address: data.address,
        reference: data.reference || null,
        isDefault: data.isDefault || false,
      })
      reset()
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg max-h-[90vh] overflow-y-auto glass-panel rounded-none z-50"
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">Nueva Dirección</h2>
                <button
                  onClick={onClose}
                  className="p-2 hover-subtle rounded-none transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Label */}
                <div>
                  <label className="block text-sm font-medium mb-1">Etiqueta</label>
                  <select
                    {...register('label', { required: true })}
                    className="w-full px-4 py-3 rounded-none input-glass"
                  >
                    <option value="Casa">Casa</option>
                    <option value="Oficina">Oficina</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>

                {/* Recipient Name */}
                <div>
                  <label className="block text-sm font-medium mb-1">Nombre del Destinatario</label>
                  <Input
                    {...register('fullName', { required: 'Requerido' })}
                    placeholder="Nombre completo"
                    error={errors.fullName?.message}
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm font-medium mb-1">Teléfono</label>
                  <Input
                    {...register('phone', { 
                      required: 'Requerido', 
                      minLength: { value: 10, message: 'Mínimo 10 dígitos' },
                      pattern: { value: /^[0-9+]+$/, message: 'Solo números y +' },
                      onChange: (e) => {
                        e.target.value = e.target.value.replace(/[^0-9+]/g, '')
                      }
                    })}
                    placeholder="04121234567"
                    inputMode="tel"
                    error={errors.phone?.message}
                  />
                </div>

                {/* State */}
                <div>
                  <label className="block text-sm font-medium mb-1">Estado</label>
                  <select
                    {...register('state', { required: true })}
                    className="w-full px-4 py-3 rounded-none input-glass"
                  >
                    <option value="">Seleccionar...</option>
                    {venezuelanStates.map((state) => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>

                {/* City */}
                <div>
                  <label className="block text-sm font-medium mb-1">Ciudad</label>
                  <Input
                    {...register('city', { required: 'Requerido' })}
                    placeholder="Ciudad o Municipio"
                    error={errors.city?.message}
                  />
                </div>

                {/* Address */}
                <div>
                  <label className="block text-sm font-medium mb-1">Dirección Exacta</label>
                  <textarea
                    {...register('address', { required: 'Requerido', minLength: { value: 10, message: 'Sé más específico' } })}
                    rows={3}
                    placeholder="Calle, Avenida, Urbanización, Edificio, Apartamento..."
                    className="w-full px-4 py-3 rounded-none input-glass resize-none"
                  />
                  {errors.address && (
                    <p className="text-sm text-[--color-error] mt-1">{errors.address.message}</p>
                  )}
                </div>

                {/* Reference */}
                <div>
                  <label className="block text-sm font-medium mb-1">Punto de Referencia (Opcional)</label>
                  <Input
                    {...register('reference')}
                    placeholder="Ej: Frente al supermercado..."
                  />
                </div>

                {/* Is Default */}
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    {...register('isDefault')}
                    className="rounded"
                  />
                  <span className="text-sm">Establecer como dirección principal</span>
                </label>

                {/* Actions */}
                <div className="flex gap-3 pt-4">
                  <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={isSubmitting} className="flex-1">
                    {isSubmitting ? 'Guardando...' : 'Guardar'}
                  </Button>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
