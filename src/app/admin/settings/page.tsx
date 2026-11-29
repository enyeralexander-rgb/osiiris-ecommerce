'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Button, Input, Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { getSystemSettings, updateSystemSettings } from '@/actions/admin.actions'
import { getSocialLinks, saveAllSocialLinks, type SocialLink } from '@/actions/social.actions'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'

interface SettingsForm {
  // Exchange Rate
  exchangeRateUSD: number
  // Maintenance
  maintenanceMode: boolean
  maintenanceMessage: string
  // Payment Methods
  paymentPagoMovil: boolean
  paymentTransferencia: boolean
  paymentZelle: boolean
  paymentPaypal: boolean
  paymentZinli: boolean
  paymentEfectivo: boolean
  // Bank Details
  bankName: string
  bankAccountNumber: string
  bankAccountHolder: string
  bankAccountCedula: string
  pagoMovilPhone: string
  pagoMovilBank: string
  pagoMovilCedula: string
  zelleEmail: string
  // Contact
  emailContact: string
  storeName: string
  storeSlogan: string
}

type TabId = 'store' | 'finance' | 'social' | 'maintenance'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>('store')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([])

  const { register, handleSubmit, reset, watch } = useForm<SettingsForm>()

  const watchMaintenanceMode = watch('maintenanceMode')
  const watchPagoMovil = watch('paymentPagoMovil')
  const watchTransferencia = watch('paymentTransferencia')
  const watchZelle = watch('paymentZelle')

  useEffect(() => {
    async function loadAllData() {
      setIsLoading(true)
      try {
        const [settingsRes, socialRes] = await Promise.all([
          getSystemSettings(),
          getSocialLinks()
        ])

        if (settingsRes.success && settingsRes.data) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const data = settingsRes.data as any
          reset({
            exchangeRateUSD: Number(data.exchangeRateUSD),
            maintenanceMode: data.maintenanceMode,
            maintenanceMessage: data.maintenanceMessage || '',
            paymentPagoMovil: data.paymentPagoMovil ?? true,
            paymentTransferencia: data.paymentTransferencia ?? true,
            paymentZelle: data.paymentZelle ?? false,
            paymentPaypal: data.paymentPaypal ?? false,
            paymentZinli: data.paymentZinli ?? false,
            paymentEfectivo: data.paymentEfectivo ?? true,
            bankName: data.bankName || '',
            bankAccountNumber: data.bankAccountNumber || '',
            bankAccountHolder: data.bankAccountHolder || '',
            bankAccountCedula: data.bankAccountCedula || '',
            pagoMovilPhone: data.pagoMovilPhone || '',
            pagoMovilBank: data.pagoMovilBank || '',
            pagoMovilCedula: data.pagoMovilCedula || '',
            zelleEmail: data.zelleEmail || '',
            emailContact: data.emailContact || '',
            storeName: data.storeName || 'OSIIRIS',
            storeSlogan: data.storeSlogan || '',
          })
        }

        if (socialRes.success && socialRes.data) {
          setSocialLinks(socialRes.data)
        }
      } catch (err) {
        console.error('Error loading admin settings:', err)
        toast.error('Error al cargar datos')
      } finally {
        setIsLoading(false)
      }
    }
    loadAllData()
  }, [reset])

  const onSubmit = async (formData: SettingsForm) => {
    setIsSaving(true)
    try {
      // Save global settings
      const settingsResult = await updateSystemSettings(formData)
      
      // Save social links if we are in social tab or want to ensure all are saved
      const socialResult = await saveAllSocialLinks(socialLinks)

      if (settingsResult.success && socialResult.success) {
        toast.success('Configuración centralizada actualizada')
      } else {
        toast.error(settingsResult.error || socialResult.error || 'Error al guardar algunos cambios')
      }
    } catch {
      toast.error('Error inesperado al procesar la centralización')
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateSocial = (platform: string, updates: Partial<SocialLink>) => {
    setSocialLinks(prev => prev.map(link => link.platform === platform ? { ...link, ...updates } : link))
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[--color-accent] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium animate-pulse tracking-widest uppercase">Sincronizando Sistema...</p>
        </div>
      </div>
    )
  }

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'store', label: 'Tienda', icon: '🏛️' },
    { id: 'finance', label: 'Finanzas', icon: '💳' },
    { id: 'social', label: 'Social', icon: '🌐' },
    { id: 'maintenance', label: 'Avanzado', icon: '🛠️' },
  ]

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight uppercase">Centro de Control</h1>
          <p className="text-[--color-muted] font-medium tracking-wide">Gestión centralizada de OSIIRIS Editorial Glass</p>
        </div>
        <div className="flex gap-2 p-1 bg-subtle rounded-none border border-[--color-border]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                px-4 py-2 rounded-none text-sm font-bold tracking-widest transition-all
                ${activeTab === tab.id 
                  ? 'bg-black text-white shadow-xl -translate-y-px' 
                  : 'text-[--color-muted] hover:text-black hover:bg-white/50'}
              `}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 pb-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3 }}
          >
            {/* STORE TAB */}
            {activeTab === 'store' && (
              <div className="space-y-6">
                <Card variant="glass" className="overflow-hidden border-black/5">
                  <CardHeader className="bg-black/5">
                    <CardTitle className="text-xs uppercase tracking-[0.2em] font-black opacity-40">Identidad Digital</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <Input label="Nombre de la Tienda" {...register('storeName')} placeholder="OSIIRIS" />
                      <Input label="Propuesta de Valor (Slogan)" {...register('storeSlogan')} placeholder="Luxury Editorial Glass" />
                    </div>
                    <Input label="Email de Contacto Público" type="email" {...register('emailContact')} placeholder="ventas@osiiris.com" />
                  </CardContent>
                </Card>
              </div>
            )}

            {/* FINANCE TAB */}
            {activeTab === 'finance' && (
              <div className="space-y-6">
                <Card variant="glass" className="overflow-hidden border-[--color-accent]/10">
                  <CardHeader className="bg-[--color-accent]/5">
                    <CardTitle className="text-xs uppercase tracking-[0.2em] font-black text-[--color-accent]">Tasa y Conversión</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-8 space-y-6">
                    <Input 
                      label="Tasa BCV (USD/VES)" 
                      type="number" 
                      step="0.01" 
                      {...register('exchangeRateUSD', { valueAsNumber: true })} 
                    />
                    <div className="p-6 rounded-none bg-black text-white space-y-2 border border-white/10">
                      <p className="text-[10px] uppercase tracking-widest opacity-50">Vista Previa al Cliente</p>
                      <p className="text-2xl font-light italic">
                        $100.00 USD <span className="mx-2">→</span> 
                        <span className="font-bold tracking-tighter">
                          {(100 * (watch('exchangeRateUSD') || 40)).toLocaleString('es-VE', { style: 'currency', currency: 'VES' })}
                        </span>
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card variant="glass" className="overflow-hidden">
                  <CardHeader className="bg-black text-white">
                    <CardTitle className="text-xs uppercase tracking-[0.3em] font-black">Métodos de Recaudación</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-8 space-y-8">
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                      {(['PagoMovil', 'Transferencia', 'Zelle', 'Paypal', 'Zinli', 'Efectivo'] as const).map(method => (
                        <label key={method} className="flex flex-col items-center gap-3 p-4 rounded-none glass-panel cursor-pointer hover:bg-black hover:text-white transition-all group">
                          <input type="checkbox" {...register(`payment${method}` as keyof SettingsForm)} className="hidden" />
                          <div className={`w-3 h-3 rounded-full border-2 border-current ${watch(`payment${method}` as keyof SettingsForm) ? 'bg-current' : ''}`} />
                          <span className="text-[10px] uppercase tracking-widest font-black opacity-60 group-hover:opacity-100">{method}</span>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-6 border-t border-[--color-border] pt-8">
                      {watchPagoMovil && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in duration-500">
                          <Input label="Teléfono Pago Móvil" {...register('pagoMovilPhone')} />
                          <Input label="Banco Receptor" {...register('pagoMovilBank')} />
                          <Input label="Cédula/RIF" {...register('pagoMovilCedula')} />
                        </div>
                      )}
                      {watchTransferencia && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-500">
                          <Input label="Nombre del Banco" {...register('bankName')} />
                          <Input label="Cuenta (20 dígitos)" {...register('bankAccountNumber')} />
                          <Input label="Titular" {...register('bankAccountHolder')} />
                          <Input label="RIF/Cédula" {...register('bankAccountCedula')} />
                        </div>
                      )}
                      {watchZelle && (
                        <Input label="Email Zelle" {...register('zelleEmail')} />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* SOCIAL TAB */}
            {activeTab === 'social' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4">
                  {socialLinks.map((link) => (
                    <Card key={link.platform} variant="glass" className="overflow-hidden group">
                      <CardContent className="py-6 flex flex-col md:flex-row items-center gap-6">
                        <div className="w-12 h-12 flex items-center justify-center rounded-full bg-black text-white text-xl">
                          {link.platform === 'instagram' ? '📸' : link.platform === 'whatsapp' ? '💬' : '🔗'}
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="text-xs uppercase tracking-widest font-black opacity-40">{link.platform}</p>
                          <input 
                            value={link.url}
                            onChange={(e) => handleUpdateSocial(link.platform, { url: e.target.value })}
                            className="w-full bg-transparent border-b border-black/10 focus:border-black py-1 text-sm outline-none transition-all"
                            placeholder={`URL de ${link.platform}`}
                          />
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[8px] uppercase font-black opacity-30">Activo</span>
                            <input 
                              type="checkbox" 
                              checked={link.isActive}
                              onChange={(e) => handleUpdateSocial(link.platform, { isActive: e.target.checked })}
                              className="w-4 h-4"
                            />
                          </div>
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[8px] uppercase font-black opacity-30">Flotante</span>
                            <input 
                              type="checkbox" 
                              checked={link.showInFloating}
                              onChange={(e) => handleUpdateSocial(link.platform, { showInFloating: e.target.checked })}
                              className="w-4 h-4"
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* MAINTENANCE TAB */}
            {activeTab === 'maintenance' && (
              <Card variant="glass" className="overflow-hidden border-orange-500/10">
                <CardHeader className="bg-orange-500/5">
                  <CardTitle className="text-xs uppercase tracking-[0.2em] font-black text-orange-600">Protocolo de Emergencia</CardTitle>
                </CardHeader>
                <CardContent className="pt-8 space-y-6">
                  <label className="flex items-center gap-4 p-4 rounded-none glass-panel cursor-pointer hover:bg-orange-500 hover:text-white transition-all">
                    <input type="checkbox" {...register('maintenanceMode')} className="w-5 h-5 rounded-full" />
                    <span className="text-xs uppercase tracking-[0.15em] font-black">Activar Bloqueo de Mantenimiento</span>
                  </label>
                  {watchMaintenanceMode && (
                    <div className="space-y-2 animate-in slide-in-from-top-2 duration-500">
                      <label className="text-[10px] uppercase tracking-widest font-black opacity-40">Mensaje de Suspensión</label>
                      <textarea 
                        {...register('maintenanceMessage')} 
                        className="w-full bg-subtle rounded-none p-6 text-sm border border-[--color-border] focus:ring-2 focus:ring-orange-500 outline-none h-32"
                        placeholder="Estamos optimizando la experiencia editorial..."
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>

        {/* PERSISTENT ACTIONS */}
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50">
          <Button 
            type="submit" 
            disabled={isSaving} 
            size="lg" 
            className="rounded-full px-12 py-8 bg-black text-white border-2 border-white/20 shadow-2xl hover:scale-105 transition-all text-xs uppercase tracking-[0.4em] font-black"
          >
            {isSaving ? 'Sincronizando...' : 'Publicar Cambios Centralizados'}
          </Button>
        </div>
      </form>
    </div>
  )
}
