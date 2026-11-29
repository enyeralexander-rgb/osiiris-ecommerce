'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { createCampaign, toggleCampaignStatus } from '@/actions/campaign.actions'
import { toast } from 'sonner'

interface Campaign {
  id: string
  name: string
  slug: string
  destinationUrl: string
  clicks: number
  registrations: number
  purchases: number
  isActive: boolean
  createdAt: string
  ordersCount: number
}

interface CampaignsManagerProps {
  initialCampaigns: Campaign[]
}

export function CampaignsManager({ initialCampaigns }: CampaignsManagerProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns)
  const [showModal, setShowModal] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    destinationUrl: '/',
  })

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value
    setFormData({
      ...formData,
      name,
      slug: generateSlug(name),
    })
  }

  const handleCreateCampaign = async () => {
    if (!formData.name || !formData.slug) {
      toast.error('Nombre y slug son requeridos')
      return
    }

    setIsCreating(true)
    try {
      const result = await createCampaign({
        name: formData.name,
        slug: formData.slug,
        destinationUrl: formData.destinationUrl || '/',
        isActive: true,
      })

      if (result.success && result.data) {
        setCampaigns(prev => [{
          id: result.data!.id,
          name: result.data!.name,
          slug: result.data!.slug,
          destinationUrl: result.data!.destinationUrl,
          clicks: 0,
          registrations: 0,
          purchases: 0,
          isActive: true,
          createdAt: new Date().toISOString(),
          ordersCount: 0,
        }, ...prev])
        setShowModal(false)
        setFormData({ name: '', slug: '', destinationUrl: '/' })
        toast.success('Campaña creada exitosamente')
      } else {
        toast.error(result.error || 'Error al crear la campaña')
      }
    } catch {
      toast.error('Error al crear la campaña')
    } finally {
      setIsCreating(false)
    }
  }

  const handleToggleStatus = async (campaignId: string, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click
    try {
      const result = await toggleCampaignStatus(campaignId)
      if (result.success) {
        setCampaigns(prev => 
          prev.map(c => c.id === campaignId ? { ...c, isActive: !c.isActive } : c)
        )
        toast.success('Estado actualizado')
      } else {
        toast.error(result.error || 'Error al actualizar')
      }
    } catch {
      toast.error('Error al actualizar')
    }
  }

  const handleCopyLink = async (slug: string) => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
    const link = `${baseUrl}/c/${slug}`
    
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Link copiado al portapapeles')
    } catch {
      toast.error('No se pudo copiar el link')
    }
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Campañas de Marketing</h1>
          <p className="text-[--color-muted]">
            Rastrea el rendimiento de tus enlaces de campaña
          </p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          + Crear Campaña
        </Button>
      </div>

      {/* Campaigns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {campaigns.map((campaign) => (
          <Card 
            key={campaign.id} 
            variant="glass"
            className="cursor-pointer hover:ring-2 hover:ring-[--color-accent]/50 transition-all"
            onClick={() => handleCopyLink(campaign.slug)}
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{campaign.name}</CardTitle>
                <div className="p-2 rounded-none bg-subtle text-[--color-muted]">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                </div>
              </div>
              <p className="text-sm text-[--color-muted] font-mono">/c/{campaign.slug}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 rounded-none bg-subtle">
                  <p className="text-2xl font-bold text-[--color-accent]">{campaign.clicks}</p>
                  <p className="text-xs text-[--color-muted]">Clicks</p>
                </div>
                <div className="text-center p-3 rounded-none bg-subtle">
                  <p className="text-2xl font-bold text-[--color-success]">{campaign.registrations}</p>
                  <p className="text-xs text-[--color-muted]">Registros</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 rounded-none bg-subtle">
                  <p className="text-2xl font-bold text-black">{campaign.purchases}</p>
                  <p className="text-xs text-[--color-muted]">Compras</p>
                </div>
                <div className="text-center p-3 rounded-none bg-subtle">
                  <p className="text-lg font-bold text-[--color-warning]">
                    {campaign.clicks > 0 
                      ? ((campaign.purchases / campaign.clicks) * 100).toFixed(1) 
                      : 0}%
                  </p>
                  <p className="text-xs text-[--color-muted]">Conversión</p>
                </div>
              </div>

              <div className="pt-4 border-t border-[--color-border]">
                <p className="text-sm text-[--color-muted]">Destino</p>
                <p className="text-sm font-mono truncate">{campaign.destinationUrl}</p>
              </div>

              <div className="flex items-center justify-between text-xs text-[--color-muted]">
                <span>Creada: {new Date(campaign.createdAt).toLocaleDateString('es-VE')}</span>
                <button
                  onClick={(e) => handleToggleStatus(campaign.id, e)}
                  className={`px-2 py-1 rounded-full transition-colors ${
                    campaign.isActive 
                      ? 'bg-[--color-success]/20 text-[--color-success] hover:bg-[--color-success]/30' 
                      : 'bg-[--color-error]/20 text-[--color-error] hover:bg-[--color-error]/30'
                  }`}
                >
                  {campaign.isActive ? 'Activa' : 'Inactiva'}
                </button>
              </div>
            </CardContent>
          </Card>
        ))}

        {campaigns.length === 0 && (
          <Card variant="glass" className="col-span-full">
            <CardContent className="py-12 text-center">
              <p className="text-[--color-muted] mb-4">No hay campañas creadas todavía</p>
              <Button onClick={() => setShowModal(true)}>
                Crear tu primera campaña
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create Campaign Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <Card variant="glass">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Nueva Campaña</CardTitle>
                    <button
                      onClick={() => setShowModal(false)}
                      className="p-1 rounded hover:bg-subtle"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    label="Nombre de la Campaña"
                    value={formData.name}
                    onChange={handleNameChange}
                    placeholder="Ej: Instagram Verano 2026"
                  />

                  <div>
                    <label className="block text-sm font-medium mb-2">Slug (URL)</label>
                    <div className="flex items-center gap-2">
                      <span className="text-[--color-muted]">/c/</span>
                      <Input
                        label=""
                        value={formData.slug}
                        onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                        placeholder="instagram-verano-2026"
                        className="flex-1"
                      />
                    </div>
                    <p className="text-xs text-[--color-muted] mt-1">
                      URL completa: {typeof window !== 'undefined' ? window.location.origin : ''}/c/{formData.slug}
                    </p>
                  </div>

                  <Input
                    label="URL de Destino"
                    value={formData.destinationUrl}
                    onChange={(e) => setFormData({ ...formData, destinationUrl: e.target.value })}
                    placeholder="/catalogo o /colecciones/verano"
                  />

                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="secondary"
                      onClick={() => setShowModal(false)}
                      className="flex-1"
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleCreateCampaign}
                      disabled={isCreating || !formData.name || !formData.slug}
                      className="flex-1"
                    >
                      {isCreating ? 'Creando...' : 'Crear Campaña'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
