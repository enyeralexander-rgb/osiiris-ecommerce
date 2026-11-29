'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { toast } from 'sonner'
import { getAllLegalDocuments, saveLegalDocument } from '@/actions/legal.actions'

interface LegalDocument {
  id?: string
  type: string
  title: string
  content: string
  version: string
  isPublished: boolean
  updatedAt?: Date
}

const documentTypes = [
  { id: 'terms', name: 'Términos y Condiciones', icon: '📋' },
  { id: 'privacy', name: 'Política de Privacidad', icon: '🔒' },
  { id: 'refund', name: 'Política de Devoluciones', icon: '↩️' },
  { id: 'shipping', name: 'Política de Envío', icon: '📦' },
]

export default function LegalDocumentsPage() {
  const [activeDoc, setActiveDoc] = useState<string>('terms')
  const [documents, setDocuments] = useState<Record<string, LegalDocument>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [currentContent, setCurrentContent] = useState('')
  const [currentTitle, setCurrentTitle] = useState('')
  const [currentVersion, setCurrentVersion] = useState('1.0')
  const [isPublished, setIsPublished] = useState(true)

  useEffect(() => {
    loadDocuments()
  }, [])

  useEffect(() => {
    // Load document content when switching tabs
    const doc = documents[activeDoc]
    if (doc) {
      setCurrentTitle(doc.title)
      setCurrentContent(doc.content)
      setCurrentVersion(doc.version)
      setIsPublished(doc.isPublished)
    } else {
      // Default values for new documents
      const docType = documentTypes.find((d) => d.id === activeDoc)
      setCurrentTitle(docType?.name || '')
      setCurrentContent('')
      setCurrentVersion('1.0')
      setIsPublished(false)
    }
  }, [activeDoc, documents])

  const loadDocuments = async () => {
    try {
      const result = await getAllLegalDocuments()
      if (result.success && result.data) {
        const docsMap: Record<string, LegalDocument> = {}
        result.data.forEach((doc) => {
          docsMap[doc.type] = doc
        })
        setDocuments(docsMap)
      }
    } catch (error) {
      console.error('Error loading documents:', error)
      toast.error('Error al cargar los documentos')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const result = await saveLegalDocument({
        type: activeDoc,
        title: currentTitle,
        content: currentContent,
        version: currentVersion,
        isPublished,
      })

      if (result.success) {
        // Update local state
        setDocuments((prev) => ({
          ...prev,
          [activeDoc]: {
            id: documents[activeDoc]?.id,
            type: activeDoc,
            title: currentTitle,
            content: currentContent,
            version: currentVersion,
            isPublished,
            updatedAt: new Date(),
          },
        }))
        toast.success('Documento guardado correctamente')
      } else {
        toast.error(result.error || 'Error al guardar el documento')
      }
    } catch {
      toast.error('Error al guardar el documento')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <svg className="animate-spin w-8 h-8 text-[--color-accent]" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Documentos Legales</h1>
          <p className="text-[--color-muted]">
            Gestiona los términos, políticas y documentos legales de tu tienda
          </p>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Guardando...' : 'Guardar Documento'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Document List */}
        <Card variant="glass" className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Documentos</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <div className="space-y-1">
              {documentTypes.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => setActiveDoc(doc.id)}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-none text-left transition-all
                    ${activeDoc === doc.id 
                      ? 'bg-[--color-accent] text-white' 
                      : 'hover:bg-subtle'}
                  `}
                >
                  <span>{doc.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{doc.name}</p>
                    <p className={`text-xs ${activeDoc === doc.id ? 'text-white/70' : 'text-[--color-muted]'}`}>
                      {documents[doc.id] ? 'v' + documents[doc.id].version : 'Sin crear'}
                    </p>
                  </div>
                  {documents[doc.id]?.isPublished && (
                    <span className={`w-2 h-2 rounded-full ${activeDoc === doc.id ? 'bg-white' : 'bg-[--color-success]'}`} />
                  )}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Editor */}
        <Card variant="glass" className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {documentTypes.find((d) => d.id === activeDoc)?.icon}{' '}
                {documentTypes.find((d) => d.id === activeDoc)?.name}
              </CardTitle>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Input
                    label=""
                    value={currentVersion}
                    onChange={(e) => setCurrentVersion(e.target.value)}
                    className="w-20 text-center"
                    placeholder="1.0"
                  />
                  <span className="text-sm text-[--color-muted]">Versión</span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  <span className="text-sm font-medium">Publicado</span>
                </label>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Título del Documento"
              value={currentTitle}
              onChange={(e) => setCurrentTitle(e.target.value)}
              placeholder="Ej: Términos y Condiciones de Uso"
            />

            <div>
              <label className="block text-sm font-medium mb-2">
                Contenido (HTML permitido)
              </label>
              <textarea
                value={currentContent}
                onChange={(e) => setCurrentContent(e.target.value)}
                rows={15}
                className="w-full px-4 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none resize-none font-mono text-sm"
                placeholder={`<h2>1. Título de la Sección</h2>
<p>Contenido del párrafo...</p>`}
              />
            </div>

            {/* Preview */}
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              className="overflow-hidden"
            >
              <div className="border-t border-[--color-border] pt-4">
                <h4 className="text-sm font-medium mb-2 text-[--color-muted]">Vista Previa:</h4>
                <div 
                  className="prose prose-sm max-w-none p-4 rounded-none bg-subtle"
                  dangerouslySetInnerHTML={{ __html: currentContent || '<p class="text-gray-500">El contenido aparecerá aquí...</p>' }}
                />
              </div>
            </motion.div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
