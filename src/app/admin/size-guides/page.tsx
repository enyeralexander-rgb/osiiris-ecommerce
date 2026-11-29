'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { ImageUpload } from '@/components/admin/ImageUpload'
import { getSizeGuides, saveSizeGuide, deleteSizeGuide } from '@/actions/sizeguide.actions'
import { getCategories } from '@/actions/product.actions'
import { toast } from 'sonner'

interface MeasurementValues {
  [key: string]: string
}

interface Measurement {
  label: string
  values: MeasurementValues
}

interface SizeGuide {
  id: string
  categoryId: string
  name: string
  description: string | null
  sizes: string[]
  measurements: Measurement[]
  imageUrl: string | null
  isActive: boolean
  category?: {
    id: string
    name: string
  }
}

interface Category {
  id: string
  name: string
}

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const DEFAULT_MEASUREMENTS: Measurement[] = [
  { label: 'Pecho (cm)', values: {} },
  { label: 'Cintura (cm)', values: {} },
  { label: 'Cadera (cm)', values: {} },
  { label: 'Largo (cm)', values: {} },
]

export default function SizeGuidesPage() {
  const [guides, setGuides] = useState<SizeGuide[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [editingGuide, setEditingGuide] = useState<SizeGuide | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    categoryId: '',
    name: '',
    description: '',
    sizes: DEFAULT_SIZES,
    measurements: DEFAULT_MEASUREMENTS,
    imageUrl: '',
    isActive: true,
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [guidesResult, categoriesResult] = await Promise.all([
        getSizeGuides(),
        getCategories(),
      ])

      if (guidesResult.success) {
        setGuides((guidesResult.data || []) as SizeGuide[])
      }
      if (categoriesResult.success) {
        setCategories((categoriesResult.data || []) as Category[])
      }
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Error al cargar los datos')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEdit = (guide: SizeGuide) => {
    setEditingGuide(guide)
    setFormData({
      categoryId: guide.categoryId,
      name: guide.name,
      description: guide.description || '',
      sizes: guide.sizes,
      measurements: guide.measurements,
      imageUrl: guide.imageUrl || '',
      isActive: guide.isActive,
    })
    setIsEditing(true)
  }

  const handleCreate = () => {
    setEditingGuide(null)
    setFormData({
      categoryId: categories[0]?.id || '',
      name: 'Nueva Guía de Tallas',
      description: '',
      sizes: DEFAULT_SIZES,
      measurements: DEFAULT_MEASUREMENTS,
      imageUrl: '',
      isActive: true,
    })
    setIsEditing(true)
  }

  const handleSave = async () => {
    if (!formData.categoryId) {
      toast.error('Selecciona una categoría')
      return
    }

    setIsSaving(true)
    try {
      const result = await saveSizeGuide({
        id: editingGuide?.id,
        ...formData,
      })

      if (result.success) {
        toast.success(editingGuide ? 'Guía actualizada' : 'Guía creada')
        setIsEditing(false)
        loadData()
      } else {
        toast.error(result.error || 'Error al guardar')
      }
    } catch (error) {
      console.error('Error saving:', error)
      toast.error('Error al guardar')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar esta guía de tallas?')) return

    const result = await deleteSizeGuide(id)
    if (result.success) {
      toast.success('Guía eliminada')
      loadData()
    } else {
      toast.error(result.error || 'Error al eliminar')
    }
  }

  const updateMeasurement = (index: number, size: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      measurements: prev.measurements.map((m, i) => 
        i === index 
          ? { ...m, values: { ...m.values, [size]: value } }
          : m
      ),
    }))
  }

  const addMeasurement = () => {
    setFormData(prev => ({
      ...prev,
      measurements: [...prev.measurements, { label: 'Nueva Medida', values: {} }],
    }))
  }

  const removeMeasurement = (index: number) => {
    setFormData(prev => ({
      ...prev,
      measurements: prev.measurements.filter((_, i) => i !== index),
    }))
  }

  const updateMeasurementLabel = (index: number, label: string) => {
    setFormData(prev => ({
      ...prev,
      measurements: prev.measurements.map((m, i) => 
        i === index ? { ...m, label } : m
      ),
    }))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Guías de Tallas</h1>
          <p className="text-[--color-muted]">
            Configura las guías de tallas por categoría
          </p>
        </div>
        <Button onClick={handleCreate}>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nueva Guía
        </Button>
      </div>

      {/* Lista de Guías */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-[--color-accent] border-t-transparent rounded-full" />
          </div>
        ) : guides.length === 0 ? (
          <Card variant="glass">
            <CardContent className="py-12 text-center">
              <svg className="w-16 h-16 mx-auto text-[--color-muted] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <p className="text-[--color-muted]">No hay guías de tallas configuradas</p>
              <Button className="mt-4" onClick={handleCreate}>
                Crear primera guía
              </Button>
            </CardContent>
          </Card>
        ) : (
          guides.map((guide) => (
            <motion.div
              key={guide.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card variant="glass">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-3 h-3 rounded-full ${guide.isActive ? 'bg-[--color-success]' : 'bg-gray-500'}`} />
                      <div>
                        <h3 className="font-bold">{guide.name}</h3>
                        <p className="text-sm text-[--color-muted]">
                          {guide.category?.name || 'Sin categoría'} • {guide.sizes.length} tallas
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(guide)}>
                        Editar
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-[--color-error]"
                        onClick={() => handleDelete(guide.id)}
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
              className="glass-panel p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            >
              <h2 className="text-xl font-bold mb-6">
                {editingGuide ? 'Editar Guía de Tallas' : 'Nueva Guía de Tallas'}
              </h2>

              <div className="space-y-6">
                {/* Info básica */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Categoría</label>
                    <select
                      value={formData.categoryId}
                      onChange={(e) => setFormData(p => ({ ...p, categoryId: e.target.value }))}
                      className="w-full px-4 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none"
                    >
                      <option value="">Seleccionar...</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Nombre</label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                      placeholder="Ej: Guía de Vestidos"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Descripción (opcional)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                    className="w-full px-4 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none resize-none"
                    rows={2}
                    placeholder="Instrucciones para tomar medidas..."
                  />
                </div>

                {/* Imagen */}
                <div>
                  <label className="block text-sm font-medium mb-2">Imagen Guía (opcional)</label>
                  <ImageUpload
                    value={formData.imageUrl}
                    onChange={(url) => setFormData(p => ({ ...p, imageUrl: url }))}
                    folder="size-guides"
                  />
                </div>

                {/* Tabla de Medidas */}
                <Card variant="glass">
                  <CardHeader>
                    <CardTitle className="text-lg">Tabla de Medidas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-[--color-border]">
                            <th className="text-left py-2 px-3 font-medium">Medida</th>
                            {formData.sizes.map((size) => (
                              <th key={size} className="text-center py-2 px-3 font-medium">{size}</th>
                            ))}
                            <th className="w-12"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {formData.measurements.map((measurement, idx) => (
                            <tr key={idx} className="border-b border-[--color-border]">
                              <td className="py-2 px-3">
                                <Input
                                  value={measurement.label}
                                  onChange={(e) => updateMeasurementLabel(idx, e.target.value)}
                                  className="text-sm"
                                />
                              </td>
                              {formData.sizes.map((size) => (
                                <td key={size} className="py-2 px-1">
                                  <Input
                                    value={measurement.values[size] || ''}
                                    onChange={(e) => updateMeasurement(idx, size, e.target.value)}
                                    className="text-sm text-center w-16"
                                    placeholder="-"
                                  />
                                </td>
                              ))}
                              <td className="py-2 px-1">
                                <button
                                  onClick={() => removeMeasurement(idx)}
                                  className="p-1 text-[--color-error] hover:bg-[--color-error]/10 rounded"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <Button variant="ghost" size="sm" className="mt-3" onClick={addMeasurement}>
                      + Agregar Medida
                    </Button>
                  </CardContent>
                </Card>

                {/* Activo */}
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData(p => ({ ...p, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded border-[--color-border] bg-subtle"
                  />
                  <label htmlFor="isActive">Guía activa y visible</label>
                </div>

                {/* Acciones */}
                <div className="flex gap-3 pt-4 border-t border-[--color-border]">
                  <Button variant="ghost" onClick={() => setIsEditing(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSave} isLoading={isSaving}>
                    {editingGuide ? 'Guardar Cambios' : 'Crear Guía'}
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
