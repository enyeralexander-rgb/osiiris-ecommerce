'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { getShippingStates, updateShippingStates, getSystemSettings, updateSystemSettings } from '@/actions/admin.actions'
import { toast } from 'sonner'
import type { ShippingStateConfig } from '@/actions/admin.actions'

export default function ShippingStatesPage() {
  const [allStates, setAllStates] = useState<string[]>([])
  const [enabledStates, setEnabledStates] = useState<ShippingStateConfig[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const [shippingEnabled, setShippingEnabled] = useState(true)
  const [freeShippingMinUSD, setFreeShippingMinUSD] = useState<number | string>('')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const [statesResult, settingsResult] = await Promise.all([
      getShippingStates(),
      getSystemSettings()
    ])

    if (statesResult.success && statesResult.data) {
      setAllStates(statesResult.data.allStates)
      setEnabledStates(statesResult.data.enabledStates)
    } else {
      toast.error(statesResult.error || 'Error al cargar estados')
    }

    if (settingsResult.success && settingsResult.data) {
      const data = settingsResult.data as any
      setShippingEnabled(data.shippingEnabled ?? true)
      setFreeShippingMinUSD(data.freeShippingMinUSD ?? '')
    }

    setIsLoading(false)
  }

  const handleToggleState = (state: string) => {
    setEnabledStates(prev => {
      if (prev.some(s => s.state === state)) {
        return prev.filter(s => s.state !== state)
      } else {
        return [...prev, { state, priceUSD: 5 }]
      }
    })
  }

  const handlePriceChange = (state: string, newPrice: string) => {
    setEnabledStates(prev => prev.map(s =>
      s.state === state ? { ...s, priceUSD: Number(newPrice) } : s
    ))
  }

  const handleToggleAll = () => {
    if (enabledStates.length === allStates.length) {
      setEnabledStates([])
    } else {
      setEnabledStates(allStates.map(state => ({ state, priceUSD: 5 })))
    }
  }

  const handleSave = async () => {
    if (enabledStates.length === 0) {
      toast.error('Debes habilitar al menos un estado')
      return
    }

    setIsSaving(true)
    const result = await updateShippingStates(enabledStates)

    const settingsResult = await updateSystemSettings({
      shippingEnabled,
      freeShippingMinUSD: freeShippingMinUSD === '' ? null : Number(freeShippingMinUSD)
    })

    if (result.success && settingsResult.success) {
      toast.success('Configuración de envíos actualizada')
    } else {
      toast.error(result.error || settingsResult.error || 'Error al guardar')
    }
    setIsSaving(false)
  }

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        {/* Header skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="animate-pulse bg-black/5 border border-black/10 h-8 w-64" />
            <div className="animate-pulse bg-black/5 border border-black/10 h-4 w-40" />
          </div>
          <div className="animate-pulse bg-black/5 border border-black/10 h-9 w-36" />
        </div>
        {/* Grid skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="animate-pulse bg-black/5 border border-black/10 h-12" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest">
            Tarifas de Envío por Estado
          </h1>
          <p className="text-xs uppercase tracking-widest text-black/50 mt-1">
            {enabledStates.length} de {allStates.length} habilitados
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-6 py-2 bg-black text-white text-xs font-bold uppercase tracking-widest border border-black hover:bg-white hover:text-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? 'Guardando...' : 'Guardar Cambios'}
        </button>
      </div>

      {/* Quick Actions */}
      <div className="border border-black p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-widest text-black/60">
          {enabledStates.length === allStates.length
            ? 'Todos los estados habilitados'
            : enabledStates.length === 0
              ? 'Ningún estado habilitado'
              : `${enabledStates.length} estados habilitados`
          }
        </p>
        <button
          onClick={handleToggleAll}
          className="px-4 py-1.5 border border-black text-xs uppercase tracking-widest hover:bg-black hover:text-white transition-colors font-bold"
        >
          {enabledStates.length === allStates.length ? 'Deshabilitar Todos' : 'Habilitar Todos'}
        </button>
      </div>

      {/* States Grid */}
      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest border-b border-black pb-2">
          Estados de Venezuela
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {allStates.map((state, index) => {
            const stateConfig = enabledStates.find(s => s.state === state)
            const isEnabled = !!stateConfig
            return (
              <motion.div
                key={state}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.02 }}
                className={`flex flex-col cursor-pointer select-none transition-colors ${
                  isEnabled
                    ? 'bg-black text-white p-3'
                    : 'border border-black p-3 hover:bg-black/5'
                }`}
                onClick={() => handleToggleState(state)}
              >
                {/* Checkbox + name row */}
                <div className="flex items-center gap-2">
                  {/* CSS-only checkbox */}
                  <div className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                    isEnabled
                      ? 'bg-white'
                      : 'border border-black'
                  }`} />
                  <span className="text-xs font-bold uppercase tracking-wide leading-tight truncate">
                    {state}
                  </span>
                </div>

                {/* Price input when enabled */}
                {isEnabled && (
                  <div
                    className="mt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label className="text-[9px] uppercase tracking-widest font-bold text-white/60 block mb-1">
                      Tarifa USD
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={stateConfig.priceUSD}
                      onChange={(e) => handlePriceChange(state, e.target.value)}
                      className="bg-white text-black border border-white/30 p-1 text-xs w-full focus:outline-none"
                    />
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Global Settings */}
      <div className="border border-black">
        <div className="border-b border-black px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-widest">Configuracion Logistica</p>
        </div>
        <div className="p-4 space-y-6">
          {/* Shipping enabled toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest">
                Calculo de Envios en Checkout
              </p>
              <p className="text-xs text-black/50 mt-0.5 uppercase tracking-wide">
                Habilita o deshabilita el cobro de envio al finalizar compra
              </p>
            </div>
            <button
              onClick={() => setShippingEnabled(v => !v)}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-widest border border-black transition-colors shrink-0 ${
                shippingEnabled ? 'bg-black text-white' : 'bg-white text-black/40'
              }`}
            >
              {shippingEnabled ? '✓ Envios Habilitados' : 'Envios Deshabilitados'}
            </button>
          </div>

          {/* Free shipping threshold */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest mb-2">
              Envio Gratis Desde (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={freeShippingMinUSD}
              onChange={(e) => setFreeShippingMinUSD(e.target.value)}
              placeholder="100.00"
              className="border border-black p-2 text-sm w-full focus:outline-none max-w-xs"
            />
            <p className="text-xs text-black/40 uppercase tracking-wide mt-1">
              Dejar vacio para no aplicar envio gratis automatico
            </p>
          </div>
        </div>
      </div>

      {/* Info note */}
      <div className="border border-black p-4 flex items-start gap-3">
        <div className="w-5 h-5 bg-black shrink-0 flex items-center justify-center mt-0.5">
          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-1">Informacion</p>
          <p className="text-xs text-black/60 leading-relaxed">
            Los estados deshabilitados no apareceran como opcion al momento de que los usuarios registren
            sus direcciones de envio. Los usuarios que ya tengan direcciones en estados deshabilitados
            podran seguir usandolas.
          </p>
        </div>
      </div>

    </div>
  )
}
