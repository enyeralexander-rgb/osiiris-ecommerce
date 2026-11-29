'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, Button, Input } from '@/components/ui'
import { getCoupons, saveCoupon, deleteCoupon } from '@/actions/coupon.actions'
import { toast } from 'sonner'

interface Coupon {
  id: string
  code: string
  name: string
  description: string | null
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
  minOrderUSD: number | null
  maxDiscountUSD: number | null
  usageLimit: number | null
  usagePerUser: number
  usageCount: number
  startDate: Date
  endDate: Date | null
  isActive: boolean
}

export default function CuponesPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discountValue: 10,
    minOrderUSD: '',
    maxDiscountUSD: '',
    usageLimit: '',
    usagePerUser: 1,
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    isActive: true,
  })

  useEffect(() => {
    loadCoupons()
  }, [])

  const loadCoupons = async () => {
    setIsLoading(true)
    const result = await getCoupons()
    if (result.success) {
      setCoupons(result.data || [])
    }
    setIsLoading(false)
  }

  const handleCreate = () => {
    setEditingCoupon(null)
    setFormData({
      code: '',
      name: '',
      description: '',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minOrderUSD: '',
      maxDiscountUSD: '',
      usageLimit: '',
      usagePerUser: 1,
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      isActive: true,
    })
    setIsEditing(true)
  }

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon)
    setFormData({
      code: coupon.code,
      name: coupon.name,
      description: coupon.description || '',
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderUSD: coupon.minOrderUSD?.toString() || '',
      maxDiscountUSD: coupon.maxDiscountUSD?.toString() || '',
      usageLimit: coupon.usageLimit?.toString() || '',
      usagePerUser: coupon.usagePerUser,
      startDate: new Date(coupon.startDate).toISOString().split('T')[0],
      endDate: coupon.endDate ? new Date(coupon.endDate).toISOString().split('T')[0] : '',
      isActive: coupon.isActive,
    })
    setIsEditing(true)
  }

  const handleSave = async () => {
    if (!formData.code || !formData.name) {
      toast.error('Código y nombre son requeridos')
      return
    }

    setIsSaving(true)
    const result = await saveCoupon({
      id: editingCoupon?.id,
      code: formData.code,
      name: formData.name,
      description: formData.description,
      discountType: formData.discountType,
      discountValue: formData.discountValue,
      minOrderUSD: formData.minOrderUSD ? parseFloat(formData.minOrderUSD) : undefined,
      maxDiscountUSD: formData.maxDiscountUSD ? parseFloat(formData.maxDiscountUSD) : undefined,
      usageLimit: formData.usageLimit ? parseInt(formData.usageLimit) : undefined,
      usagePerUser: formData.usagePerUser,
      startDate: new Date(formData.startDate),
      endDate: formData.endDate ? new Date(formData.endDate) : undefined,
      isActive: formData.isActive,
    })

    if (result.success) {
      toast.success(editingCoupon ? 'Cupón actualizado' : 'Cupón creado')
      setIsEditing(false)
      loadCoupons()
    } else {
      toast.error(result.error || 'Error al guardar')
    }
    setIsSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este cupón?')) return
    const result = await deleteCoupon(id)
    if (result.success) {
      toast.success('Cupón eliminado')
      loadCoupons()
    } else {
      toast.error(result.error || 'Error al eliminar')
    }
  }

  const generateCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let code = 'DC'
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    setFormData(p => ({ ...p, code }))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Cupones de Descuento</h1>
          <p className="text-[--color-muted]">
            Gestiona los cupones promocionales
          </p>
        </div>
        <Button onClick={handleCreate}>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo Cupón
        </Button>
      </div>

      {/* Lista de Cupones */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-[--color-accent] border-t-transparent rounded-full" />
          </div>
        ) : coupons.length === 0 ? (
          <Card variant="glass">
            <CardContent className="py-12 text-center">
              <svg className="w-16 h-16 mx-auto text-[--color-muted] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              <p className="text-[--color-muted]">No hay cupones creados</p>
              <Button className="mt-4" onClick={handleCreate}>
                Crear primer cupón
              </Button>
            </CardContent>
          </Card>
        ) : (
          coupons.map((coupon) => (
            <motion.div
              key={coupon.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card variant="glass">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-3 h-3 rounded-full ${coupon.isActive ? 'bg-[--color-success]' : 'bg-gray-500'}`} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-lg font-bold text-[--color-accent]">{coupon.code}</span>
                          <span className="text-sm text-[--color-muted]">- {coupon.name}</span>
                        </div>
                        <p className="text-sm text-[--color-muted]">
                          {coupon.discountType === 'PERCENTAGE' 
                            ? `${coupon.discountValue}% de descuento`
                            : `$${coupon.discountValue} de descuento`}
                          {coupon.minOrderUSD && ` • Mín. $${coupon.minOrderUSD}`}
                          {' '}• {coupon.usageCount}{coupon.usageLimit ? `/${coupon.usageLimit}` : ''} usos
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(coupon)}>
                        Editar
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-[--color-error]"
                        onClick={() => handleDelete(coupon.id)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>

      {/* Modal de Edición */}
      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={() => setIsEditing(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto"
            >
              <h2 className="text-xl font-bold mb-6">
                {editingCoupon ? 'Editar Cupón' : 'Nuevo Cupón'}
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Código</label>
                  <div className="flex gap-2">
                    <Input
                      value={formData.code}
                      onChange={(e) => setFormData(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="VERANO20"
                      className="font-mono flex-1"
                    />
                    <Button variant="ghost" onClick={generateCode}>
                      Generar
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Nombre</label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                    placeholder="Descuento de Verano"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Descripción (opcional)</label>
                  <Input
                    value={formData.description}
                    onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                    placeholder="20% de descuento en toda la tienda"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Tipo</label>
                    <select
                      value={formData.discountType}
                      onChange={(e) => setFormData(p => ({ ...p, discountType: e.target.value as 'PERCENTAGE' | 'FIXED' }))}
                      className="w-full px-4 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none"
                    >
                      <option value="PERCENTAGE">Porcentaje (%)</option>
                      <option value="FIXED">Monto Fijo ($)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Valor {formData.discountType === 'PERCENTAGE' ? '(%)' : '($)'}
                    </label>
                    <Input
                      type="number"
                      value={formData.discountValue}
                      onChange={(e) => setFormData(p => ({ ...p, discountValue: parseFloat(e.target.value) || 0 }))}
                      min={0}
                      max={formData.discountType === 'PERCENTAGE' ? 100 : undefined}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Compra Mínima ($)</label>
                    <Input
                      type="number"
                      value={formData.minOrderUSD}
                      onChange={(e) => setFormData(p => ({ ...p, minOrderUSD: e.target.value }))}
                      placeholder="Sin mínimo"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Descuento Máx. ($)</label>
                    <Input
                      type="number"
                      value={formData.maxDiscountUSD}
                      onChange={(e) => setFormData(p => ({ ...p, maxDiscountUSD: e.target.value }))}
                      placeholder="Sin máximo"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Límite de Usos</label>
                    <Input
                      type="number"
                      value={formData.usageLimit}
                      onChange={(e) => setFormData(p => ({ ...p, usageLimit: e.target.value }))}
                      placeholder="Ilimitado"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Usos por Usuario</label>
                    <Input
                      type="number"
                      value={formData.usagePerUser}
                      onChange={(e) => setFormData(p => ({ ...p, usagePerUser: parseInt(e.target.value) || 1 }))}
                      min={1}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Fecha Inicio</label>
                    <Input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData(p => ({ ...p, startDate: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Fecha Fin</label>
                    <Input
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData(p => ({ ...p, endDate: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData(p => ({ ...p, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded border-[--color-border] bg-subtle"
                  />
                  <label htmlFor="isActive">Cupón activo</label>
                </div>

                <div className="flex gap-3 pt-4 border-t border-[--color-border]">
                  <Button variant="ghost" onClick={() => setIsEditing(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSave} isLoading={isSaving}>
                    {editingCoupon ? 'Guardar Cambios' : 'Crear Cupón'}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
