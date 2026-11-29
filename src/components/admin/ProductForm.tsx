'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useFieldArray, Controller } from 'react-hook-form'
import Image from 'next/image'
import { createProduct, updateProduct } from '@/actions/product.actions'
import { MediaSelectorModal } from '@/components/admin/MediaSelectorModal'
import { ImageUpload } from '@/components/admin/ImageUpload'
import { toast } from 'sonner'

// ─── Constants ────────────────────────────────────────────────────────────────

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Única']

const COLORS = [
  { name: 'Negro', hex: '#000000' },
  { name: 'Blanco', hex: '#FFFFFF' },
  { name: 'Rojo', hex: '#EF4444' },
  { name: 'Azul', hex: '#3B82F6' },
  { name: 'Verde', hex: '#22C55E' },
  { name: 'Amarillo', hex: '#EAB308' },
  { name: 'Rosa', hex: '#EC4899' },
  { name: 'Morado', hex: '#A855F7' },
  { name: 'Naranja', hex: '#F97316' },
  { name: 'Gris', hex: '#6B7280' },
  { name: 'Beige', hex: '#D4C4B0' },
  { name: 'Marron', hex: '#92400E' },
]

const LABELS = [
  { value: '', label: 'Sin etiqueta' },
  { value: 'nuevo', label: 'NUEVO' },
  { value: 'oferta', label: 'OFERTA' },
  { value: 'agotandose', label: 'ULTIMAS UNIDADES' },
  { value: 'exclusivo', label: 'EXCLUSIVO' },
]

const STEPS = [
  { id: 1, label: 'BASICO' },
  { id: 2, label: 'DESCRIPCION' },
  { id: 3, label: 'IMAGENES' },
  { id: 4, label: 'PRECIO Y VARIANTES' },
  { id: 5, label: 'SEO' },
]

const MAX_GALLERY = 8
const DRAFT_KEY = 'osiiris_product_draft'

// ─── Tailwind helpers (brutalista, sin border-radius) ─────────────────────────

const INPUT_CLS =
  'w-full border border-zinc-300 focus:border-black focus:ring-0 focus:outline-none px-4 py-3 text-sm bg-white text-black'
const LABEL_CLS = 'block text-xs font-bold uppercase tracking-widest text-zinc-500 mb-1.5'
const BTN_PRIMARY =
  'bg-black text-white px-6 py-3 uppercase tracking-widest text-sm font-bold hover:bg-zinc-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const BTN_SECONDARY =
  'border border-black text-black px-6 py-3 uppercase tracking-widest text-sm font-bold hover:bg-black hover:text-white transition-colors disabled:opacity-50'
const BTN_DANGER =
  'border border-red-600 text-red-600 px-3 py-2 uppercase tracking-widest text-xs font-bold hover:bg-red-600 hover:text-white transition-colors'

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProductFormValues {
  name: string
  slug: string
  description: string
  mainImage: string
  imageUrls: string[]
  basePriceUSD: number
  categoryId: string
  tags: string
  isVisible: boolean
  isFeatured: boolean
  metaTitle: string
  metaDescription: string
  sizeGuideId?: string
  campaignId?: string
  label?: string
  baseStock: number
  availableSizes: string[]
  hasVariants: boolean
  variants: Array<{
    sku: string
    color: string
    colorHex?: string
    size: string
    stock: number
    priceModifier: number
    imageUrls: string[]
    isActive: boolean
  }>
}

interface Category {
  id: string
  name: string
  slug: string
}

interface SizeGuide {
  id: string
  name: string
}

interface Campaign {
  id: string
  name: string
  isActive: boolean
}

interface ProductFormProps {
  categories: Category[]
  sizeGuides?: SizeGuide[]
  campaigns?: Campaign[]
  initialData?: Omit<Partial<ProductFormValues>, 'tags'> & {
    id?: string
    tags?: string[] | string
  }
}

// ─── SEO semaphore ────────────────────────────────────────────────────────────

function SeoIndicator({ value, max }: { value: string; max: number }) {
  const len = value?.length ?? 0
  const pct = len / max
  const color =
    pct < 0.6
      ? 'text-red-600'
      : pct <= 1
      ? pct >= 0.8
        ? 'text-green-600'
        : 'text-yellow-500'
      : 'text-red-600'
  return (
    <span className={`text-xs font-bold ${color}`}>
      {len}/{max}
    </span>
  )
}

// ─── Step indicator ────────────────────────────────────────────────────────────

function StepBar({
  current,
  completed,
  onChange,
}: {
  current: number
  completed: Set<number>
  onChange: (step: number) => void
}) {
  return (
    <div className="flex border-b border-zinc-200 overflow-x-auto">
      {STEPS.map((step) => {
        const isActive = step.id === current
        const isDone = completed.has(step.id) && !isActive
        return (
          <button
            key={step.id}
            type="button"
            onClick={() => onChange(step.id)}
            className={`
              flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-4 text-xs font-bold uppercase tracking-widest
              border-r border-zinc-200 last:border-r-0 transition-colors
              ${isActive ? 'bg-black text-white' : isDone ? 'bg-white text-black border-b-2 border-b-black' : 'bg-white text-zinc-400 hover:bg-zinc-50'}
            `}
          >
            <span
              className={`
                flex items-center justify-center w-5 h-5 border text-[10px] font-bold shrink-0
                ${isActive ? 'border-white text-white' : isDone ? 'border-black text-black bg-transparent' : 'border-zinc-300 text-zinc-400'}
              `}
            >
              {isDone ? (
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                step.id
              )}
            </span>
            <span className="hidden sm:inline">{step.label}</span>
          </button>
        )
      })}
    </div>
  )
}

// ─── Toggle ───────────────────────────────────────────────────────────────────

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <div
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5 border transition-colors ${
          checked ? 'bg-black border-black' : 'bg-white border-zinc-300'
        }`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 bg-white border transition-all ${
            checked ? 'left-5 border-black' : 'left-0.5 border-zinc-300'
          }`}
        />
      </div>
      <span className="text-sm font-medium text-black">{label}</span>
    </label>
  )
}

// ─── Image slot ───────────────────────────────────────────────────────────────

function ImageSlot({
  url,
  index,
  isMain,
  onRemove,
  onSelectFromVault,
  onUpload,
}: {
  url?: string
  index: number
  isMain?: boolean
  onRemove?: () => void
  onSelectFromVault: () => void
  onUpload: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      if (e.dataTransfer.files[0]) onUpload(e.dataTransfer.files[0])
    },
    [onUpload]
  )

  if (url) {
    return (
      <div className={`relative ${isMain ? 'col-span-2 row-span-2' : ''}`}>
        <div className={`relative ${isMain ? 'aspect-[4/5]' : 'aspect-square'} border border-zinc-200 overflow-hidden bg-zinc-100`}>
          <Image
            src={url}
            alt={`Imagen ${index + 1}`}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
          {isMain && (
            <div className="absolute top-2 left-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest px-2 py-0.5">
              Principal
            </div>
          )}
        </div>
        <div className="flex gap-1 mt-1">
          <button
            type="button"
            onClick={onSelectFromVault}
            className="flex-1 text-[10px] font-bold uppercase tracking-widest border border-zinc-300 px-2 py-1 hover:border-black hover:bg-black hover:text-white transition-colors"
          >
            Cambiar
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="text-[10px] font-bold uppercase tracking-widest border border-red-600 text-red-600 px-2 py-1 hover:bg-red-600 hover:text-white transition-colors"
            >
              X
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={`${isMain ? 'col-span-2 row-span-2 aspect-[4/5]' : 'aspect-square'} border-2 border-dashed border-zinc-300 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-black hover:bg-zinc-50 transition-colors`}
      onClick={onSelectFromVault}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) onUpload(e.target.files[0])
        }}
      />
      <svg className="w-6 h-6 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
      </svg>
      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
        {isMain ? 'Principal' : `Imagen ${index + 1}`}
      </span>
    </div>
  )
}

// ─── Main form component ───────────────────────────────────────────────────────

export function ProductForm({
  categories,
  sizeGuides = [],
  campaigns = [],
  initialData,
}: ProductFormProps) {
  const router = useRouter()
  const isEditing = !!initialData?.id
  const initialHasVariants = (initialData?.variants?.length ?? 0) > 1

  const [currentStep, setCurrentStep] = useState(1)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(
    isEditing ? new Set([1, 2, 3, 4, 5]) : new Set()
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Media selector state
  const [showMedia, setShowMedia] = useState(false)
  const [mediaTarget, setMediaTarget] = useState<{ type: 'gallery'; index: number } | { type: 'variant'; index: number }>({
    type: 'gallery',
    index: 0,
  })

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors, dirtyFields },
  } = useForm<ProductFormValues>({
    defaultValues: {
      name: initialData?.name || '',
      slug: initialData?.slug || '',
      description: initialData?.description || '',
      mainImage: initialData?.mainImage || '',
      imageUrls: initialData?.imageUrls?.length
        ? initialData.imageUrls
        : initialData?.mainImage
        ? [initialData.mainImage]
        : [],
      basePriceUSD: initialData?.basePriceUSD || 0,
      categoryId: initialData?.categoryId || '',
      tags: Array.isArray(initialData?.tags)
        ? initialData.tags.join(', ')
        : initialData?.tags || '',
      isVisible: initialData?.isVisible ?? true,
      isFeatured: initialData?.isFeatured ?? false,
      metaTitle: initialData?.metaTitle || '',
      metaDescription: initialData?.metaDescription || '',
      sizeGuideId: initialData?.sizeGuideId || '',
      campaignId: initialData?.campaignId || '',
      label: initialData?.label || '',
      baseStock: initialData?.baseStock ?? 10,
      availableSizes: initialData?.availableSizes || ['Unica'],
      hasVariants: initialHasVariants,
      variants: initialData?.variants || [],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'variants' })

  const watchName = watch('name')
  const watchCategoryId = watch('categoryId')
  const watchSlug = watch('slug')
  const watchDescription = watch('description')
  const watchMetaTitle = watch('metaTitle')
  const watchMetaDescription = watch('metaDescription')
  const watchHasVariants = watch('hasVariants')
  const watchImageUrls = watch('imageUrls')
  const watchIsVisible = watch('isVisible')
  const watchIsFeatured = watch('isFeatured')

  // ─ Auto slug ─
  useEffect(() => {
    if (isEditing && watchSlug) return
    if (!watchName) return
    const productSlug = watchName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const category = categories.find((c) => c.id === watchCategoryId)
    const categorySlug = category?.slug || ''
    const fullSlug = categorySlug ? `${categorySlug}/${productSlug}` : productSlug
    setValue('slug', fullSlug)
  }, [watchName, watchCategoryId, categories, isEditing, watchSlug, setValue])

  // ─ Auto SEO fill ─
  useEffect(() => {
    if (!watchMetaTitle && watchName) setValue('metaTitle', watchName.slice(0, 60))
  }, [watchName, watchMetaTitle, setValue])

  useEffect(() => {
    if (!watchMetaDescription && watchDescription)
      setValue('metaDescription', watchDescription.slice(0, 160))
  }, [watchDescription, watchMetaDescription, setValue])

  // ─ Draft autosave ─
  const formValues = watch()
  useEffect(() => {
    if (isEditing) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(formValues))
    } catch {
      // ignore
    }
  }, [formValues, isEditing])

  // ─ Load draft on mount (new product only) ─
  useEffect(() => {
    if (isEditing) return
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return
      const draft = JSON.parse(raw) as Partial<ProductFormValues>
      if (draft.name) {
        const keys = Object.keys(draft) as (keyof ProductFormValues)[]
        keys.forEach((k) => {
          const v = draft[k]
          if (v !== undefined) setValue(k as keyof ProductFormValues, v as never)
        })
        toast.info('Borrador restaurado')
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ─ Step validation helpers ─
  const STEP_FIELDS: Record<number, (keyof ProductFormValues)[]> = {
    1: ['name', 'categoryId'],
    2: [],
    3: [],
    4: ['basePriceUSD'],
    5: [],
  }

  const goToStep = async (step: number) => {
    if (step > currentStep) {
      const fields = STEP_FIELDS[currentStep]
      if (fields.length) {
        const valid = await trigger(fields)
        if (!valid) {
          toast.error('Completa los campos requeridos antes de continuar')
          return
        }
      }
      setCompletedSteps((prev) => new Set([...prev, currentStep]))
    }
    setCurrentStep(step)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const nextStep = () => goToStep(currentStep + 1)
  const prevStep = () => setCurrentStep((s) => Math.max(1, s - 1))

  // ─ Media selector ─
  const openMedia = (type: 'gallery' | 'variant', index: number) => {
    setMediaTarget({ type, index } as typeof mediaTarget)
    setShowMedia(true)
  }

  const handleMediaSelect = (url: string) => {
    if (mediaTarget.type === 'gallery') {
      const currentUrls = watch('imageUrls') || []
      if (mediaTarget.index < currentUrls.length) {
        const updated = [...currentUrls]
        updated[mediaTarget.index] = url
        setValue('imageUrls', updated)
        setValue('mainImage', updated[0] || '')
      } else {
        const updated = [...currentUrls, url]
        setValue('imageUrls', updated.slice(0, MAX_GALLERY))
        setValue('mainImage', updated[0] || '')
      }
    } else if (mediaTarget.type === 'variant') {
      setValue(`variants.${mediaTarget.index}.imageUrls`, [url])
    }
  }

  // ─ Image upload helper ─
  const uploadImageFile = async (file: File, targetIndex: number) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Solo se permiten imagenes')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('La imagen debe ser menor a 5MB')
      return
    }
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('folder', 'products/gallery')
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      if (!res.ok) throw new Error('Error al subir')
      const blob = await res.json()
      const currentUrls = watch('imageUrls') || []
      if (targetIndex < currentUrls.length) {
        const updated = [...currentUrls]
        updated[targetIndex] = blob.url
        setValue('imageUrls', updated)
      } else {
        const updated = [...currentUrls, blob.url].slice(0, MAX_GALLERY)
        setValue('imageUrls', updated)
        setValue('mainImage', updated[0] || '')
      }
      toast.success('Imagen subida')
    } catch {
      toast.error('Error al subir la imagen')
    }
  }

  // ─ Submit ─
  const onSubmit = async (data: ProductFormValues) => {
    setIsSubmitting(true)
    try {
      const tagsArray = data.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

      let variants = data.variants || []
      if (!data.hasVariants) {
        variants = [
          {
            sku: `${data.slug?.replace(/\//g, '-') || 'PROD'}-UNICA`.toUpperCase(),
            color: 'Default',
            colorHex: undefined,
            size: 'Unica',
            stock: data.baseStock || 0,
            priceModifier: 0,
            imageUrls: [],
            isActive: true,
          },
        ]
      }

      const formattedData = {
        name: data.name,
        slug: data.slug,
        description: data.description,
        mainImage: data.mainImage || data.imageUrls[0] || '',
        imageUrls: data.imageUrls,
        basePriceUSD: data.basePriceUSD,
        categoryId: data.categoryId,
        tags: tagsArray,
        isVisible: data.isVisible,
        isFeatured: data.isFeatured,
        metaTitle: data.metaTitle || data.name.slice(0, 60),
        metaDescription: data.metaDescription || data.description?.slice(0, 160) || '',
        variants,
      }

      const result = isEditing
        ? await updateProduct({ id: initialData!.id!, ...formattedData })
        : await createProduct(formattedData)

      if (result.success) {
        localStorage.removeItem(DRAFT_KEY)
        toast.success(isEditing ? 'Producto actualizado' : 'Producto creado exitosamente')
        router.push('/admin/products')
        router.refresh()
      } else {
        toast.error(result.error || 'Error al guardar')
      }
    } catch {
      toast.error('Error inesperado')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ─ Steps dirty indicators ─
  const stepHasChanges = (step: number) => {
    if (!isEditing) return false
    const map: Record<number, (keyof ProductFormValues)[]> = {
      1: ['name', 'slug', 'categoryId', 'label', 'campaignId', 'isVisible', 'isFeatured'],
      2: ['description', 'sizeGuideId'],
      3: ['imageUrls', 'mainImage'],
      4: ['basePriceUSD', 'baseStock', 'availableSizes', 'hasVariants', 'variants'],
      5: ['metaTitle', 'metaDescription', 'tags'],
    }
    return map[step]?.some((f) => dirtyFields[f]) ?? false
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white border border-zinc-200">

        {/* Page header */}
        <div className="border-b border-zinc-200 px-6 py-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
              {isEditing ? 'Editar producto' : 'Nuevo producto'}
            </p>
            <h1 className="text-2xl font-black uppercase tracking-tight text-black mt-0.5" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
              {watchName || 'Sin nombre'}
            </h1>
          </div>
          {isEditing && (
            <div className="text-xs text-zinc-500 uppercase tracking-widest">
              ID: {initialData?.id?.slice(0, 8)}...
            </div>
          )}
        </div>

        {/* Step bar */}
        <StepBar
          current={currentStep}
          completed={completedSteps}
          onChange={(s) => {
            if (s < currentStep || completedSteps.has(s - 1) || s === 1) {
              setCurrentStep(s)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
          }}
        />

        {/* Step body */}
        <div className="p-6 md:p-8 min-h-[400px]">

          {/* ════════════════════════════════════════════════════════
              PASO 1 — INFORMACION BASICA
          ════════════════════════════════════════════════════════ */}
          {currentStep === 1 && (
            <div className="space-y-6 max-w-2xl">
              {stepHasChanges(1) && (
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                  Este paso tiene cambios sin guardar
                </div>
              )}

              {/* Nombre */}
              <div>
                <label className={LABEL_CLS}>Nombre del producto *</label>
                <input
                  {...register('name', { required: 'El nombre es requerido' })}
                  placeholder="Ej: Vestido Midi Floral"
                  className={`${INPUT_CLS} text-lg font-semibold`}
                />
                {errors.name && (
                  <p className="mt-1 text-xs font-bold text-red-600 uppercase tracking-widest">{errors.name.message}</p>
                )}
              </div>

              {/* Slug */}
              <div>
                <label className={LABEL_CLS}>Slug (URL)</label>
                <input
                  {...register('slug')}
                  placeholder="categoria/nombre-producto"
                  className={`${INPUT_CLS} font-mono text-sm`}
                />
                <p className="mt-1 text-[11px] text-zinc-400 uppercase tracking-widest">
                  Se genera automaticamente desde el nombre y la categoria
                </p>
              </div>

              {/* Categoria */}
              <div>
                <label className={LABEL_CLS}>Categoria *</label>
                <select
                  {...register('categoryId', { required: 'La categoria es requerida' })}
                  className={INPUT_CLS}
                >
                  <option value="">Seleccionar categoria...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
                {errors.categoryId && (
                  <p className="mt-1 text-xs font-bold text-red-600 uppercase tracking-widest">{errors.categoryId.message}</p>
                )}
              </div>

              {/* Etiqueta */}
              <div>
                <label className={LABEL_CLS}>Etiqueta</label>
                <select {...register('label')} className={INPUT_CLS}>
                  {LABELS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>

              {/* Campana */}
              {campaigns.length > 0 && (
                <div>
                  <label className={LABEL_CLS}>Campana / Descuento</label>
                  <select {...register('campaignId')} className={INPUT_CLS}>
                    <option value="">Sin campana</option>
                    {campaigns
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </select>
                </div>
              )}

              {/* Toggles */}
              <div className="flex flex-col gap-4 pt-2">
                <Toggle
                  checked={watchIsVisible}
                  onChange={(v) => setValue('isVisible', v)}
                  label="Visible en tienda"
                />
                <Toggle
                  checked={watchIsFeatured}
                  onChange={(v) => setValue('isFeatured', v)}
                  label="Producto destacado"
                />
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════
              PASO 2 — DESCRIPCION
          ════════════════════════════════════════════════════════ */}
          {currentStep === 2 && (
            <div className="space-y-6 max-w-2xl">
              {stepHasChanges(2) && (
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                  Este paso tiene cambios sin guardar
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={LABEL_CLS.replace('mb-1.5', '')}>Descripcion del producto</label>
                  <span className="text-xs text-zinc-400">{watchDescription?.length ?? 0} caracteres</span>
                </div>
                <textarea
                  {...register('description')}
                  rows={10}
                  placeholder="Describe el producto en detalle: materiales, corte, instrucciones de cuidado..."
                  className={`${INPUT_CLS} resize-y`}
                />
              </div>

              {/* Guia de tallas */}
              {sizeGuides.length > 0 && (
                <div>
                  <label className={LABEL_CLS}>Guia de tallas</label>
                  <select {...register('sizeGuideId')} className={INPUT_CLS}>
                    <option value="">Sin guia de tallas</option>
                    {sizeGuides.map((sg) => (
                      <option key={sg.id} value={sg.id}>{sg.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════
              PASO 3 — IMAGENES
          ════════════════════════════════════════════════════════ */}
          {currentStep === 3 && (
            <div className="space-y-6">
              {stepHasChanges(3) && (
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                  Este paso tiene cambios sin guardar
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className={LABEL_CLS}>Imagenes del producto</p>
                    <p className="text-xs text-zinc-500">
                      La primera imagen es la principal. Maximo {MAX_GALLERY} imagenes.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase tracking-widest ${watchImageUrls.length < 3 ? 'text-amber-600' : 'text-green-600'}`}>
                      {watchImageUrls.length}/{MAX_GALLERY}
                    </span>
                  </div>
                </div>

                {watchImageUrls.length < 3 && (
                  <div className="mb-4 text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                    Faltan {3 - watchImageUrls.length} imagen{3 - watchImageUrls.length !== 1 ? 'es' : ''} para el minimo recomendado de 3
                  </div>
                )}

                {/* Grid principal + adicionales */}
                <Controller
                  name="imageUrls"
                  control={control}
                  render={({ field }) => (
                    <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                      {/* Imagen principal (slot 0, ocupa 2x2) */}
                      <ImageSlot
                        url={field.value[0]}
                        index={0}
                        isMain
                        onRemove={
                          field.value.length > 0
                            ? () => {
                                const updated = field.value.filter((_, i) => i !== 0)
                                field.onChange(updated)
                                setValue('mainImage', updated[0] || '')
                              }
                            : undefined
                        }
                        onSelectFromVault={() => openMedia('gallery', 0)}
                        onUpload={(file) => uploadImageFile(file, 0)}
                      />

                      {/* Slots adicionales */}
                      {Array.from({ length: MAX_GALLERY - 1 }).map((_, i) => {
                        const realIndex = i + 1
                        return (
                          <ImageSlot
                            key={realIndex}
                            url={field.value[realIndex]}
                            index={realIndex}
                            onRemove={
                              field.value[realIndex]
                                ? () => {
                                    const updated = field.value.filter((_, idx) => idx !== realIndex)
                                    field.onChange(updated)
                                    setValue('mainImage', updated[0] || '')
                                  }
                                : undefined
                            }
                            onSelectFromVault={() => openMedia('gallery', realIndex)}
                            onUpload={(file) => uploadImageFile(file, realIndex)}
                          />
                        )
                      })}
                    </div>
                  )}
                />
              </div>

              {/* Upload directo de nueva imagen */}
              <div>
                <p className={LABEL_CLS}>Subir nueva imagen directamente</p>
                <ImageUpload
                  value=""
                  onChange={(url) => {
                    const current = watch('imageUrls') || []
                    if (current.length >= MAX_GALLERY) {
                      toast.error(`Maximo ${MAX_GALLERY} imagenes`)
                      return
                    }
                    const updated = [...current, url].slice(0, MAX_GALLERY)
                    setValue('imageUrls', updated)
                    setValue('mainImage', updated[0] || '')
                  }}
                  folder="products/gallery"
                  compact
                />
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════
              PASO 4 — PRECIO Y VARIANTES
          ════════════════════════════════════════════════════════ */}
          {currentStep === 4 && (
            <div className="space-y-8">
              {stepHasChanges(4) && (
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                  Este paso tiene cambios sin guardar
                </div>
              )}

              {/* Precio base */}
              <div className="max-w-xs">
                <label className={LABEL_CLS}>Precio base (USD) *</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span>
                  <input
                    {...register('basePriceUSD', {
                      required: 'El precio es requerido',
                      min: { value: 0.01, message: 'El precio debe ser mayor a 0' },
                    })}
                    type="number"
                    step="0.01"
                    placeholder="29.99"
                    className={`${INPUT_CLS} pl-8`}
                  />
                </div>
                {errors.basePriceUSD && (
                  <p className="mt-1 text-xs font-bold text-red-600 uppercase tracking-widest">{errors.basePriceUSD.message}</p>
                )}
              </div>

              {/* Toggle modo variantes */}
              <div className="border border-zinc-200 p-4">
                <Controller
                  name="hasVariants"
                  control={control}
                  render={({ field }) => (
                    <Toggle
                      checked={field.value}
                      onChange={field.onChange}
                      label="Producto con variantes avanzadas (colores, precios diferentes por variante)"
                    />
                  )}
                />
              </div>

              {/* ─ MODO SIMPLE ─ */}
              {!watchHasVariants && (
                <div className="space-y-4 max-w-sm">
                  <div>
                    <label className={LABEL_CLS}>Stock general</label>
                    <input
                      {...register('baseStock')}
                      type="number"
                      min="0"
                      placeholder="10"
                      className={INPUT_CLS}
                    />
                    <p className="mt-1 text-[11px] text-zinc-400 uppercase tracking-widest">
                      Se creara una variante unica con este stock
                    </p>
                  </div>

                  <div>
                    <label className={LABEL_CLS}>Tallas disponibles</label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {SIZES.map((size) => {
                        const sizes = watch('availableSizes') || []
                        const isSelected = sizes.includes(size)
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              const current = watch('availableSizes') || []
                              const updated = isSelected
                                ? current.filter((s) => s !== size)
                                : [...current, size]
                              setValue('availableSizes', updated)
                            }}
                            className={`px-4 py-2 text-xs font-bold uppercase tracking-widest border transition-colors ${
                              isSelected
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-zinc-500 border-zinc-300 hover:border-black hover:text-black'
                            }`}
                          >
                            {size}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ─ MODO VARIANTES ─ */}
              {watchHasVariants && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-zinc-500 uppercase tracking-widest">
                      {fields.length} variante{fields.length !== 1 ? 's' : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        append({
                          sku: '',
                          color: '',
                          colorHex: '',
                          size: '',
                          stock: 0,
                          priceModifier: 0,
                          imageUrls: [],
                          isActive: true,
                        })
                      }
                      className={BTN_SECONDARY}
                    >
                      + Agregar variante
                    </button>
                  </div>

                  {fields.length === 0 && (
                    <div className="border-2 border-dashed border-zinc-300 py-12 text-center">
                      <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                        Haz clic en &ldquo;Agregar variante&rdquo; para comenzar
                      </p>
                    </div>
                  )}

                  {/* Tabla de variantes */}
                  {fields.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="bg-black text-white">
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">#</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">SKU</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Color</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Talla</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Stock</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Precio +/-</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Imagen</th>
                            <th className="text-left text-[10px] font-bold uppercase tracking-widest px-3 py-2">Activa</th>
                            <th className="px-3 py-2"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {fields.map((field, index) => {
                            const variantColor = watch(`variants.${index}.color`)
                            const colorData = COLORS.find((c) => c.name === variantColor)
                            const variantImage = watch(`variants.${index}.imageUrls`)?.[0]
                            return (
                              <tr key={field.id} className="border-b border-zinc-200 hover:bg-zinc-50">
                                <td className="px-3 py-3 text-xs font-bold text-zinc-400">{index + 1}</td>
                                <td className="px-3 py-2">
                                  <input
                                    {...register(`variants.${index}.sku`)}
                                    placeholder="DC-001-M"
                                    className="w-28 border border-zinc-200 focus:border-black focus:outline-none px-2 py-1.5 text-xs font-mono"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex items-center gap-1.5">
                                    {colorData && (
                                      <span
                                        className="w-4 h-4 border border-zinc-200 shrink-0"
                                        style={{ backgroundColor: colorData.hex }}
                                      />
                                    )}
                                    <select
                                      {...register(`variants.${index}.color`)}
                                      onChange={(e) => {
                                        const color = COLORS.find((c) => c.name === e.target.value)
                                        if (color) setValue(`variants.${index}.colorHex`, color.hex)
                                        setValue(`variants.${index}.color`, e.target.value)
                                      }}
                                      className="border border-zinc-200 focus:border-black focus:outline-none px-2 py-1.5 text-xs"
                                    >
                                      <option value="">--</option>
                                      {COLORS.map((c) => (
                                        <option key={c.name} value={c.name}>{c.name}</option>
                                      ))}
                                    </select>
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <select
                                    {...register(`variants.${index}.size`)}
                                    className="border border-zinc-200 focus:border-black focus:outline-none px-2 py-1.5 text-xs"
                                  >
                                    <option value="">--</option>
                                    {SIZES.map((s) => (
                                      <option key={s} value={s}>{s}</option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    {...register(`variants.${index}.stock`)}
                                    type="number"
                                    min="0"
                                    className="w-16 border border-zinc-200 focus:border-black focus:outline-none px-2 py-1.5 text-xs text-center"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    {...register(`variants.${index}.priceModifier`)}
                                    type="number"
                                    step="0.01"
                                    placeholder="0.00"
                                    className="w-20 border border-zinc-200 focus:border-black focus:outline-none px-2 py-1.5 text-xs text-right"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex items-center gap-1">
                                    {variantImage ? (
                                      <div className="relative w-8 h-8 border border-zinc-200 overflow-hidden">
                                        <Image
                                          src={variantImage}
                                          alt="variante"
                                          fill
                                          className="object-cover"
                                          sizes="32px"
                                        />
                                      </div>
                                    ) : (
                                      <div className="w-8 h-8 border border-dashed border-zinc-300 flex items-center justify-center">
                                        <span className="text-[8px] text-zinc-400">IMG</span>
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openMedia('variant', index)}
                                      className="text-[9px] font-bold uppercase tracking-widest border border-zinc-200 px-1.5 py-1 hover:border-black transition-colors"
                                    >
                                      +
                                    </button>
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <Controller
                                    name={`variants.${index}.isActive`}
                                    control={control}
                                    render={({ field: f }) => (
                                      <input
                                        type="checkbox"
                                        checked={f.value}
                                        onChange={f.onChange}
                                        className="w-4 h-4 accent-black cursor-pointer"
                                      />
                                    )}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <button
                                    type="button"
                                    onClick={() => remove(index)}
                                    className={BTN_DANGER}
                                  >
                                    X
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════
              PASO 5 — SEO
          ════════════════════════════════════════════════════════ */}
          {currentStep === 5 && (
            <div className="space-y-6 max-w-2xl">
              {stepHasChanges(5) && (
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-3 py-2">
                  Este paso tiene cambios sin guardar
                </div>
              )}

              {/* Meta titulo */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={LABEL_CLS.replace('mb-1.5', '')}>Meta titulo</label>
                  <SeoIndicator value={watchMetaTitle} max={60} />
                </div>
                <input
                  {...register('metaTitle')}
                  maxLength={70}
                  placeholder="Titulo para buscadores (optimo: 50-60 caracteres)"
                  className={INPUT_CLS}
                />
                <div className="mt-1.5 h-1 bg-zinc-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      (watchMetaTitle?.length ?? 0) > 60
                        ? 'bg-red-600'
                        : (watchMetaTitle?.length ?? 0) >= 50
                        ? 'bg-green-600'
                        : (watchMetaTitle?.length ?? 0) >= 30
                        ? 'bg-yellow-500'
                        : 'bg-zinc-300'
                    }`}
                    style={{ width: `${Math.min(100, ((watchMetaTitle?.length ?? 0) / 60) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Meta descripcion */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={LABEL_CLS.replace('mb-1.5', '')}>Meta descripcion</label>
                  <SeoIndicator value={watchMetaDescription} max={160} />
                </div>
                <textarea
                  {...register('metaDescription')}
                  rows={3}
                  maxLength={180}
                  placeholder="Descripcion para buscadores (optimo: 140-160 caracteres)"
                  className={`${INPUT_CLS} resize-none`}
                />
                <div className="mt-1.5 h-1 bg-zinc-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      (watchMetaDescription?.length ?? 0) > 160
                        ? 'bg-red-600'
                        : (watchMetaDescription?.length ?? 0) >= 140
                        ? 'bg-green-600'
                        : (watchMetaDescription?.length ?? 0) >= 80
                        ? 'bg-yellow-500'
                        : 'bg-zinc-300'
                    }`}
                    style={{ width: `${Math.min(100, ((watchMetaDescription?.length ?? 0) / 160) * 100)}%` }}
                  />
                </div>
              </div>

              {/* SERP preview */}
              <div>
                <label className={LABEL_CLS}>Preview en Google</label>
                <div className="border border-zinc-200 p-4 bg-white">
                  <p className="text-[#1a0dab] text-lg leading-tight hover:underline cursor-pointer font-normal" style={{ fontFamily: 'Arial, sans-serif' }}>
                    {watchMetaTitle || watchName || 'Titulo del producto'}
                  </p>
                  <p className="text-[#006621] text-xs mt-0.5" style={{ fontFamily: 'Arial, sans-serif' }}>
                    https://osiiris.com/productos/{watch('slug') || 'slug'}
                  </p>
                  <p className="text-[#545454] text-sm mt-1 leading-relaxed" style={{ fontFamily: 'Arial, sans-serif' }}>
                    {watchMetaDescription || watchDescription?.slice(0, 160) || 'Descripcion del producto...'}
                  </p>
                </div>
              </div>

              {/* Tags/Keywords */}
              <div>
                <label className={LABEL_CLS}>Tags / Keywords</label>
                <input
                  {...register('tags')}
                  placeholder="verano, casual, elegante, vestido (separados por coma)"
                  className={INPUT_CLS}
                />
                <p className="mt-1 text-[11px] text-zinc-400 uppercase tracking-widest">
                  Separar con comas. Usados para busqueda interna y SEO.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ─ Navigation footer ─ */}
        <div className="border-t border-zinc-200 px-6 py-4 flex items-center justify-between bg-zinc-50">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-black transition-colors"
            >
              Cancelar
            </button>
            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(DRAFT_KEY)
                  toast.success('Borrador eliminado')
                }}
                className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-red-600 transition-colors"
              >
                Borrar borrador
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={prevStep}
                className={BTN_SECONDARY}
                disabled={isSubmitting}
              >
                Anterior
              </button>
            )}

            {currentStep < STEPS.length ? (
              <button
                type="button"
                onClick={nextStep}
                className={BTN_PRIMARY}
                disabled={isSubmitting}
              >
                Siguiente
              </button>
            ) : (
              <button
                type="submit"
                className={BTN_PRIMARY}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Guardando...
                  </span>
                ) : isEditing ? (
                  'Actualizar producto'
                ) : (
                  'Crear producto'
                )}
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Media selector modal */}
      <MediaSelectorModal
        isOpen={showMedia}
        onClose={() => setShowMedia(false)}
        onSelect={handleMediaSelect}
      />
    </>
  )
}
