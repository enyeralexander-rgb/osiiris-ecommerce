'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, LayoutTemplate, Images, Layers, Layout, Palette, Plus, Trash2, ExternalLink, Zap, Film } from 'lucide-react'

interface CarouselImage {
  id: string
  url: string
  alt: string
  order: number
}

interface GlobalConfig {
  enableAnimations: boolean
  enableParallax: boolean
  scrollEffects: string
}

interface ToolPanelsProps {
  activeTool: string | null
  onClose: () => void
  onAddBlock: (type: string, name: string) => void
  sections: { id: string; name: string; type: string; enabled: boolean }[]
  onSelectSection: (id: string) => void
  footerSettings?: { footerAboutText: string; footerCopyright: string }
  setFooterSettings?: (s: { footerAboutText: string; footerCopyright: string }) => void
  globalConfig?: GlobalConfig
  setGlobalConfig?: (c: GlobalConfig) => void
  carouselImages?: CarouselImage[]
  setCarouselImages?: (imgs: CarouselImage[]) => void
}

const BLOCK_TYPES = [
  { id: 'hero_banner', name: 'Hero Banner', icon: LayoutTemplate, desc: 'Imagen full-bleed con título y botón de CTA' },
  { id: 'carousel_fullbleed', name: 'Carrusel Full-Bleed', icon: Film, desc: 'Galería automática a pantalla completa' },
  { id: 'product_slider', name: 'Slider de Productos', icon: Layout, desc: 'Carrusel horizontal de productos del catálogo' },
  { id: 'category_grid', name: 'Grilla de Categorías', icon: Images, desc: 'Mosaico visual de categorías de la tienda' },
]

export function ToolPanels({
  activeTool,
  onClose,
  onAddBlock,
  sections,
  onSelectSection,
  footerSettings,
  setFooterSettings,
  globalConfig,
  setGlobalConfig,
  carouselImages = [],
  setCarouselImages,
}: ToolPanelsProps) {
  const [newImageUrl, setNewImageUrl] = useState('')
  const [newImageAlt, setNewImageAlt] = useState('')

  if (!activeTool) return null

  const panelTitle: Record<string, string> = {
    add: 'Añadir Bloque',
    layers: 'Estructura de Página',
    style: 'Configuración Global',
    footer: 'Pie de Página',
    media: 'Imágenes del Carrusel',
    config: 'Ajustes Avanzados',
  }

  const handleAddCarouselImage = () => {
    if (!newImageUrl.trim()) return
    const img: CarouselImage = {
      id: `img-${Date.now()}`,
      url: newImageUrl.trim(),
      alt: newImageAlt.trim() || `Imagen ${carouselImages.length + 1}`,
      order: carouselImages.length,
    }
    setCarouselImages?.([...carouselImages, img])
    setNewImageUrl('')
    setNewImageAlt('')
  }

  const handleRemoveCarouselImage = (id: string) => {
    setCarouselImages?.(carouselImages.filter(img => img.id !== id).map((img, i) => ({ ...img, order: i })))
  }

  return (
    <motion.div
      initial={{ x: -120, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -120, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      style={{ transform: 'translate3d(0,0,0)', willChange: 'transform, opacity' }}
      className="fixed left-[calc(1.5rem+4rem+1rem)] top-1/2 -translate-y-1/2 w-80 bg-white border border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] z-[85] flex flex-col max-h-[80vh]"
    >
      {/* Header */}
      <div className="p-4 border-b border-black flex items-center justify-between bg-black text-white shrink-0">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em]">
          {panelTitle[activeTool] ?? activeTool}
        </h3>
        <button onClick={onClose} className="p-1 hover:bg-white/20 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">

        {/* ── ADD BLOCK ── */}
        {activeTool === 'add' && (
          <div className="grid grid-cols-1 gap-2">
            {BLOCK_TYPES.map((t) => (
              <button
                key={t.id}
                onClick={() => onAddBlock(t.id, t.name)}
                className="flex items-start gap-4 p-4 border border-black/8 hover:border-black hover:bg-black/5 transition-all text-left group"
              >
                <div className="p-2 bg-black/5 group-hover:bg-black group-hover:text-white transition-colors shrink-0">
                  <t.icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-tight">{t.name}</div>
                  <div className="text-[10px] text-black/40 mt-1">{t.desc}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* ── LAYERS ── */}
        {activeTool === 'layers' && (
          <div className="space-y-1">
            {sections.length === 0 && (
              <p className="text-[10px] text-black/30 py-4 text-center">No hay secciones aún. Añade una con el panel &quot;+&quot;.</p>
            )}
            {sections.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => onSelectSection(s.id)}
                className="w-full flex items-center gap-3 p-3 border border-transparent hover:border-black hover:bg-black/5 transition-all text-left group"
              >
                <span className="text-[10px] font-mono text-black/30 w-4 shrink-0">{idx + 1}</span>
                <span className={`text-[11px] font-bold uppercase flex-1 leading-tight ${!s.enabled ? 'text-black/30' : ''}`}>
                  {s.name}
                </span>
                <span className="text-[9px] text-black/30 font-mono shrink-0">{s.type.replace('_', ' ')}</span>
                {!s.enabled && <span className="text-[8px] bg-black/10 px-1 py-px uppercase tracking-widest shrink-0">off</span>}
                <Layers className="w-3 h-3 opacity-0 group-hover:opacity-40 transition-opacity shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* ── STYLE GLOBAL ── */}
        {activeTool === 'style' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-black/40">Efectos de Animación</p>

              <label className="flex items-center justify-between cursor-pointer py-2">
                <div>
                  <span className="text-[11px] font-bold uppercase block">Animaciones</span>
                  <span className="text-[9px] text-black/40">Entradas y transiciones de secciones</span>
                </div>
                <div
                  onClick={() => setGlobalConfig?.({ ...globalConfig!, enableAnimations: !globalConfig?.enableAnimations })}
                  className={`relative w-10 h-5 border border-black transition-colors cursor-pointer ${globalConfig?.enableAnimations ? 'bg-black' : 'bg-white'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 bg-white border border-black/20 transition-transform ${globalConfig?.enableAnimations ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </div>
              </label>

              <label className="flex items-center justify-between cursor-pointer py-2 border-t border-black/5">
                <div>
                  <span className="text-[11px] font-bold uppercase block">Parallax</span>
                  <span className="text-[9px] text-black/40">Efecto profundidad en hero banner</span>
                </div>
                <div
                  onClick={() => setGlobalConfig?.({ ...globalConfig!, enableParallax: !globalConfig?.enableParallax })}
                  className={`relative w-10 h-5 border border-black transition-colors cursor-pointer ${globalConfig?.enableParallax ? 'bg-black' : 'bg-white'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 bg-white border border-black/20 transition-transform ${globalConfig?.enableParallax ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </div>
              </label>
            </div>

            <div className="space-y-2 border-t border-black/10 pt-4">
              <p className="text-[9px] font-bold uppercase tracking-widest text-black/40">Comportamiento del Scroll</p>
              <div className="grid grid-cols-3 gap-1">
                {(['smooth', 'instant', 'none'] as const).map(val => (
                  <button
                    key={val}
                    onClick={() => setGlobalConfig?.({ ...globalConfig!, scrollEffects: val })}
                    className={`py-2 text-[10px] font-bold uppercase tracking-wide border transition-colors ${
                      globalConfig?.scrollEffects === val ? 'bg-black text-white border-black' : 'border-black/20 hover:border-black text-black/60 hover:text-black'
                    }`}
                  >
                    {val === 'smooth' ? 'Suave' : val === 'instant' ? 'Directo' : 'Ninguno'}
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-black/10 p-3 mt-2">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-3 h-3 opacity-30" />
                <span className="text-[9px] font-bold uppercase tracking-widest text-black/40">Rendimiento</span>
              </div>
              <p className="text-[10px] text-black/60">
                Todas las transiciones usan <code className="font-mono text-black">translate3d</code> y aceleración GPU activada por defecto. No desactives animaciones para mejorar el rendimiento.
              </p>
            </div>
          </div>
        )}

        {/* ── MEDIA (CAROUSEL IMAGES) ── */}
        {activeTool === 'media' && (
          <div className="space-y-4">
            <p className="text-[9px] text-black/40 leading-relaxed">
              Imágenes del bloque <strong>Carrusel Full-Bleed</strong>. Se muestran en orden. Publica los cambios para que se reflejen en la tienda.
            </p>

            {/* Lista de imágenes */}
            <div className="space-y-2">
              {carouselImages.length === 0 && (
                <p className="text-[10px] text-black/30 py-3 text-center border border-dashed border-black/20">
                  Sin imágenes. Añade la primera URL abajo.
                </p>
              )}
              {carouselImages.map((img, i) => (
                <div key={img.id} className="flex items-center gap-2 border border-black/10 p-2 group hover:border-black transition-colors">
                  <span className="text-[9px] font-mono text-black/30 w-4 shrink-0">{i + 1}</span>
                  {img.url && (
                    <div className="w-10 h-10 shrink-0 bg-black/5 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={img.alt} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold truncate">{img.alt || 'Sin nombre'}</p>
                    <p className="text-[9px] text-black/30 truncate font-mono">{img.url}</p>
                  </div>
                  <button
                    onClick={() => handleRemoveCarouselImage(img.id)}
                    className="p-1 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Formulario de nueva imagen */}
            <div className="border-t border-black/10 pt-4 space-y-2">
              <p className="text-[9px] font-bold uppercase tracking-widest text-black/40">Añadir Imagen</p>
              <input
                type="url"
                placeholder="https://example.com/imagen.jpg"
                value={newImageUrl}
                onChange={e => setNewImageUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCarouselImage()}
                className="w-full border border-black/20 focus:border-black p-2 text-[11px] rounded-none focus:ring-0 outline-none font-mono placeholder:text-black/20"
              />
              <input
                type="text"
                placeholder="Texto alternativo (alt)"
                value={newImageAlt}
                onChange={e => setNewImageAlt(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCarouselImage()}
                className="w-full border border-black/20 focus:border-black p-2 text-[11px] rounded-none focus:ring-0 outline-none placeholder:text-black/20"
              />
              <button
                onClick={handleAddCarouselImage}
                disabled={!newImageUrl.trim()}
                className="w-full flex items-center justify-center gap-2 border border-black p-2.5 text-[10px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Imagen
              </button>
            </div>
          </div>
        )}

        {/* ── FOOTER ── */}
        {activeTool === 'footer' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-black/60">Texto Sobre Nosotros</label>
              <textarea
                value={footerSettings?.footerAboutText || ''}
                onChange={(e) => setFooterSettings?.({ ...footerSettings!, footerAboutText: e.target.value })}
                className="w-full p-3 border border-black text-sm min-h-[100px] focus:ring-0 rounded-none resize-y outline-none"
                placeholder="Breve descripción de la marca..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-black/60">Copyright</label>
              <input
                type="text"
                value={footerSettings?.footerCopyright || ''}
                onChange={(e) => setFooterSettings?.({ ...footerSettings!, footerCopyright: e.target.value })}
                className="w-full p-3 border border-black text-sm focus:ring-0 rounded-none outline-none"
                placeholder="© 2026 OSIIRIS. Todos los derechos reservados."
              />
            </div>
            <p className="text-[9px] text-black/30 italic">
              Las redes sociales se configuran en Ajustes del Sistema.
            </p>
          </div>
        )}

        {/* ── CONFIG AVANZADO ── */}
        {activeTool === 'config' && (
          <div className="space-y-4">
            <p className="text-[10px] text-black/50 leading-relaxed">
              Configuración avanzada de la plataforma. Para cambios de schema, productos o usuarios, usa el panel de administración principal.
            </p>
            <a
              href="/admin"
              className="flex items-center justify-between border border-black p-3 text-[11px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors group"
            >
              Panel de Administración
              <ExternalLink className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition-opacity" />
            </a>
            <a
              href="/admin/settings"
              className="flex items-center justify-between border border-black/20 p-3 text-[11px] font-bold uppercase tracking-widest hover:border-black hover:bg-black/5 transition-colors group"
            >
              Ajustes del Sistema
              <ExternalLink className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition-opacity" />
            </a>
          </div>
        )}
      </div>
    </motion.div>
  )
}
