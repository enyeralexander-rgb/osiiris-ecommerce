'use client'

import { useState, useCallback } from 'react'
import Image from 'next/image'
import { upload } from '@vercel/blob/client'
import { toast } from 'sonner'

interface PaymentUploadProps {
  value: string
  onChange: (url: string) => void
}

export function PaymentUpload({ value, onChange }: PaymentUploadProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  const handleUpload = useCallback(async (file: File) => {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!validTypes.includes(file.type)) {
      toast.error('Solo se permiten imágenes (JPG, PNG, WEBP, GIF)')
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('La imagen no puede superar 5MB')
      return
    }

    setIsUploading(true)
    try {
      const result = await upload(file.name, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        clientPayload: JSON.stringify({ folder: 'payments' }),
      })

      onChange(result.url)
      toast.success('Comprobante subido')
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Error al subir la imagen')
    } finally {
      setIsUploading(false)
    }
  }, [onChange])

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
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUpload(e.dataTransfer.files[0])
    }
  }, [handleUpload])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleUpload(e.target.files[0])
    }
  }, [handleUpload])

  const handleRemove = () => {
    onChange('')
  }

  if (value) {
    return (
      <div className="relative rounded-none overflow-hidden bg-subtle">
        <div className="relative aspect-[4/3]">
          <Image
            src={value}
            alt="Comprobante de pago"
            fill
            className="object-contain"
          />
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={handleRemove}
            className="px-4 py-2 bg-[--color-error] text-white rounded-none font-medium"
          >
            Eliminar
          </button>
        </div>
        <div className="p-2 flex items-center justify-center gap-2 text-xs text-[--color-success]">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Comprobante cargado
        </div>
      </div>
    )
  }

  return (
    <div
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      className={`
        relative rounded-none border-2 border-dashed transition-colors
        ${dragActive 
          ? 'border-[--color-accent] bg-[--color-accent]/5' 
          : 'border-subtle hover:border-[--color-accent]/50'
        }
        ${isUploading ? 'pointer-events-none opacity-70' : ''}
      `}
    >
      <label className="flex flex-col items-center justify-center p-8 cursor-pointer">
        <input
          type="file"
          accept="image/*"
          onChange={handleChange}
          className="sr-only"
          disabled={isUploading}
        />
        
        {isUploading ? (
          <>
            <div className="w-12 h-12 rounded-full border-2 border-[--color-accent] border-t-transparent animate-spin mb-3" />
            <p className="text-sm text-[--color-muted]">Subiendo...</p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-subtle flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-[--color-muted]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="font-medium text-sm mb-1">Subir comprobante</p>
            <p className="text-xs text-[--color-muted]">
              Arrastra o haz click para seleccionar
            </p>
            <p className="text-xs text-[--color-muted] mt-1">
              JPG, PNG, WEBP hasta 5MB
            </p>
          </>
        )}
      </label>
    </div>
  )
}
