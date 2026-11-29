'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { X, Search, Upload, ImageIcon, Film, ChevronLeft, ChevronRight, Loader2, FolderOpen } from 'lucide-react'
import { getMediaLibrary } from '@/actions/media.actions'

interface MediaItem {
  id: string
  name: string
  type: string
  url: string
  thumbnailUrl: string | null
  size: number | null
  folder: string
}

interface Props {
  open: boolean
  onClose: () => void
  onSelect: (url: string, type: string) => void
  accept?: 'image' | 'video' | 'all'
}

type ActiveTab = 'vault' | 'upload'

function formatBytes(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

export default function MediaPickerModal({ open, onClose, onSelect, accept = 'all' }: Props) {
  const [tab, setTab] = useState<ActiveTab>('vault')
  const [items, setItems] = useState<MediaItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState<string>('all')
  const [selected, setSelected] = useState<MediaItem | null>(null)

  // Upload state
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadDragging, setUploadDragging] = useState(false)
  const dropRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const LIMIT = 24

  const loadMedia = useCallback(async (p: number, f: string) => {
    setLoading(true)
    try {
      const folderParam = f === 'all' ? undefined : f
      const result = await getMediaLibrary(folderParam, p, LIMIT)
      if (result.success && result.data) {
        setItems(result.data.items)
        setTotal(result.data.total)
        setTotalPages(result.data.totalPages)
        setPage(result.data.page)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open && tab === 'vault') {
      loadMedia(1, folder)
    }
  }, [open, tab, folder, loadMedia])

  // Filter by accept type and search
  const filteredItems = items.filter((item) => {
    const typeOk =
      accept === 'all' ||
      (accept === 'image' && item.type.startsWith('image')) ||
      (accept === 'video' && item.type.startsWith('video'))
    const searchOk = !search || item.name.toLowerCase().includes(search.toLowerCase())
    return typeOk && searchOk
  })

  function handleSelect(item: MediaItem) {
    if (selected?.id === item.id) {
      // Double confirm on second click
      onSelect(item.url, item.type)
      onClose()
    } else {
      setSelected(item)
    }
  }

  function handleConfirm() {
    if (!selected) return
    onSelect(selected.url, selected.type)
    onClose()
  }

  async function handleUploadFile(file: File) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4']
    if (!allowed.includes(file.type)) {
      setUploadError('Solo se admite JPG, PNG, WEBP y MP4.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('El archivo excede el límite de 5MB.')
      return
    }

    setUploadError(null)
    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('folder', 'homepage')

      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const json = await res.json()

      if (!res.ok || json.error) {
        setUploadError(json.error ?? 'Error al subir el archivo')
        return
      }

      const url: string = json.url
      const type: string = file.type
      onSelect(url, type)
      onClose()
    } catch {
      setUploadError('Error de red al subir el archivo')
    } finally {
      setUploading(false)
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setUploadDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleUploadFile(file)
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    setUploadDragging(true)
  }

  function handleDragLeave() {
    setUploadDragging(false)
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleUploadFile(file)
    e.target.value = ''
  }

  if (!open) return null

  const acceptAttr =
    accept === 'image'
      ? 'image/jpeg,image/png,image/webp'
      : accept === 'video'
      ? 'video/mp4'
      : 'image/jpeg,image/png,image/webp,video/mp4'

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.85)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="bg-zinc-950 border border-zinc-800 flex flex-col"
        style={{ width: '900px', maxWidth: '98vw', height: '80vh', maxHeight: '700px' }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 shrink-0">
          <div className="w-6 h-6 bg-white flex items-center justify-center shrink-0">
            <ImageIcon size={12} className="text-black" />
          </div>
          <span className="text-white text-[11px] font-bold uppercase tracking-widest flex-1">
            Bóveda de Medios
          </span>
          {accept !== 'all' && (
            <span className="text-[9px] uppercase tracking-widest text-zinc-500 border border-zinc-700 px-2 py-0.5">
              {accept === 'image' ? 'Solo imágenes' : 'Solo videos'}
            </span>
          )}
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800 shrink-0">
          {([
            { key: 'vault' as const, label: 'Bóveda', icon: <FolderOpen size={12} /> },
            { key: 'upload' as const, label: 'Subir nuevo', icon: <Upload size={12} /> },
          ]).map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 px-5 py-2.5 text-[10px] uppercase tracking-widest border-b-2 transition-all ${
                tab === key
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {tab === 'vault' ? (
            <>
              {/* Filters sidebar */}
              <div className="w-40 border-r border-zinc-800 flex flex-col shrink-0">
                <div className="p-2 border-b border-zinc-800">
                  <p className="text-[9px] uppercase tracking-widest text-zinc-600 px-1 mb-1.5">Carpeta</p>
                  {(['all', 'homepage', 'builder', 'products', 'categories', 'uploads'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => { setFolder(f); setPage(1) }}
                      className={`w-full text-left px-2 py-1.5 text-[10px] uppercase tracking-wide transition-colors ${
                        folder === f
                          ? 'bg-zinc-700 text-white'
                          : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
                      }`}
                    >
                      {f === 'all' ? 'Todos' : f}
                    </button>
                  ))}
                </div>

                {/* Stats */}
                <div className="p-2 mt-auto">
                  <p className="text-[9px] text-zinc-600 uppercase tracking-widest">
                    {total} archivo{total !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {/* Grid area */}
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Search bar */}
                <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-800 shrink-0">
                  <Search size={12} className="text-zinc-500 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nombre..."
                    className="flex-1 bg-transparent text-zinc-200 text-[11px] outline-none placeholder:text-zinc-600"
                  />
                </div>

                {/* Grid */}
                <div className="flex-1 overflow-y-auto p-3">
                  {loading ? (
                    <div className="flex items-center justify-center h-40">
                      <Loader2 size={20} className="text-zinc-500 animate-spin" />
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 gap-3 text-zinc-600">
                      <ImageIcon size={28} />
                      <p className="text-[11px] uppercase tracking-widest">Sin medios en esta carpeta</p>
                      <button
                        onClick={() => setTab('upload')}
                        className="text-[10px] border border-zinc-700 px-3 py-1.5 hover:border-zinc-500 hover:text-zinc-400 transition-colors uppercase tracking-wide"
                      >
                        Subir archivo
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' }}>
                      {filteredItems.map((item) => {
                        const isImg = item.type.startsWith('image')
                        const isSelected = selected?.id === item.id
                        return (
                          <button
                            key={item.id}
                            onClick={() => handleSelect(item)}
                            className={`relative group border transition-all overflow-hidden ${
                              isSelected
                                ? 'border-white ring-1 ring-white'
                                : 'border-zinc-800 hover:border-zinc-600'
                            }`}
                            style={{ aspectRatio: '1/1' }}
                            title={item.name}
                          >
                            {isImg ? (
                              <img
                                src={item.thumbnailUrl || item.url}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full bg-zinc-900 flex flex-col items-center justify-center gap-1">
                                <Film size={20} className="text-zinc-500" />
                                <span className="text-[9px] text-zinc-600 uppercase">MP4</span>
                              </div>
                            )}

                            {/* Overlay with name */}
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-end">
                              <p className="w-full px-1.5 py-1 text-[9px] text-white truncate opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wide leading-tight">
                                {item.name}
                              </p>
                            </div>

                            {/* Selection checkmark */}
                            {isSelected && (
                              <div className="absolute top-1 right-1 w-5 h-5 bg-white flex items-center justify-center">
                                <span className="text-black text-[10px] font-black">✓</span>
                              </div>
                            )}

                            {/* Size badge */}
                            {item.size && (
                              <div className="absolute top-1 left-1 bg-zinc-900/80 px-1 text-[8px] text-zinc-400 uppercase">
                                {formatBytes(item.size)}
                              </div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-3 py-2 border-t border-zinc-800 shrink-0">
                    <button
                      onClick={() => { const p = Math.max(1, page - 1); loadMedia(p, folder) }}
                      disabled={page === 1}
                      className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft size={12} />
                      Anterior
                    </button>
                    <span className="text-[10px] text-zinc-500">
                      {page} / {totalPages}
                    </span>
                    <button
                      onClick={() => { const p = Math.min(totalPages, page + 1); loadMedia(p, folder) }}
                      disabled={page === totalPages}
                      className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      Siguiente
                      <ChevronRight size={12} />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Upload Tab */
            <div className="flex-1 flex flex-col items-center justify-center p-8 gap-6">
              <div
                ref={dropRef}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`w-full max-w-lg border-2 border-dashed flex flex-col items-center justify-center gap-4 py-16 cursor-pointer transition-all ${
                  uploadDragging
                    ? 'border-white bg-zinc-800'
                    : 'border-zinc-700 hover:border-zinc-500 bg-zinc-900/50 hover:bg-zinc-900'
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 size={32} className="text-zinc-400 animate-spin" />
                    <p className="text-zinc-400 text-[11px] uppercase tracking-widest">Subiendo...</p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 border border-zinc-700 flex items-center justify-center">
                      <Upload size={24} className="text-zinc-500" />
                    </div>
                    <div className="text-center">
                      <p className="text-zinc-200 text-sm font-bold uppercase tracking-widest mb-1">
                        Arrastra tu archivo aquí
                      </p>
                      <p className="text-zinc-500 text-[11px] uppercase tracking-wide">
                        o haz clic para seleccionar
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {(accept === 'all' || accept === 'image') && (
                        <>
                          <span className="text-[9px] uppercase tracking-widest border border-zinc-700 px-2 py-1 text-zinc-500">JPG</span>
                          <span className="text-[9px] uppercase tracking-widest border border-zinc-700 px-2 py-1 text-zinc-500">PNG</span>
                          <span className="text-[9px] uppercase tracking-widest border border-zinc-700 px-2 py-1 text-zinc-500">WEBP</span>
                        </>
                      )}
                      {(accept === 'all' || accept === 'video') && (
                        <span className="text-[9px] uppercase tracking-widest border border-zinc-700 px-2 py-1 text-zinc-500">MP4</span>
                      )}
                      <span className="text-[9px] uppercase tracking-widest border border-zinc-700 px-2 py-1 text-zinc-500">MAX 5MB</span>
                    </div>
                  </>
                )}
              </div>

              {uploadError && (
                <p className="text-red-400 text-[11px] uppercase tracking-wide border border-red-900 px-3 py-2">
                  {uploadError}
                </p>
              )}

              <p className="text-zinc-600 text-[10px] text-center max-w-sm uppercase tracking-wide leading-relaxed">
                El archivo se subirá a la carpeta <strong className="text-zinc-500">homepage</strong> de la bóveda
                y quedará disponible para reutilizar en otros bloques.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept={acceptAttr}
                className="hidden"
                onChange={handleFileInput}
              />
            </div>
          )}
        </div>

        {/* Footer — only in vault tab */}
        {tab === 'vault' && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-800 shrink-0">
            <div>
              {selected && (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 border border-zinc-700 overflow-hidden shrink-0">
                    {selected.type.startsWith('image') ? (
                      <img src={selected.thumbnailUrl || selected.url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                        <Film size={12} className="text-zinc-500" />
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-200 uppercase tracking-wide truncate max-w-48">{selected.name}</p>
                    <p className="text-[9px] text-zinc-600 uppercase tracking-widest">{formatBytes(selected.size)}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 text-[10px] uppercase tracking-widest transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirm}
                disabled={!selected}
                className="px-5 py-2 bg-white text-black text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Usar seleccionado
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
