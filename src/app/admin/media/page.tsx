'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import Image from 'next/image'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { MediaUpload } from '@/components/admin/MediaUpload'
import { getMediaLibrary, getMediaFolders, createMedia, updateMedia, deleteMedia, deleteMultipleMedia, moveMultipleMedia } from '@/actions/media.actions'
import { toast } from 'sonner'

interface MediaItem {
  id: string
  name: string
  type: string
  url: string
  thumbnailUrl: string | null
  size: number | null
  width: number | null
  height: number | null
  alt: string | null
  folder: string
  createdAt: Date
}

function MediaLibraryContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const pageParam = searchParams.get('page')
  const [page, setPage] = useState(pageParam ? parseInt(pageParam, 10) : 1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)

  const [media, setMedia] = useState<MediaItem[]>([])
  const [folders, setFolders] = useState<string[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  useEffect(() => {
    const p = searchParams.get('page')
    if (p) {
      setPage(parseInt(p, 10))
    }
  }, [searchParams])

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return
    setPage(newPage)
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', newPage.toString())
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const loadMedia = useCallback(async () => {
    setIsLoading(true)
    try {
      const folder = selectedFolder === 'all' ? undefined : selectedFolder
      const [mediaResult, foldersResult] = await Promise.all([
        getMediaLibrary(folder, page, 30),
        getMediaFolders(),
      ])

      if (mediaResult.success && mediaResult.data) {
        setMedia(mediaResult.data.items || [])
        setTotalPages(mediaResult.data.totalPages || 1)
        setTotalItems(mediaResult.data.total || 0)
      }
      if (foldersResult.success) {
        setFolders(foldersResult.data || [])
      }
    } catch (error) {
      console.error('Error loading media:', error)
      toast.error('Error al cargar la biblioteca', {
        style: { background: '#000', color: '#fff', borderRadius: '0' }
      })
    } finally {
      setIsLoading(false)
    }
  }, [selectedFolder, page])

  useEffect(() => {
    loadMedia()
  }, [loadMedia])

  const handleFolderChange = (folder: string) => {
    setSelectedFolder(folder)
    setPage(1)
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', '1')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const handleUploadComplete = async (urls: string[]) => {
    for (const url of urls) {
      const urlParts = url.split('/')
      const fileName = urlParts[urlParts.length - 1]
      const isVideo = /\.(mp4|webm|mov|avi)$/i.test(url)

      const result = await createMedia({
        name: fileName,
        type: isVideo ? 'video' : 'image',
        url,
        folder: selectedFolder === 'all' ? 'general' : selectedFolder,
      })

      if (!result.success) {
        toast.error(`Error al guardar ${fileName}`, {
          style: { background: '#000', color: '#fff', borderRadius: '0' }
        })
      }
    }
    
    loadMedia()
    setIsUploading(false)
  }

  const handleDelete = async (item: MediaItem) => {
    if (!confirm(`¿Eliminar "${item.name}"?`)) return

    const result = await deleteMedia(item.id)
    if (result.success) {
      toast.success('Archivo eliminado', {
        style: { background: '#000', color: '#fff', borderRadius: '0' }
      })
      setSelectedMedia(null)
      loadMedia()
    } else {
      toast.error(result.error || 'Error al eliminar', {
        style: { background: '#000', color: '#fff', borderRadius: '0' }
      })
    }
  }

  const handleUpdateAlt = async (item: MediaItem, alt: string) => {
    const result = await updateMedia(item.id, { alt })
    if (result.success) {
      toast.success('Meta SEO actualizado', {
         style: { background: '#000', color: '#fff', borderRadius: '0' }
      })
      loadMedia()
    }
  }

  const toggleSelection = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id))
    } else {
      setSelectedIds([...selectedIds, id])
    }
  }

  const clearSelection = () => setSelectedIds([])

  const handleBulkDelete = async () => {
    if (!confirm(`¿Eliminar definitivamente ${selectedIds.length} archivos?`)) return
    
    setIsLoading(true)
    const result = await deleteMultipleMedia(selectedIds)
    if (result.success) {
      toast.success(result.message, { style: { background: '#000', color: '#fff', borderRadius: '0' } })
    } else {
      toast.error(result.message || 'Error al eliminar múltiples archivos', { style: { background: '#000', color: '#fff', borderRadius: '0' } })
    }
    clearSelection()
    loadMedia()
  }

  const handleBulkMove = async (newFolder: string) => {
    setIsLoading(true)
    const result = await moveMultipleMedia(selectedIds, newFolder)
    if (result.success) {
       toast.success(result.message, { style: { background: '#000', color: '#fff', borderRadius: '0' } })
    } else {
       toast.error(result.message || 'Error al mover archivos', { style: { background: '#000', color: '#fff', borderRadius: '0' } })
    }
    clearSelection()
    loadMedia()
  }

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url)
    toast.success('URL COPIADA AL PORTAPAPELES', {
      style: { background: '#000', color: '#fff', border: '1px solid #333', borderRadius: '0' },
      duration: 2000
    })
  }

  const filteredMedia = media.filter(item =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.alt?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return 'N/A'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const isVideo = (url: string) => /\.(mp4|webm|mov|avi)$/i.test(url)

  return (
    <div className="space-y-8 bg-white text-black min-h-screen">
      <div className="flex items-center justify-between pb-4 border-b border-black/10">
        <div>
          <h1 className="text-3xl font-serif tracking-tight text-black">MEDIA LIBRARY</h1>
          <p className="text-sm text-black/60 uppercase tracking-widest mt-1">
            Gestión de Recursos Globales
          </p>
        </div>
        <Button onClick={() => setIsUploading(true)} className="!rounded-none bg-black text-white hover:bg-black/80 px-8 py-6 font-medium tracking-widest uppercase">
          Subir Archivos
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Buscar por nombre..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="rounded-none border-black/10 focus-visible:ring-black focus-visible:ring-offset-0 bg-white"
          />
        </div>
        <select
          value={selectedFolder}
          onChange={(e) => handleFolderChange(e.target.value)}
          className="px-4 py-3 bg-white border border-black/10 focus:border-black focus:outline-none transition-colors uppercase text-xs tracking-widest cursor-pointer"
        >
          <option value="all">TODAS LAS CARPETAS</option>
          {folders.map(folder => (
            <option key={folder} value={folder}>
              {folder.toUpperCase()}
            </option>
          ))}
        </select>
        <div className="flex gap-px bg-black/10 p-px">
          <button
            onClick={() => setViewMode('grid')}
            className={`px-6 py-3 transition-colors text-xs font-medium tracking-widest uppercase ${viewMode === 'grid' ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5'}`}
          >
            GRID
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`px-6 py-3 transition-colors text-xs font-medium tracking-widest uppercase ${viewMode === 'list' ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5'}`}
          >
            LIST
          </button>
        </div>
      </div>

      {/* Modal de Upload */}
      <AnimatePresence>
        {isUploading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-md"
            onClick={() => setIsUploading(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-black/10 p-8 max-w-2xl w-full mx-4 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8 border-b border-black/10 pb-4">
                <h3 className="text-xl font-serif tracking-widest uppercase">Subir Archivos</h3>
                <button onClick={() => setIsUploading(false)} className="text-black/50 hover:text-black transition-colors">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <MediaUpload
                onUploadComplete={handleUploadComplete}
                folder={selectedFolder === 'all' ? 'general' : selectedFolder}
                maxFiles={30}
                acceptVideo={true}
              />
              <p className="text-xs text-black/50 mt-6 text-center uppercase tracking-widest">
                Imágenes max 5MB • Videos max 50MB • MAX 30 a la vez
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Media Content */}
      <div className="bg-white border border-black/10 p-6">
        <div className="flex justify-between items-center mb-6">
           <h2 className="text-sm uppercase tracking-widest font-medium text-black/60">
             {totalItems} ARCHIVO{totalItems !== 1 ? 'S' : ''} EN TOTAL
           </h2>
        </div>
        
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 py-8">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="aspect-square bg-black/5 animate-pulse" />
            ))}
          </div>
        ) : filteredMedia.length === 0 ? (
          <div className="text-center py-20 border border-black/5">
            <p className="text-black/40 uppercase tracking-widest text-sm mb-6">NO HAY ARCHIVOS EN ESTA CARPETA</p>
            <Button className="!rounded-none bg-black text-white px-8 uppercase tracking-widest text-xs" onClick={() => setIsUploading(true)}>
              NUEVO ARCHIVO
            </Button>
          </div>
        ) : (
          <div className={viewMode === 'grid' 
            ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
            : "space-y-px bg-black/5"
          }>
            {filteredMedia.map((item) => (
              <motion.div
                key={item.id}
                layoutId={item.id}
                whileHover={{ scale: viewMode === 'grid' ? 1.01 : 1 }}
                className={`
                  group
                  ${viewMode === 'grid' 
                    ? 'relative aspect-square cursor-pointer' 
                    : 'relative flex items-center gap-4 p-4 cursor-pointer bg-white hover:bg-black/5'
                  }
                  border transition-colors outline-none
                  ${selectedMedia?.id === item.id || selectedIds.includes(item.id)
                    ? 'border-black' 
                    : 'border-black/5 hover:border-black/30'}
                `}
                onClick={() => setSelectedMedia(item)}
              >
                <div 
                  className={`absolute top-2 left-2 z-10 w-5 h-5 border flex items-center justify-center transition-all duration-200 cursor-pointer shadow-sm
                    ${selectedIds.includes(item.id) ? 'bg-black border-black text-white opacity-100' : 'bg-white/90 border-black/20 opacity-0 group-hover:opacity-100'}`}
                  onClick={(e) => toggleSelection(item.id, e)}
                >
                  {selectedIds.includes(item.id) && (
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                {viewMode === 'grid' ? (
                  <>
                    {isVideo(item.url) ? (
                      <video src={item.url} className="w-full h-full object-cover" />
                    ) : (
                      <Image
                        src={item.url}
                        alt={item.alt || item.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                      />
                    )}
                    {isVideo(item.url) && (
                      <div className="absolute top-2 right-2 bg-black px-2 py-1 text-white text-[10px] uppercase tracking-widest">
                        VIDEO
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 bg-black/5 shrink-0 relative flex items-center justify-center">
                      {isVideo(item.url) ? (
                        <video src={item.url} className="w-full h-full object-cover" />
                      ) : (
                        <Image src={item.url} alt={item.alt || item.name} fill className="object-cover" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{item.name}</p>
                      <p className="text-xs text-black/50 uppercase tracking-widest mt-1">
                        {formatFileSize(item.size)} • {item.type}
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            ))}
          </div>
        )}

        {/* Paginación Vogue */}
        {!isLoading && totalPages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-12 mb-4 border-t border-black/10 pt-8">
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 1}
              className="px-6 py-3 border border-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-black uppercase text-xs tracking-widest font-medium"
            >
              Anterior
            </button>
            <span className="text-sm font-serif tracking-widest">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page === totalPages}
              className="px-6 py-3 border border-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-black uppercase text-xs tracking-widest font-medium"
            >
              Siguiente
            </button>
          </div>
        )}
      </div>

      {/* Floating Action Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-black text-white px-6 py-4 flex items-center gap-6 shadow-2xl z-50 border border-white/10 w-[max-content]"
          >
             <span className="text-xs font-medium tracking-widest uppercase truncate">
               {selectedIds.length} SELECCIONADOS
             </span>
             <div className="flex items-center gap-4 border-l border-white/20 pl-6">
                <select 
                  className="bg-transparent text-xs font-medium tracking-widest uppercase outline-none cursor-pointer border-r border-white/20 pr-4"
                  onChange={(e) => { 
                    if(e.target.value) { handleBulkMove(e.target.value); e.target.value = ''; } 
                  }}
                  defaultValue=""
                >
                  <option value="" disabled className="text-black">MOVER A...</option>
                  <option value="general" className="text-black">GENERAL</option>
                  {folders.map(f => (
                    <option key={f} value={f} className="text-black">{f.toUpperCase()}</option>
                  ))}
                </select>

                <button 
                  onClick={handleBulkDelete}
                  className="text-white hover:text-[--color-error] transition-colors uppercase text-xs font-medium tracking-widest pr-4 border-r border-white/20 flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  BORRAR
                </button>
                <button
                  onClick={clearSelection}
                  className="text-white/50 hover:text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel de Detalles */}
      <AnimatePresence>
        {selectedMedia && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="fixed right-0 top-0 h-full w-[400px] bg-white border-l border-black/10 p-8 z-40 overflow-y-auto shadow-2xl"
          >
            <div className="flex justify-between items-center mb-8 border-b border-black/10 pb-4">
              <h3 className="font-serif tracking-widest uppercase text-lg">Inspector</h3>
              <button 
                onClick={() => setSelectedMedia(null)}
                className="text-black/50 hover:text-black transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-6">
              <div className="aspect-square relative bg-black/5">
                {isVideo(selectedMedia.url) ? (
                  <video src={selectedMedia.url} controls className="w-full h-full object-contain" />
                ) : (
                  <Image
                    src={selectedMedia.url}
                    alt={selectedMedia.alt || selectedMedia.name}
                    fill
                    className="object-contain"
                  />
                )}
              </div>
              
              <Button
                className="w-full !rounded-none bg-black text-white hover:bg-black/80 py-6 uppercase tracking-widest text-xs"
                onClick={() => handleCopyUrl(selectedMedia.url)}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                COPIAR ENLACE
              </Button>

              <div className="space-y-5 pt-4 border-t border-black/10">
                <div>
                  <label className="text-[10px] text-black/50 uppercase tracking-widest">Archivo</label>
                  <p className="font-medium text-sm mt-1 truncate">{selectedMedia.name}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-black/50 uppercase tracking-widest">Tipo</label>
                    <p className="text-sm mt-1 uppercase">{selectedMedia.type}</p>
                  </div>
                  <div>
                    <label className="text-[10px] text-black/50 uppercase tracking-widest">Tamaño</label>
                    <p className="text-sm mt-1">{formatFileSize(selectedMedia.size)}</p>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-black/50 uppercase tracking-widest block mb-2">
                    Metadato SEO (Alt)
                  </label>
                  <Input
                    value={selectedMedia.alt || ''}
                    onChange={(e) => {
                      setSelectedMedia({ ...selectedMedia, alt: e.target.value })
                    }}
                    onBlur={(e) => handleUpdateAlt(selectedMedia, e.target.value)}
                    placeholder="Descripción para SEO..."
                    className="rounded-none border-black/20 focus-visible:ring-black rounded-none bg-white text-sm"
                  />
                </div>
              </div>

              <div className="pt-8 border-t border-black/10">
                <Button
                  variant="ghost"
                  className="w-full text-[--color-error] hover:bg-[--color-error] hover:text-[--color-error] !rounded-none uppercase tracking-widest text-xs py-6"
                  onClick={() => handleDelete(selectedMedia)}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  ELIMINAR DEFINITIVAMENTE
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function MediaLibraryPage() {
  return (
    <Suspense fallback={<div className="p-8 animate-pulse bg-black/5 h-screen w-full" />}>
      <MediaLibraryContent />
    </Suspense>
  )
}
