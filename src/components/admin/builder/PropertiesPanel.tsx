'use client'

import { X, Trash2, Palette, Settings, Image as ImageIcon, Type, AlignCenter, Sparkles } from 'lucide-react'
import { Input } from '@/components/ui'
import { ImageUpload } from '@/components/admin/ImageUpload'
import { motion } from 'framer-motion'

interface Section {
  id: string
  name: string
  type: string
  enabled: boolean
  config: Record<string, unknown>
  paddingTop: number
  paddingBottom: number
  opacity: number
  bgType: string
  animation: string
  animationDelay: number
}

interface PropertiesPanelProps {
  section: Section | undefined
  onClose: () => void
  onUpdate: (id: string, updates: Record<string, unknown>) => void
  onDelete: (id: string) => void
  isSaving: boolean
}

const ANIMATIONS = [
  { value: 'none', label: 'Ninguna' },
  { value: 'fade-up', label: 'Fade Up' },
  { value: 'fade-in', label: 'Fade In' },
  { value: 'slide-left', label: 'Deslizar izq.' },
  { value: 'slide-right', label: 'Deslizar der.' },
  { value: 'zoom', label: 'Zoom' },
]

const TEXT_POSITIONS = [
  { value: 'left', label: 'Izquierda' },
  { value: 'center', label: 'Centro' },
  { value: 'right', label: 'Derecha' },
]

function SectionLabel({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
  return (
    <div className="flex items-center gap-2 pt-2 pb-1">
      <Icon className="w-3.5 h-3.5 text-black/40" />
      <span className="text-[9px] font-bold uppercase tracking-widest text-black/40">{label}</span>
    </div>
  )
}

export function PropertiesPanel({ section, onClose, onUpdate, onDelete, isSaving }: PropertiesPanelProps) {
  if (!section) return null

  const updateConfig = (partial: Record<string, unknown>) => {
    onUpdate(section.id, { config: partial })
  }

  return (
    <motion.aside
      initial={{ x: 420, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 420, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      style={{ transform: 'translate3d(0,0,0)', willChange: 'transform, opacity' }}
      className="fixed right-0 top-14 bottom-0 w-[400px] bg-white border-l border-black z-[110] flex flex-col shadow-[-12px_0_40px_rgba(0,0,0,0.06)]"
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-black flex items-center justify-between bg-black text-white shrink-0">
        <div className="flex items-center gap-2.5">
          <Settings className="w-4 h-4" />
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-widest leading-none">{section.name}</h2>
            <span className="text-[9px] text-white/40 font-mono mt-0.5 block">{section.type}</span>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-white/20 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">

        {/* ── HERO BANNER ── */}
        {section.type === 'hero_banner' && (
          <div className="p-5 space-y-4 border-b border-black/8">
            <SectionLabel icon={Type} label="Contenido del Hero" />
            <Input
              label="Título Principal"
              value={(section.config?.title as string) || ''}
              onChange={(e) => updateConfig({ title: e.target.value })}
              placeholder="NUEVA COLECCIÓN"
            />
            <Input
              label="Subtítulo / Etiqueta"
              value={(section.config?.subtitle as string) || ''}
              onChange={(e) => updateConfig({ subtitle: e.target.value })}
              placeholder="Temporada 2026"
            />
            <Input
              label="Texto del Botón"
              value={(section.config?.buttonText as string) || ''}
              onChange={(e) => updateConfig({ buttonText: e.target.value })}
              placeholder="EXPLORAR"
            />
            <Input
              label="URL del Botón"
              value={(section.config?.link as string) || ''}
              onChange={(e) => updateConfig({ link: e.target.value })}
              placeholder="/catalogo"
            />

            <SectionLabel icon={ImageIcon} label="Imagen de Fondo" />
            <ImageUpload
              value={(section.config?.image as string) || ''}
              onChange={(url) => updateConfig({ image: url })}
              folder="homepage"
            />

            <SectionLabel icon={AlignCenter} label="Posición del Texto" />
            <div className="grid grid-cols-3 gap-1">
              {TEXT_POSITIONS.map(pos => (
                <button
                  key={pos.value}
                  onClick={() => updateConfig({ textPosition: pos.value })}
                  className={`py-2 text-[10px] font-bold uppercase border transition-colors ${
                    (section.config?.textPosition || 'center') === pos.value
                      ? 'bg-black text-white border-black'
                      : 'border-black/20 hover:border-black text-black/50 hover:text-black'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase tracking-widest text-black/40">
                {`Opacidad del Overlay: ${(section.config?.overlayOpacity as number) ?? 40}%`}
              </label>
              <input
                type="range" min="0" max="80" step="5"
                value={(section.config?.overlayOpacity as number) ?? 40}
                onChange={(e) => updateConfig({ overlayOpacity: Number(e.target.value) })}
                className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
              />
            </div>
          </div>
        )}

        {/* ── PRODUCT SLIDER ── */}
        {section.type === 'product_slider' && (
          <div className="p-5 space-y-4 border-b border-black/8">
            <SectionLabel icon={Type} label="Slider de Productos" />
            <Input
              label="Título de la Sección"
              value={(section.config?.title as string) || ''}
              onChange={(e) => updateConfig({ title: e.target.value })}
              placeholder="Productos Destacados"
            />
            <Input
              label="ID de Categoría (opcional)"
              value={(section.config?.categoryId as string) || ''}
              onChange={(e) => updateConfig({ categoryId: e.target.value })}
              placeholder="Vacío = todos los productos"
            />
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase tracking-widest text-black/40">
                {`Cantidad de productos: ${(section.config?.limit as number) ?? 8}`}
              </label>
              <input
                type="range" min="4" max="20" step="2"
                value={(section.config?.limit as number) ?? 8}
                onChange={(e) => updateConfig({ limit: Number(e.target.value) })}
                className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
              />
            </div>
          </div>
        )}

        {/* ── CAROUSEL FULL-BLEED ── */}
        {section.type === 'carousel_fullbleed' && (
          <div className="p-5 space-y-4 border-b border-black/8">
            <SectionLabel icon={Type} label="Carrusel Full-Bleed" />
            <Input
              label="Título Overlay (opcional)"
              value={(section.config?.title as string) || ''}
              onChange={(e) => updateConfig({ title: e.target.value })}
              placeholder="NUEVA COLECCIÓN"
            />
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase tracking-widest text-black/40">
                {`Intervalo auto-scroll: ${(section.config?.interval as number) ?? 4000}ms`}
              </label>
              <input
                type="range" min="2000" max="10000" step="500"
                value={(section.config?.interval as number) ?? 4000}
                onChange={(e) => updateConfig({ interval: Number(e.target.value) })}
                className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
              />
            </div>
            <div className="border border-black/10 p-3 text-[10px] text-black/50 leading-relaxed">
              <span className="font-bold block mb-1">Imágenes del carrusel</span>
              Gestiona las imágenes desde la herramienta{' '}
              <strong className="text-black">Media</strong> en la barra lateral izquierda.
            </div>
          </div>
        )}

        {/* ── CATEGORY GRID ── */}
        {section.type === 'category_grid' && (
          <div className="p-5 space-y-4 border-b border-black/8">
            <SectionLabel icon={Type} label="Grilla de Categorías" />
            <Input
              label="Título de la Sección"
              value={(section.config?.title as string) || ''}
              onChange={(e) => updateConfig({ title: e.target.value })}
              placeholder="Categorías"
            />
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase tracking-widest text-black/40">Columnas en desktop</label>
              <div className="grid grid-cols-4 gap-1">
                {[2, 3, 4, 6].map(cols => (
                  <button
                    key={cols}
                    onClick={() => updateConfig({ columns: cols })}
                    className={`py-2 text-[10px] font-bold border transition-colors ${
                      (section.config?.columns ?? 4) === cols
                        ? 'bg-black text-white border-black'
                        : 'border-black/20 hover:border-black text-black/50 hover:text-black'
                    }`}
                  >
                    {cols}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[9px] text-black/40 italic">
              Las categorías y sus imágenes se configuran en el catálogo del panel de administración.
            </p>
          </div>
        )}

        {/* ── ESTILO VISUAL (común a todos los bloques) ── */}
        <div className="p-5 space-y-5 border-b border-black/8">
          <SectionLabel icon={Palette} label="Estilo Visual" />

          {/* Padding */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase text-black/40">
                {`Padding Top: ${section.paddingTop ?? 50}px`}
              </label>
              <input
                type="range" min="0" max="200"
                value={section.paddingTop ?? 50}
                onChange={(e) => onUpdate(section.id, { paddingTop: Number(e.target.value) })}
                className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold uppercase text-black/40">
                {`Padding Bottom: ${section.paddingBottom ?? 50}px`}
              </label>
              <input
                type="range" min="0" max="200"
                value={section.paddingBottom ?? 50}
                onChange={(e) => onUpdate(section.id, { paddingBottom: Number(e.target.value) })}
                className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
              />
            </div>
          </div>

          {/* Opacity */}
          <div className="space-y-1.5">
            <label className="text-[9px] font-bold uppercase text-black/40">
              {`Opacidad del Bloque: ${section.opacity ?? 100}%`}
            </label>
            <input
              type="range" min="10" max="100" step="5"
              value={section.opacity ?? 100}
              onChange={(e) => onUpdate(section.id, { opacity: Number(e.target.value) })}
              className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
            />
          </div>
        </div>

        {/* ── ANIMACIÓN (común a todos) ── */}
        <div className="p-5 space-y-4">
          <SectionLabel icon={Sparkles} label="Animación de Entrada" />

          <div className="grid grid-cols-2 gap-1">
            {ANIMATIONS.map(anim => (
              <button
                key={anim.value}
                onClick={() => onUpdate(section.id, { animation: anim.value })}
                className={`py-2 px-2 text-[9px] font-bold uppercase border transition-colors ${
                  (section.animation ?? 'fade-up') === anim.value
                    ? 'bg-black text-white border-black'
                    : 'border-black/15 hover:border-black text-black/40 hover:text-black'
                }`}
              >
                {anim.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-[9px] font-bold uppercase text-black/40">
              {`Retraso: ${section.animationDelay ?? 0}ms`}
            </label>
            <input
              type="range" min="0" max="1000" step="100"
              value={section.animationDelay ?? 0}
              onChange={(e) => onUpdate(section.id, { animationDelay: Number(e.target.value) })}
              className="w-full h-0.5 bg-black/10 appearance-none cursor-pointer accent-black"
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-5 border-t border-black bg-black/[0.02] shrink-0">
        <button
          onClick={() => onDelete(section.id)}
          disabled={isSaving}
          className="w-full flex items-center justify-center gap-2 border border-red-400 text-red-500 hover:bg-red-500 hover:text-white hover:border-red-500 transition-colors py-2.5 text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
        >
          <Trash2 className="w-4 h-4" /> Eliminar Bloque
        </button>
      </div>
    </motion.aside>
  )
}
