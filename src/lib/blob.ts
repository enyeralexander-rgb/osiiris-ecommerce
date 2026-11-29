import { put, del, list } from '@vercel/blob'

export interface UploadResult {
  success: boolean
  url?: string
  error?: string
}

export interface DeleteResult {
  success: boolean
  error?: string
}

/**
 * Upload a file to Vercel Blob (Server-side)
 * Note: For client uploads, use the handleUpload API route
 */
export async function uploadFile(
  file: File | Blob,
  filename: string,
  folder: string = 'uploads'
): Promise<UploadResult> {
  try {
    const pathname = `${folder}/${Date.now()}-${filename}`
    
    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: false,
    })
    
    return {
      success: true,
      url: blob.url,
    }
  } catch (error) {
    console.error('Error uploading file:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al subir archivo',
    }
  }
}

/**
 * Delete a file from Vercel Blob
 */
export async function deleteFile(url: string): Promise<DeleteResult> {
  try {
    await del(url)
    return { success: true }
  } catch (error) {
    console.error('Error deleting file:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al eliminar archivo',
    }
  }
}

/**
 * Delete multiple files from Vercel Blob
 */
export async function deleteFiles(urls: string[]): Promise<DeleteResult> {
  try {
    await Promise.all(urls.map(url => del(url)))
    return { success: true }
  } catch (error) {
    console.error('Error deleting files:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al eliminar archivos',
    }
  }
}

/**
 * List files in a folder
 */
export async function listFiles(prefix?: string) {
  try {
    const { blobs } = await list({ prefix })
    return {
      success: true,
      files: blobs,
    }
  } catch (error) {
    console.error('Error listing files:', error)
    return {
      success: false,
      files: [],
      error: error instanceof Error ? error.message : 'Error al listar archivos',
    }
  }
}

/**
 * Validate file type
 */
export function isValidImageType(type: string): boolean {
  const validTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
  ]
  return validTypes.includes(type)
}

/**
 * Validate file size (default max 5MB)
 */
export function isValidFileSize(size: number, maxSizeMB: number = 5): boolean {
  const maxBytes = maxSizeMB * 1024 * 1024
  return size <= maxBytes
}

/**
 * Generate a unique filename
 */
export function generateFilename(originalName: string): string {
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg'
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 8)
  return `${timestamp}-${random}.${extension}`
}
