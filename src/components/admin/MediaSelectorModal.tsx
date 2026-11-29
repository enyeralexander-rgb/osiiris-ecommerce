'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui'
import { getMediaLibrary, getMediaFolders } from '@/actions/media.actions'
import Image from 'next/image'

interface MediaItem {
  id: string
  name: string
  url: string
  thumbnailUrl: string | null
  folder: string
}

interface MediaSelectorModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (url: string) => void
  currentValue?: string
}

export function MediaSelectorModal({ isOpen, onClose, onSelect, currentValue }: MediaSelectorModalProps) {
  const [media, setMedia] = useState<MediaItem[]>([])
  const [folders, setFolders] = useState<string[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>('products')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedUrl, setSelectedUrl] = useState<string | undefined>(currentValue)

  useEffect(() => {
    if (isOpen) {
      loadData()
    }
  }, [isOpen, selectedFolder])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [mediaResult, foldersResult] = await Promise.all([
        getMediaLibrary(selectedFolder, 1, 100),
        getMediaFolders(),
      ])
      if (mediaResult.success && mediaResult.data) {
        setMedia(mediaResult.data.items || [])
      }
      if (foldersResult.success) {
        setFolders(foldersResult.data || [])
      }
    } catch (error) {
      console.error('Error loading media:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSelect = () => {
    if (selectedUrl) {
      onSelect(selectedUrl)
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[80vh] overflow-hidden rounded-none
            bg-[--color-background]
            border border-[--color-border]
            shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[--color-border]">
            <h2 className="text-lg font-semibold text-[--color-foreground]">
              Seleccionar Imagen de Biblioteca
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-none hover:bg-[rgba(0,0,0,0.05)] transition-colors"
            >
              <svg className="w-5 h-5 text-[--color-foreground]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Folders */}
          <div className="p-4 border-b border-[--color-border]">
            <div className="flex flex-wrap gap-2">
              {folders.map((folder) => (
                <button
                  key={folder}
                  onClick={() => setSelectedFolder(folder)}
                  className={`
                    px-3 py-1.5 rounded-none text-sm font-medium transition-all
                    ${selectedFolder === folder
                      ? 'bg-[--color-accent] text-white'
                      : 'bg-[rgba(0,0,0,0.05)] text-[--color-foreground] hover:bg-[rgba(0,0,0,0.1)]'
                    }
                  `}
                >
                  {folder.charAt(0).toUpperCase() + folder.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Grid */}
          <div className="p-4 overflow-y-auto max-h-[50vh]">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <svg className="animate-spin w-8 h-8 text-[--color-accent]" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
            ) : media.length === 0 ? (
              <div className="text-center py-12 text-[--color-muted]">
                <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p>No hay imágenes en esta carpeta</p>
                <p className="text-sm mt-1">Sube imágenes desde la biblioteca de medios</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {media.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedUrl(item.url)}
                    className={`
                      relative aspect-square rounded-none overflow-hidden border-2 transition-all
                      ${selectedUrl === item.url
                        ? 'border-[--color-accent] ring-2 ring-[--color-accent]/50 scale-[1.03]'
                        : 'border-[--color-border] hover:border-[--color-accent]/50'}
                    `}
                  >
                    <Image
                      src={item.thumbnailUrl || item.url}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 33vw, 20vw"
                    />
                    {selectedUrl === item.url && (
                      <div className="absolute inset-0 bg-[--color-accent]/20 flex items-center justify-center">
                        <svg className="w-8 h-8 text-white drop-shadow-lg" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-4 border-t border-[--color-border]">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={handleSelect} disabled={!selectedUrl}>
              Seleccionar
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
