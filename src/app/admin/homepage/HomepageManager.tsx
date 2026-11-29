'use client'

import { useState, useTransition } from 'react'
import Image from 'next/image'
import {
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  GripVertical,
  Eye,
  EyeOff,
  ImageIcon,
  X,
  Save,
  ExternalLink,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  saveHomeSection,
  updateHomeSections,
  deleteHomeSection,
} from '@/actions/homepage.actions'
import MediaPickerModal from '@/components/admin/MediaPickerModal'

// ─── Types ────────────────────────────────────────────────────────────────────

interface HomeSectionData {
  id: string
  name: string
  type: string
  enabled: boolean
  sortOrder: number
  config: unknown
}

interface CarouselImage {
  id: string
  url: string
  alt: string
  order: number
  linkUrl?: string
  linkText?: string
}

interface EditorialItem {
  id: string
  imageUrl: string
  alt?: string
  linkUrl?: string
  linkText?: string
  isExternal?: boolean
}

type SectionType =
  | 'hero_banner'
  | 'carousel_fullbleed'
  | 'editorial_grid'
  | 'category_grid'
  | 'product_slider'
  | 'catalog_cover'
  | 'clickable_media'

const TYPE_LABELS: Record<SectionType, string> = {
  hero_banner: 'Hero Banner',
  carousel_fullbleed: 'Carrusel',
  editorial_grid: 'Grid Editorial',
  category_grid: 'Categorías',
  product_slider: 'Productos',
  catalog_cover: 'Portada',
  clickable_media: 'Banner',
}

const TYPE_COLORS: Record<SectionType, string> = {
  hero_banner: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  carousel_fullbleed: 'bg-blue-50 text-blue-700 border-blue-200',
  editorial_grid: 'bg-purple-50 text-purple-700 border-purple-200',
  category_grid: 'bg-green-50 text-green-700 border-green-200',
  product_slider: 'bg-orange-50 text-orange-700 border-orange-200',
  catalog_cover: 'bg-pink-50 text-pink-700 border-pink-200',
  clickable_media: 'bg-yellow-50 text-yellow-700 border-yellow-200',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function cfg<T = Record<string, unknown>>(section: HomeSectionData): T {
  return (section.config ?? {}) as T
}

function nanoid(): string {
  return Math.random().toString(36).slice(2, 10)
}

// ─── Sub-editors ──────────────────────────────────────────────────────────────

function MediaThumb({ url, onClear }: { url: string; onClear: () => void }) {
  return (
    <div className="relative w-full aspect-video bg-black/5 border border-black/10 overflow-hidden group">
      <Image src={url} alt="" fill className="object-cover" />
      <button
        onClick={onClear}
        className="absolute top-1 right-1 w-6 h-6 bg-black text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <X size={12} />
      </button>
    </div>
  )
}

function MediaSelectBtn({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 border border-dashed border-black/20 px-4 py-3 text-xs uppercase tracking-widest text-black/50 hover:border-black hover:text-black transition-colors w-full justify-center"
    >
      <ImageIcon size={14} />
      {label || 'Seleccionar imagen'}
    </button>
  )
}

// ─── Carousel Editor ──────────────────────────────────────────────────────────

function CarouselEditor({
  images,
  onChange,
  onOpenPicker,
}: {
  images: CarouselImage[]
  onChange: (imgs: CarouselImage[]) => void
  onOpenPicker: (cb: (url: string) => void) => void
}) {
  const add = () => {
    onOpenPicker((url) => {
      onChange([...images, { id: nanoid(), url, alt: '', order: images.length, linkUrl: '', linkText: '' }])
    })
  }

  const remove = (id: string) => onChange(images.filter((img) => img.id !== id))

  const move = (id: string, dir: -1 | 1) => {
    const idx = images.findIndex((img) => img.id === id)
    if (idx < 0) return
    const next = idx + dir
    if (next < 0 || next >= images.length) return
    const arr = [...images]
    ;[arr[idx], arr[next]] = [arr[next], arr[idx]]
    onChange(arr.map((img, i) => ({ ...img, order: i })))
  }

  const update = (id: string, patch: Partial<CarouselImage>) => {
    onChange(images.map((img) => (img.id === id ? { ...img, ...patch } : img)))
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-black/50 uppercase tracking-widest">
        {images.length} imagen{images.length !== 1 ? 'es' : ''} — se muestran en el orden de la lista
      </p>

      {images.map((img, idx) => (
        <div key={img.id} className="border border-black/10 p-4 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <GripVertical size={14} className="text-black/30" />
            <span className="text-xs font-bold uppercase tracking-widest text-black/40 flex-1">
              Slide {idx + 1}
            </span>
            <button onClick={() => move(img.id, -1)} disabled={idx === 0} className="p-1 disabled:opacity-20 hover:text-black transition-colors">
              <ChevronUp size={14} />
            </button>
            <button onClick={() => move(img.id, 1)} disabled={idx === images.length - 1} className="p-1 disabled:opacity-20 hover:text-black transition-colors">
              <ChevronDown size={14} />
            </button>
            <button onClick={() => remove(img.id)} className="p-1 text-black/30 hover:text-red-600 transition-colors">
              <Trash2 size={14} />
            </button>
          </div>

          {img.url ? (
            <MediaThumb url={img.url} onClear={() => update(img.id, { url: '' })} />
          ) : (
            <MediaSelectBtn onClick={() => onOpenPicker((url) => update(img.id, { url }))} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">URL de destino</label>
              <input
                value={img.linkUrl || ''}
                onChange={(e) => update(img.id, { linkUrl: e.target.value })}
                placeholder="/catalogo"
                className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto CTA</label>
              <input
                value={img.linkText || ''}
                onChange={(e) => update(img.id, { linkText: e.target.value })}
                placeholder="VER COLECCIÓN"
                className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
            </div>
          </div>
        </div>
      ))}

      <MediaSelectBtn onClick={add} label="Agregar imagen al carrusel" />
    </div>
  )
}

// ─── Editorial Grid Editor ────────────────────────────────────────────────────

function EditorialGridEditor({
  layout,
  items,
  onChangeLayout,
  onChangeItems,
  onOpenPicker,
}: {
  layout: 'symmetric' | 'asymmetric'
  items: EditorialItem[]
  onChangeLayout: (l: 'symmetric' | 'asymmetric') => void
  onChangeItems: (items: EditorialItem[]) => void
  onOpenPicker: (cb: (url: string) => void) => void
}) {
  const maxItems = layout === 'symmetric' ? 2 : 3

  const add = () => {
    if (items.length >= maxItems) return
    onOpenPicker((url) => {
      onChangeItems([...items, { id: nanoid(), imageUrl: url, alt: '', linkUrl: '', linkText: '' }])
    })
  }

  const remove = (id: string) => onChangeItems(items.filter((it) => it.id !== id))

  const update = (id: string, patch: Partial<EditorialItem>) => {
    onChangeItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  return (
    <div className="space-y-4">
      {/* Layout selector */}
      <div>
        <p className="text-[10px] uppercase tracking-widest text-black/40 mb-2">Layout</p>
        <div className="flex gap-px">
          {(['symmetric', 'asymmetric'] as const).map((l) => (
            <button
              key={l}
              onClick={() => onChangeLayout(l)}
              className={`flex-1 py-2.5 text-xs uppercase tracking-widest border transition-colors ${
                layout === l ? 'bg-black text-white border-black' : 'bg-white text-black/50 border-black/10 hover:border-black hover:text-black'
              }`}
            >
              {l === 'symmetric' ? '50 / 50' : '66 / 33 Asimétrico'}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-black/30 mt-1.5 uppercase tracking-wide">
          {layout === 'symmetric' ? 'Máx. 2 imágenes iguales' : 'Imagen grande + 2 apiladas (máx. 3)'}
        </p>
      </div>

      {/* Items */}
      {items.map((item, idx) => (
        <div key={item.id} className="border border-black/10 p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-widest text-black/40 flex-1">
              {layout === 'asymmetric' && idx === 0 ? 'Imagen Principal (Grande)' : `Imagen ${idx + 1}`}
            </span>
            <button onClick={() => remove(item.id)} className="p-1 text-black/30 hover:text-red-600 transition-colors">
              <Trash2 size={14} />
            </button>
          </div>

          {item.imageUrl ? (
            <MediaThumb url={item.imageUrl} onClear={() => update(item.id, { imageUrl: '' })} />
          ) : (
            <MediaSelectBtn onClick={() => onOpenPicker((url) => update(item.id, { imageUrl: url }))} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">URL de destino</label>
              <input
                value={item.linkUrl || ''}
                onChange={(e) => update(item.id, { linkUrl: e.target.value })}
                placeholder="/catalogo"
                className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto hover</label>
              <input
                value={item.linkText || ''}
                onChange={(e) => update(item.id, { linkText: e.target.value })}
                placeholder="VER COLECCIÓN"
                className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={item.isExternal || false}
              onChange={(e) => update(item.id, { isExternal: e.target.checked })}
              className="w-3 h-3"
            />
            <span className="text-[10px] uppercase tracking-widest text-black/50 flex items-center gap-1">
              <ExternalLink size={10} /> Enlace externo (abre nueva pestaña)
            </span>
          </label>
        </div>
      ))}

      {items.length < maxItems && (
        <MediaSelectBtn onClick={add} label={`Agregar imagen (${items.length}/${maxItems})`} />
      )}
    </div>
  )
}

// ─── Simple Text Editor ───────────────────────────────────────────────────────

function SimpleTitleEditor({ title, onChange }: { title: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Título de sección</label>
      <input
        value={title}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ej: Novedades"
        className="w-full border border-black/10 px-3 py-2.5 text-sm focus:outline-none focus:border-black"
      />
    </div>
  )
}

// ─── Cover Editor ─────────────────────────────────────────────────────────────

function CoverEditor({
  imageUrl,
  alt,
  onChangeImage,
  onChangeAlt,
  onOpenPicker,
}: {
  imageUrl: string
  alt: string
  onChangeImage: (url: string) => void
  onChangeAlt: (alt: string) => void
  onOpenPicker: (cb: (url: string) => void) => void
}) {
  return (
    <div className="space-y-3">
      {imageUrl ? (
        <MediaThumb url={imageUrl} onClear={() => onChangeImage('')} />
      ) : (
        <MediaSelectBtn onClick={() => onOpenPicker(onChangeImage)} />
      )}
      <div>
        <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto alternativo (SEO)</label>
        <input
          value={alt}
          onChange={(e) => onChangeAlt(e.target.value)}
          placeholder="Portada temporada primavera"
          className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
        />
      </div>
    </div>
  )
}

// ─── Clickable Media Editor ───────────────────────────────────────────────────

function ClickableMediaEditor({
  mediaUrl,
  alt,
  linkUrl,
  isExternal,
  ctaText,
  onChange,
  onOpenPicker,
}: {
  mediaUrl: string
  alt: string
  linkUrl: string
  isExternal: boolean
  ctaText: string
  onChange: (patch: Record<string, unknown>) => void
  onOpenPicker: (cb: (url: string) => void) => void
}) {
  return (
    <div className="space-y-3">
      {mediaUrl ? (
        <MediaThumb url={mediaUrl} onClear={() => onChange({ mediaUrl: '' })} />
      ) : (
        <MediaSelectBtn onClick={() => onOpenPicker((url) => onChange({ mediaUrl: url }))} />
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">URL de destino</label>
          <input
            value={linkUrl}
            onChange={(e) => onChange({ mediaLinkUrl: e.target.value })}
            placeholder="/catalogo"
            className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto CTA</label>
          <input
            value={ctaText}
            onChange={(e) => onChange({ mediaCta: e.target.value })}
            placeholder="VER COLECCIÓN"
            className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
          />
        </div>
      </div>

      <div>
        <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto alternativo (SEO)</label>
        <input
          value={alt}
          onChange={(e) => onChange({ mediaAlt: e.target.value })}
          placeholder="Banner promocional"
          className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
        />
      </div>

      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={isExternal}
          onChange={(e) => onChange({ mediaIsExternal: e.target.checked })}
          className="w-3 h-3"
        />
        <span className="text-[10px] uppercase tracking-widest text-black/50 flex items-center gap-1">
          <ExternalLink size={10} /> Enlace externo
        </span>
      </label>
    </div>
  )
}

// ─── Add Section Modal ────────────────────────────────────────────────────────

const ADD_TYPES: { type: SectionType; label: string; desc: string }[] = [
  { type: 'hero_banner', label: 'Hero Banner', desc: 'Imagen a pantalla completa con CTA on-hover' },
  { type: 'carousel_fullbleed', label: 'Carrusel Hero', desc: 'Marquee infinito de imágenes a pantalla completa' },
  { type: 'editorial_grid', label: 'Grid Editorial', desc: 'Dos imágenes lado a lado o layout asimétrico' },
  { type: 'category_grid', label: 'Grid de Categorías', desc: 'Muestra todas las categorías activas' },
  { type: 'product_slider', label: 'Grid de Productos', desc: 'Productos destacados con paginación' },
  { type: 'catalog_cover', label: 'Portada Catálogo', desc: 'Imagen panorámica 21:9' },
  { type: 'clickable_media', label: 'Banner Clickeable', desc: 'Imagen ancho completo con link y CTA' },
]

function AddSectionModal({
  open,
  onClose,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  onAdd: (type: SectionType, name: string) => void
}) {
  const [selected, setSelected] = useState<SectionType | null>(null)
  const [name, setName] = useState('')

  if (!open) return null

  const handleAdd = () => {
    if (!selected) return
    onAdd(selected, name || TYPE_LABELS[selected])
    setSelected(null)
    setName('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={onClose}>
      <div className="bg-white border border-black/10 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/10">
          <h3 className="font-black uppercase tracking-widest text-sm">Agregar bloque</h3>
          <button onClick={onClose} className="text-black/40 hover:text-black transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-2">
          {ADD_TYPES.map((t) => (
            <button
              key={t.type}
              onClick={() => setSelected(t.type)}
              className={`w-full text-left px-4 py-3 border transition-colors ${
                selected === t.type
                  ? 'border-black bg-black text-white'
                  : 'border-black/10 hover:border-black/30 bg-white text-black'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-widest">{t.label}</p>
              <p className={`text-[11px] mt-0.5 ${selected === t.type ? 'text-white/60' : 'text-black/40'}`}>{t.desc}</p>
            </button>
          ))}
        </div>

        {selected && (
          <div className="px-6 pb-4">
            <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Nombre interno (solo para el panel)</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={TYPE_LABELS[selected]}
              className="w-full border border-black/10 px-3 py-2 text-sm focus:outline-none focus:border-black"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-black/10">
          <button onClick={onClose} className="px-5 py-2.5 text-xs uppercase tracking-widest border border-black/10 hover:border-black transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleAdd}
            disabled={!selected}
            className="px-5 py-2.5 text-xs uppercase tracking-widest bg-black text-white hover:bg-black/80 transition-colors disabled:opacity-30"
          >
            Agregar
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Section Row ──────────────────────────────────────────────────────────────

function SectionRow({
  section,
  index,
  total,
  expanded,
  onToggleExpand,
  onToggleEnabled,
  onMoveUp,
  onMoveDown,
  onDelete,
  onSave,
  onOpenPicker,
}: {
  section: HomeSectionData
  index: number
  total: number
  expanded: boolean
  onToggleExpand: () => void
  onToggleEnabled: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onDelete: () => void
  onSave: (config: unknown) => void
  onOpenPicker: (cb: (url: string) => void) => void
}) {
  const [localConfig, setLocalConfig] = useState<Record<string, unknown>>(
    (section.config as Record<string, unknown>) ?? {}
  )
  const [isPending, startTransition] = useTransition()

  const type = section.type as SectionType
  const typeLabel = TYPE_LABELS[type] ?? type
  const typeColor = TYPE_COLORS[type] ?? 'bg-gray-50 text-gray-600 border-gray-200'

  const handleSave = () => {
    startTransition(() => {
      onSave(localConfig)
    })
  }

  const renderEditor = () => {
    switch (type) {
      case 'hero_banner': {
        return (
          <div className="space-y-4">
            {localConfig.imageUrl ? (
              <MediaThumb url={localConfig.imageUrl as string} onClear={() => setLocalConfig({ ...localConfig, imageUrl: '' })} />
            ) : (
              <MediaSelectBtn onClick={() => onOpenPicker((url) => setLocalConfig({ ...localConfig, imageUrl: url }))} />
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">URL de destino</label>
                <input
                  value={(localConfig.ctaUrl as string) || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, ctaUrl: e.target.value })}
                  placeholder="/catalogo"
                  className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto CTA (hover)</label>
                <input
                  value={(localConfig.ctaText as string) || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, ctaText: e.target.value })}
                  placeholder="VER COLECCIÓN"
                  className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-black/40 block mb-1">Texto alternativo (SEO)</label>
              <input
                value={(localConfig.imageAlt as string) || ''}
                onChange={(e) => setLocalConfig({ ...localConfig, imageAlt: e.target.value })}
                placeholder="Imagen hero principal"
                className="w-full border border-black/10 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
            </div>
          </div>
        )
      }

      case 'carousel_fullbleed': {
        const images: CarouselImage[] = Array.isArray(localConfig.images) ? localConfig.images as CarouselImage[] : []
        return (
          <CarouselEditor
            images={images}
            onChange={(imgs) => setLocalConfig({ ...localConfig, images: imgs })}
            onOpenPicker={onOpenPicker}
          />
        )
      }

      case 'editorial_grid': {
        const layout = (localConfig.layout as 'symmetric' | 'asymmetric') || 'symmetric'
        const items: EditorialItem[] = Array.isArray(localConfig.items) ? localConfig.items as EditorialItem[] : []
        return (
          <EditorialGridEditor
            layout={layout}
            items={items}
            onChangeLayout={(l) => setLocalConfig({ ...localConfig, layout: l })}
            onChangeItems={(it) => setLocalConfig({ ...localConfig, items: it })}
            onOpenPicker={onOpenPicker}
          />
        )
      }

      case 'category_grid':
      case 'product_slider': {
        const title = (localConfig.sectionTitle as string) || ''
        return (
          <SimpleTitleEditor title={title} onChange={(v) => setLocalConfig({ ...localConfig, sectionTitle: v })} />
        )
      }

      case 'catalog_cover': {
        const imageUrl = (localConfig.coverImageUrl as string) || ''
        const alt = (localConfig.coverAlt as string) || ''
        return (
          <CoverEditor
            imageUrl={imageUrl}
            alt={alt}
            onChangeImage={(url) => setLocalConfig({ ...localConfig, coverImageUrl: url })}
            onChangeAlt={(a) => setLocalConfig({ ...localConfig, coverAlt: a })}
            onOpenPicker={onOpenPicker}
          />
        )
      }

      case 'clickable_media': {
        return (
          <ClickableMediaEditor
            mediaUrl={(localConfig.mediaUrl as string) || ''}
            alt={(localConfig.mediaAlt as string) || ''}
            linkUrl={(localConfig.mediaLinkUrl as string) || ''}
            isExternal={(localConfig.mediaIsExternal as boolean) || false}
            ctaText={(localConfig.mediaCta as string) || ''}
            onChange={(patch) => setLocalConfig({ ...localConfig, ...patch })}
            onOpenPicker={onOpenPicker}
          />
        )
      }

      default:
        return <p className="text-xs text-black/40 uppercase tracking-widest">Sin configuración disponible.</p>
    }
  }

  return (
    <div className={`border ${section.enabled ? 'border-black/10' : 'border-black/5 opacity-60'}`}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white">
        <div className="flex flex-col gap-px">
          <button onClick={onMoveUp} disabled={index === 0} className="text-black/30 hover:text-black disabled:opacity-10 transition-colors">
            <ChevronUp size={14} />
          </button>
          <button onClick={onMoveDown} disabled={index === total - 1} className="text-black/30 hover:text-black disabled:opacity-10 transition-colors">
            <ChevronDown size={14} />
          </button>
        </div>

        <span className="w-5 h-5 flex items-center justify-center text-[10px] font-black text-black/20 border border-black/10 shrink-0">
          {index + 1}
        </span>

        <button onClick={onToggleExpand} className="flex-1 text-left">
          <p className="text-sm font-bold uppercase tracking-wide">{section.name}</p>
        </button>

        <span className={`text-[9px] uppercase tracking-widest border px-2 py-1 font-bold shrink-0 ${typeColor}`}>
          {typeLabel}
        </span>

        <button
          onClick={onToggleEnabled}
          title={section.enabled ? 'Ocultar sección' : 'Mostrar sección'}
          className="p-1.5 text-black/30 hover:text-black transition-colors shrink-0"
        >
          {section.enabled ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>

        <button
          onClick={onDelete}
          className="p-1.5 text-black/20 hover:text-red-600 transition-colors shrink-0"
        >
          <Trash2 size={15} />
        </button>

        <button
          onClick={onToggleExpand}
          className={`p-1.5 transition-all text-black/30 hover:text-black shrink-0 ${expanded ? 'rotate-180' : ''}`}
        >
          <ChevronDown size={15} />
        </button>
      </div>

      {/* Editor panel */}
      {expanded && (
        <div className="border-t border-black/10 p-5 bg-white space-y-5">
          {renderEditor()}
          <div className="flex justify-end pt-2 border-t border-black/5">
            <button
              onClick={handleSave}
              disabled={isPending}
              className="flex items-center gap-2 bg-black text-white px-6 py-2.5 text-xs uppercase tracking-widest hover:bg-black/80 transition-colors disabled:opacity-50"
            >
              <Save size={13} />
              {isPending ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main Manager ─────────────────────────────────────────────────────────────

export function HomepageManager({ initialSections }: { initialSections: HomeSectionData[] }) {
  const [sections, setSections] = useState<HomeSectionData[]>(
    [...initialSections].sort((a, b) => a.sortOrder - b.sortOrder)
  )
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerCallback, setPickerCallback] = useState<((url: string) => void) | null>(null)
  const [, startTransition] = useTransition()

  const openPicker = (cb: (url: string) => void) => {
    setPickerCallback(() => cb)
    setPickerOpen(true)
  }

  const handlePickerSelect = (url: string) => {
    pickerCallback?.(url)
    setPickerOpen(false)
    setPickerCallback(null)
  }

  const toggleEnabled = (id: string) => {
    const section = sections.find((s) => s.id === id)
    if (!section) return
    const newEnabled = !section.enabled
    setSections(sections.map((s) => (s.id === id ? { ...s, enabled: newEnabled } : s)))

    startTransition(async () => {
      const result = await saveHomeSection({ id, enabled: newEnabled })
      if (!result.success) {
        toast.error(result.error || 'Error al actualizar', { style: { borderRadius: '0' } })
        setSections(sections.map((s) => (s.id === id ? { ...s, enabled: section.enabled } : s)))
      } else {
        toast.success(newEnabled ? 'Sección activada' : 'Sección ocultada', { style: { borderRadius: '0' } })
      }
    })
  }

  const move = (id: string, dir: -1 | 1) => {
    const idx = sections.findIndex((s) => s.id === id)
    if (idx < 0) return
    const next = idx + dir
    if (next < 0 || next >= sections.length) return

    const updated = [...sections]
    ;[updated[idx], updated[next]] = [updated[next], updated[idx]]
    const reordered = updated.map((s, i) => ({ ...s, sortOrder: i }))
    setSections(reordered)

    startTransition(async () => {
      const result = await updateHomeSections(
        reordered.map((s) => ({ id: s.id, sortOrder: s.sortOrder }))
      )
      if (!result.success) {
        toast.error('Error al reordenar', { style: { borderRadius: '0' } })
        setSections([...initialSections].sort((a, b) => a.sortOrder - b.sortOrder))
      }
    })
  }

  const deleteSection = (id: string) => {
    if (!confirm('¿Eliminar esta sección? Esta acción no se puede deshacer.')) return
    setSections(sections.filter((s) => s.id !== id))
    if (expandedId === id) setExpandedId(null)

    startTransition(async () => {
      const result = await deleteHomeSection(id)
      if (!result.success) {
        toast.error(result.error || 'Error al eliminar', { style: { borderRadius: '0' } })
        setSections([...initialSections].sort((a, b) => a.sortOrder - b.sortOrder))
      } else {
        toast.success('Sección eliminada', { style: { borderRadius: '0' } })
      }
    })
  }

  const saveConfig = (id: string, config: unknown) => {
    startTransition(async () => {
      const result = await saveHomeSection({ id, config })
      if (result.success) {
        toast.success('Guardado correctamente', { style: { borderRadius: '0' } })
        setSections(sections.map((s) => (s.id === id ? { ...s, config } : s)))
      } else {
        toast.error(result.error || 'Error al guardar', { style: { borderRadius: '0' } })
      }
    })
  }

  const addSection = async (type: SectionType, name: string) => {
    setAddOpen(false)
    const maxSort = sections.reduce((m, s) => Math.max(m, s.sortOrder), -1)

    startTransition(async () => {
      const result = await saveHomeSection({
        name,
        type,
        enabled: true,
        sortOrder: maxSort + 1,
        config: {},
      })
      if (result.success) {
        toast.success('Bloque agregado', { style: { borderRadius: '0' } })
        // Reload sections via router.refresh is done by revalidatePath in the action.
        // We do a simple page reload to pick up the new section with its generated ID.
        window.location.reload()
      } else {
        toast.error(result.error || 'Error al agregar', { style: { borderRadius: '0' } })
      }
    })
  }

  return (
    <>
      <div className="space-y-px">
        {/* Toolbar */}
        <div className="flex items-center justify-between pb-4">
          <p className="text-xs text-black/40 uppercase tracking-widest">
            {sections.length} bloque{sections.length !== 1 ? 's' : ''} configurados
          </p>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 bg-black text-white px-5 py-2.5 text-xs uppercase tracking-widest hover:bg-black/80 transition-colors"
          >
            <Plus size={13} />
            Agregar bloque
          </button>
        </div>

        {/* Section list */}
        {sections.length === 0 ? (
          <div className="border border-dashed border-black/10 py-20 flex flex-col items-center gap-4">
            <p className="text-sm text-black/30 uppercase tracking-widest">No hay bloques configurados</p>
            <button
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-2 border border-black px-6 py-3 text-xs uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
            >
              <Plus size={13} />
              Crear primer bloque
            </button>
          </div>
        ) : (
          <div className="space-y-px">
            {sections.map((section, idx) => (
              <SectionRow
                key={section.id}
                section={section}
                index={idx}
                total={sections.length}
                expanded={expandedId === section.id}
                onToggleExpand={() => setExpandedId(expandedId === section.id ? null : section.id)}
                onToggleEnabled={() => toggleEnabled(section.id)}
                onMoveUp={() => move(section.id, -1)}
                onMoveDown={() => move(section.id, 1)}
                onDelete={() => deleteSection(section.id)}
                onSave={(config) => saveConfig(section.id, config)}
                onOpenPicker={openPicker}
              />
            ))}
          </div>
        )}
      </div>

      {/* Help footer */}
      <p className="text-[11px] text-black/30 uppercase tracking-widest pt-4 border-t border-black/5">
        Los cambios se aplican en tiempo real en la tienda · Las secciones ocultas no aparecen para los visitantes
      </p>

      <AddSectionModal open={addOpen} onClose={() => setAddOpen(false)} onAdd={addSection} />

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => { setPickerOpen(false); setPickerCallback(null) }}
        onSelect={handlePickerSelect}
        accept="image"
      />
    </>
  )
}
