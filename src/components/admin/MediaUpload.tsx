'use client'

import { useState, useCallback } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'

interface MediaUploadProps {
  onUploadComplete: (urls: string[]) => void
  folder?: string
  maxFiles?: number
  acceptVideo?: boolean
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024  // 5MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024  // 50MB
const DEFAULT_MAX_FILES = 30

export function MediaUpload({ 
  onUploadComplete, 
  folder = 'uploads', 
  maxFiles = DEFAULT_MAX_FILES,
  acceptVideo = true 
}: MediaUploadProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ uploaded: number; total: number } | null>(null)
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([])

  const validateFile = useCallback((file: File): string | null => {
    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')

    if (!isImage && !isVideo) {
      return `${file.name}: Solo se permiten imágenes y videos`
    }

    if (!acceptVideo && isVideo) {
      return `${file.name}: Solo se permiten imágenes`
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      return `${file.name}: Las imágenes deben ser menores a 5MB`
    }

    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      return `${file.name}: Los videos deben ser menores a 50MB`
    }

    return null
  }, [acceptVideo])

  const handleUpload = useCallback(async (files: FileList) => {
    const fileArray = Array.from(files)
    
    // Limit number of files
    if (fileArray.length > maxFiles) {
      toast.error(`Máximo ${maxFiles} archivos a la vez`)
      return
    }

    // Validate all files first
    const errors: string[] = []
    fileArray.forEach(file => {
      const error = validateFile(file)
      if (error) errors.push(error)
    })

    if (errors.length > 0) {
      errors.forEach(error => toast.error(error))
      return
    }

    setIsUploading(true)
    setUploadProgress({ uploaded: 0, total: fileArray.length })
    const successUrls: string[] = []

    try {
      for (let i = 0; i < fileArray.length; i++) {
        const file = fileArray[i]
        const isVideo = file.type.startsWith('video/')
        const subFolder = isVideo ? 'videos' : folder

        try {
          const formData = new FormData()
          formData.append('file', file)
          formData.append('folder', subFolder)

          const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
          })

          if (!response.ok) {
            const errorData = await response.json()
            throw new Error(errorData.error || 'Server rejected upload')
          }

          const blob = await response.json()
          successUrls.push(blob.url)
          setUploadProgress({ uploaded: i + 1, total: fileArray.length })
        } catch (error) {
          console.error(`Error uploading ${file.name}:`, error)
          toast.error(`Error al procesar: ${file.name}`, {
            style: { background: '#000', color: '#fff', borderRadius: '0' }
          })
        }
      }

      if (successUrls.length > 0) {
        setUploadedUrls(prev => [...prev, ...successUrls])
        onUploadComplete(successUrls)
        toast.success(`${successUrls.length} archivo(s) subido(s) correctamente`)
      }
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Error al subir archivos')
    } finally {
      setIsUploading(false)
      setUploadProgress(null)
    }
  }, [folder, maxFiles, onUploadComplete, validateFile])

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files)
    }
  }, [handleUpload])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleUpload(e.target.files)
    }
  }, [handleUpload])

  const acceptTypes = acceptVideo 
    ? 'image/*,video/mp4,video/webm,video/quicktime' 
    : 'image/*'

  return (
    <div className="space-y-4">
      <label
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`
          flex flex-col items-center justify-center w-full min-h-[200px] rounded-none border-2 border-dashed
          cursor-pointer transition-all duration-200
          ${dragActive
            ? 'border-[--color-accent] bg-[--color-accent]/10'
            : 'border-[--color-border] hover:border-white/40 hover:bg-subtle'
          }
          ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input
          type="file"
          accept={acceptTypes}
          onChange={handleChange}
          disabled={isUploading}
          multiple
          className="hidden"
        />

        {isUploading && uploadProgress ? (
          <div className="flex flex-col items-center justify-center p-8 border border-black/10 bg-white/50 backdrop-blur-sm w-full h-full">
            <div className="w-8 h-8 rounded-full border border-black/10 border-t-black animate-spin mb-4" />
            <span className="text-xs font-medium tracking-widest text-black uppercase mb-3">
              Procesando en Servidor {uploadProgress.uploaded} / {uploadProgress.total}
            </span>
            <div className="w-48 h-px bg-black/10 relative overflow-hidden">
              <div 
                className="absolute top-0 left-0 h-full bg-black transition-all duration-300"
                style={{ width: `${(uploadProgress.uploaded / uploadProgress.total) * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center p-6">
            <div className="w-14 h-14 rounded-none bg-[--color-accent]/10 flex items-center justify-center">
              <svg className="w-7 h-7 text-[--color-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <p className="font-medium text-lg">Arrastra archivos o haz clic</p>
              <p className="text-sm text-[--color-muted] mt-1">
                {acceptVideo ? 'Imágenes (5MB) y videos (50MB)' : 'Imágenes hasta 5MB'}
              </p>
              <p className="text-xs text-[--color-muted] mt-1">
                Máximo {maxFiles} archivos a la vez
              </p>
            </div>
          </div>
        )}
      </label>

      {/* Preview of uploaded files */}
      {uploadedUrls.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {uploadedUrls.slice(-8).map((url, index) => (
            <div key={index} className="relative aspect-square rounded-none overflow-hidden bg-subtle">
              {url.match(/\.(mp4|webm|mov|avi)$/i) ? (
                <video src={url} className="w-full h-full object-cover" />
              ) : (
                <Image src={url} alt={`Upload ${index}`} fill className="object-cover" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
