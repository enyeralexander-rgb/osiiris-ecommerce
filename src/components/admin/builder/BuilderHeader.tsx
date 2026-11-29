'use client'

import { Save, Eye, Monitor, Smartphone, ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui'
import Link from 'next/link'

interface BuilderHeaderProps {
  onSave: () => void
  isSaving: boolean
  viewMode: 'desktop' | 'mobile'
  setViewMode: (mode: 'desktop' | 'mobile') => void
}

export function BuilderHeader({ onSave, isSaving, viewMode, setViewMode }: BuilderHeaderProps) {
  return (
    <header className="h-14 border-b border-black bg-white flex items-center justify-between px-4 z-[100] sticky top-0 shadow-sm">
      <div className="flex items-center gap-4">
        <Link 
          href="/admin" 
          className="p-2 hover:bg-black/5 transition-colors border-r border-black/10 pr-4"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            OSIIRIS Builder <span className="text-[10px] bg-black text-white px-1.5 py-0.5">v2.0</span>
          </h1>
        </div>
      </div>

      <div className="flex items-center bg-black/5 p-1 rounded-none border border-black/10">
        <button
          onClick={() => setViewMode('desktop')}
          className={`p-1.5 transition-all ${viewMode === 'desktop' ? 'bg-white text-black shadow-sm' : 'text-black/40 hover:text-black'}`}
        >
          <Monitor className="w-4 h-4" />
        </button>
        <button
          onClick={() => setViewMode('mobile')}
          className={`p-1.5 transition-all ${viewMode === 'mobile' ? 'bg-white text-black shadow-sm' : 'text-black/40 hover:text-black'}`}
        >
          <Smartphone className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" className="text-xs font-bold uppercase tracking-wider hidden md:flex gap-2">
          <Eye className="w-4 h-4" /> Previsualizar
        </Button>
        <Button 
          onClick={onSave} 
          disabled={isSaving}
          size="sm" 
          className="bg-black text-white hover:bg-black/80 rounded-none font-bold uppercase tracking-widest text-[10px] px-6 h-9 gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
        >
          {isSaving ? (
            <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {isSaving ? 'Guardando...' : 'Publicar'}
        </Button>
      </div>
    </header>
  )
}
