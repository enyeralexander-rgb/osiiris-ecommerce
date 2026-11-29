'use client'

import { motion } from 'framer-motion'
import { ChevronUp, ChevronDown, Trash2, Settings, GripVertical, Eye, EyeOff } from 'lucide-react'

interface EditableSectionProps {
  id: string
  index: number
  total: number
  name: string
  type: string
  enabled: boolean
  isSelected: boolean
  onSelect: () => void
  onMove: (direction: 'up' | 'down') => void
  onDelete: () => void
  onToggle: () => void
  onDragHandlePointerDown?: (e: React.PointerEvent) => void
  children: React.ReactNode
}

export function EditableSection({
  id: _id,
  index,
  total,
  name,
  type,
  enabled,
  isSelected,
  onSelect,
  onMove,
  onDelete,
  onToggle,
  onDragHandlePointerDown,
  children,
}: EditableSectionProps) {
  return (
    <div
      className={`
        relative group transition-colors duration-200
        ${isSelected ? 'ring-2 ring-inset ring-black z-20' : 'hover:ring-1 hover:ring-inset hover:ring-black/20'}
      `}
      style={{
        transform: 'translate3d(0,0,0)',
        willChange: 'transform',
        backfaceVisibility: 'hidden',
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      {/* Label flotante — siempre visible al hacer hover o selección */}
      <div
        className={`
          absolute -top-6 left-0 z-30 px-2 py-1 bg-black text-white
          text-[9px] font-bold uppercase tracking-widest pointer-events-none
          transition-opacity duration-150
          ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
        `}
      >
        {name}
        <span className="ml-2 opacity-40">#{index + 1}</span>
        <span className="ml-2 opacity-40 normal-case">{type}</span>
      </div>

      {/* Toolbar contextual flotante — derecha */}
      <div
        className={`
          absolute -right-[3.25rem] top-2 flex flex-col gap-1 z-30
          transition-all duration-200
          ${isSelected ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'}
        `}
        style={{ transform: 'translate3d(0,0,0)', willChange: 'transform, opacity' }}
      >
        <div className="bg-white border border-black flex flex-col shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <button
            disabled={index === 0}
            onClick={(e) => { e.stopPropagation(); onMove('up') }}
            title="Mover arriba"
            className="p-2 hover:bg-black hover:text-white disabled:opacity-20 transition-colors"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            disabled={index === total - 1}
            onClick={(e) => { e.stopPropagation(); onMove('down') }}
            title="Mover abajo"
            className="p-2 hover:bg-black hover:text-white disabled:opacity-20 transition-colors"
          >
            <ChevronDown className="w-4 h-4" />
          </button>

          <div className="h-px bg-black/10 mx-1.5" />

          <button
            onClick={(e) => { e.stopPropagation(); onSelect() }}
            title="Ajustes"
            className={`p-2 transition-colors ${isSelected ? 'bg-black text-white' : 'hover:bg-black hover:text-white'}`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => { e.stopPropagation(); onToggle() }}
            title={enabled ? 'Ocultar sección' : 'Mostrar sección'}
            className="p-2 hover:bg-black hover:text-white transition-colors"
          >
            {enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-black/30" />}
          </button>

          <button
            onClick={(e) => { e.stopPropagation(); onDelete() }}
            title="Eliminar bloque"
            className="p-2 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Grip de arrastre — toca aquí para drag & drop */}
        {onDragHandlePointerDown && (
          <div
            className="bg-white border border-black p-2 cursor-grab active:cursor-grabbing shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mt-1 touch-none select-none"
            onPointerDown={onDragHandlePointerDown}
            title="Arrastrar para reordenar"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Contenido de la sección — no interactivo en el editor (pointer-events-none) */}
      <div
        className={`relative overflow-hidden transition-opacity duration-300 ${!enabled ? 'opacity-40 grayscale' : ''}`}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {children}

        {/* Overlay "Oculto" cuando la sección está deshabilitada */}
        {!enabled && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50">
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] bg-white border border-black/30 px-4 py-2 text-black/40">
              Oculto en producción
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
