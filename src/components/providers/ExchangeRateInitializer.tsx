'use client'

import { useEffect } from 'react'
import { getExchangeRate } from '@/actions/cart.actions'
import { useCartStore } from '@/stores/cart.store'

/**
 * Componente invisible que se monta una vez en el Layout y sincroniza
 * la tasa de cambio desde SystemSettings al store de Zustand.
 *
 * Al ser 'use client' puede llamar al Server Action directamente desde useEffect.
 * No genera ningún DOM visible.
 */
export function ExchangeRateInitializer() {
  useEffect(() => {
    getExchangeRate().then(({ rate }) => {
      useCartStore.getState().setExchangeRate(rate)
    })
  }, []) // Solo al montar — se ejecuta una vez por sesión de página

  return null
}
