'use client'

import { Plus, Layers, Palette, Settings, Type, Image, Layout } from 'lucide-react'

interface Tool {
  id: string
  icon: any
  label: string
}

const tools: Tool[] = [
  { id: 'add', icon: Plus, label: 'Añadir bloque' },
  { id: 'layers', icon: Layers, label: 'Secciones' },
  { id: 'style', icon: Palette, label: 'Estilo global' },
  { id: 'footer', icon: Layout, label: 'Pie de página' },
  { id: 'media', icon: Image, label: 'Multimedia' },
  { id: 'config', icon: Settings, label: 'Ajustes' },
]

interface BuilderToolbarProps {
  activeTool: string
  setActiveTool: (id: string) => void
}

export function BuilderToolbar({ activeTool, setActiveTool }: BuilderToolbarProps) {
  return (
    <aside className="fixed left-6 top-1/2 -translate-y-1/2 w-16 glass-panel border border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] z-[90] flex flex-col p-1 gap-1">
      {tools.map((tool) => {
        const Icon = tool.icon
        const isActive = activeTool === tool.id
        return (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            title={tool.label}
            className={`
              w-full aspect-square flex items-center justify-center transition-all group relative
              ${isActive ? 'bg-black text-white' : 'hover:bg-black/5 text-black/60 hover:text-black'}
            `}
          >
            <Icon className={`w-5 h-5 ${isActive ? 'scale-110' : 'group-hover:scale-110'} transition-transform`} />
            
            {/* Tooltip */}
            <div className="absolute left-full ml-4 px-2 py-1 bg-black text-white text-[10px] font-bold uppercase tracking-widest whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-[100]">
              {tool.label}
              <div className="absolute top-1/2 -left-1 -translate-y-1/2 border-4 border-transparent border-r-black" />
            </div>
          </button>
        )
      })}
    </aside>
  )
}
