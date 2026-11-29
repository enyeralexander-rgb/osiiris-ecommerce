'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Button, Input, Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { getCategories, createCategory, toggleCategoryActive, deleteCategory } from '@/actions/admin.actions'
import { toast } from 'sonner'

interface CategoryForm {
  name: string
  slug: string
  description: string
  sortOrder: number
  imageUrl: string
}

interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  isActive: boolean
  sortOrder: number
  _count?: { products: number }
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const { register, handleSubmit, reset, setValue, watch } = useForm<CategoryForm>({
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      sortOrder: 0,
      imageUrl: '',
    },
  })

  const watchName = watch('name')

  const loadCategories = async () => {
    const result = await getCategories()
    if (result.success && result.data) {
      setCategories(result.data as Category[])
    }
    setIsLoading(false)
  }

  useEffect(() => {
    loadCategories()
  }, [])

  const generateSlug = () => {
    const slug = watchName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    setValue('slug', slug)
  }

  const onSubmit = async (data: CategoryForm) => {
    setIsSaving(true)
    try {
      const result = await createCategory({
        name: data.name,
        slug: data.slug,
        description: data.description,
        sortOrder: data.sortOrder,
        isActive: true,
        imageUrl: data.imageUrl || undefined,  // T6: Portada de colección
      })

      if (result.success) {
        toast.success('Categoría creada')
        reset()
        loadCategories()
      } else {
        toast.error(result.error || 'Error al crear')
      }
    } catch {
      toast.error('Error inesperado')
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleActive = async (id: string) => {
    setActionLoading(id)
    try {
      const result = await toggleCategoryActive(id)
      if (result.success) {
        toast.success('Estado actualizado')
        loadCategories()
      } else {
        toast.error(result.error || 'Error al cambiar estado')
      }
    } catch {
      toast.error('Error inesperado')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`¿Seguro que deseas eliminar la categoría "${name}"?`)) return
    
    setActionLoading(id)
    try {
      const result = await deleteCategory(id)
      if (result.success) {
        toast.success('Categoría eliminada')
        loadCategories()
      } else {
        toast.error(result.error || 'Error al eliminar')
      }
    } catch {
      toast.error('Error inesperado')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Create Category Form */}
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Nueva Categoría</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Nombre"
                placeholder="Ej: Vestidos"
                {...register('name', { required: true })}
                onBlur={() => !watch('slug') && generateSlug()}
              />
              <div className="space-y-2">
                <Input
                  label="Slug"
                  placeholder="vestidos"
                  {...register('slug', { required: true })}
                />
                <button
                  type="button"
                  onClick={generateSlug}
                  className="text-xs text-[--color-accent] hover:underline"
                >
                  Generar desde nombre
                </button>
              </div>
            </div>
            <Input
              label="Descripción (opcional)"
              placeholder="Descripción breve de la categoría"
              {...register('description')}
            />
            {/* T6: Imagen de portada (URL desde Cloudinary o Vercel Blob) */}
            <Input
              label="URL de Imagen de Portada"
              placeholder="https://res.cloudinary.com/... o deja vacío"
              {...register('imageUrl')}
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Creando...' : 'Crear Categoría'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Categories List */}
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Categorías Existentes</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <svg className="animate-spin w-6 h-6" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : categories.length === 0 ? (
            <p className="text-center py-8 text-[--color-muted]">
              No hay categorías todavía. Crea la primera arriba.
            </p>
          ) : (
            <div className="space-y-2">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="flex items-center justify-between p-4 rounded-none bg-subtle hover:bg-subtle transition-colors"
                >
                  <div>
                    <p className="font-medium">{category.name}</p>
                    <p className="text-sm text-[--color-muted]">
                      /{category.slug} • {category._count?.products || 0} productos
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {category.isActive ? (
                      <span className="px-2 py-1 rounded-full text-xs bg-[--color-success]/10 text-[--color-success]">
                        Activa
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-full text-xs bg-subtle text-[--color-muted]">
                        Inactiva
                      </span>
                    )}
                    <button
                      onClick={() => handleToggleActive(category.id)}
                      disabled={actionLoading === category.id}
                      className={`px-3 py-1.5 rounded-none text-xs font-medium transition-colors ${
                        category.isActive 
                          ? 'bg-[--color-warning]/20 text-[--color-warning] hover:bg-[--color-warning]/30' 
                          : 'bg-[--color-success]/20 text-[--color-success] hover:bg-[--color-success]/30'
                      } disabled:opacity-50`}
                    >
                      {actionLoading === category.id ? '...' : category.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                    <button
                      onClick={() => handleDelete(category.id, category.name)}
                      disabled={actionLoading === category.id}
                      className="px-3 py-1.5 rounded-none text-xs font-medium bg-[--color-error]/20 text-[--color-error] hover:bg-[--color-error]/30 transition-colors disabled:opacity-50"
                    >
                      {actionLoading === category.id ? '...' : 'Borrar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
