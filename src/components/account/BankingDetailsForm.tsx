'use client'

import { useState } from 'react'
import { Button, Input } from '@/components/ui'
import { saveBankingDetails } from '@/actions/user.actions'
import { toast } from 'sonner'

interface BankingDetails {
  id: string
  pagoMovilPhone: string | null
  pagoMovilBank: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountType: string | null
  zelleEmail: string | null
  zelleHolder: string | null
}

interface EnabledMethods {
  pagoMovil: boolean
  transferencia: boolean
  zelle: boolean
  efectivo: boolean
}

interface BankingDetailsFormProps {
  userId: string
  currentDetails: BankingDetails | null
  enabledMethods: EnabledMethods
  cedulaLocked: boolean
  userCedula: string | null // Cédula centralizada del usuario
  lastUserUpdate: Date | null
}

const banks = [
  'Banesco',
  'Banco de Venezuela',
  'Mercantil',
  'Provincial',
  'BNC',
  'Banco del Tesoro',
  'Banco Bicentenario',
  'Banco Exterior',
  'Banco Caroní',
  'Banco Sofitasa',
  '100% Banco',
  'Bancrecer',
  'Mi Banco',
  'Bancamiga',
  'Banplus',
]

export function BankingDetailsForm({
  userId: _userId,
  currentDetails,
  enabledMethods,
  cedulaLocked,
  userCedula,
  lastUserUpdate,
}: BankingDetailsFormProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Calculate if editing is allowed
  const daysSinceLastUpdate = lastUserUpdate 
    ? Math.ceil(Math.abs(new Date().getTime() - new Date(lastUserUpdate).getTime()) / (1000 * 60 * 60 * 24)) 
    : 8
  const isLocked = daysSinceLastUpdate < 7
  const nextUpdateDate = lastUserUpdate 
    ? new Date(new Date(lastUserUpdate).getTime() + 7 * 24 * 60 * 60 * 1000) 
    : null

  // Pago Móvil
  const [pagoMovilPhone, setPagoMovilPhone] = useState(currentDetails?.pagoMovilPhone || '')
  const [pagoMovilBank, setPagoMovilBank] = useState(currentDetails?.pagoMovilBank || '')
  // Transferencia
  const [bankName, setBankName] = useState(currentDetails?.bankName || '')
  const [bankAccountNumber, setBankAccountNumber] = useState(currentDetails?.bankAccountNumber || '')
  const [bankAccountType, setBankAccountType] = useState(currentDetails?.bankAccountType || 'Corriente')

  // Validaciones
  const handlePhoneChange = (value: string) => {
    // Solo permite números y el signo +
    const cleaned = value.replace(/[^0-9+]/g, '')
    setPagoMovilPhone(cleaned)
  }

  const handleAccountNumberChange = (value: string) => {
    // Solo permite números
    const cleaned = value.replace(/[^0-9]/g, '')
    setBankAccountNumber(cleaned)
  }

  // Zelle
  const [zelleEmail, setZelleEmail] = useState(currentDetails?.zelleEmail || '')
  const [zelleHolder, setZelleHolder] = useState(currentDetails?.zelleHolder || '')

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const result = await saveBankingDetails({
        pagoMovilPhone: pagoMovilPhone || null,
        pagoMovilBank: pagoMovilBank || null,
        bankName: bankName || null,
        bankAccountNumber: bankAccountNumber || null,
        bankAccountType: bankAccountType || null,
        zelleEmail: zelleEmail || null,
        zelleHolder: zelleHolder || null,
      })

      if (result.success) {
        toast.success('Datos bancarios guardados')
        setIsEditing(false)
      } else {
        toast.error(result.error || 'Error al guardar')
      }
    } catch {
      toast.error('Error al guardar los datos')
    } finally {
      setIsSaving(false)
    }
  }

  const hasAnyEnabledMethod = enabledMethods.pagoMovil || enabledMethods.transferencia || enabledMethods.zelle

  if (!hasAnyEnabledMethod) {
    return (
      <div className="text-center py-8 text-[--color-muted]">
        <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p>No hay métodos de pago habilitados actualmente.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      {cedulaLocked && (
        <div className="p-4 rounded-none bg-amber-500/10 border border-amber-500/20">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div className="text-sm">
              <p className="font-medium text-amber-500">Cédula registrada</p>
              <p className="text-[--color-muted]">
                Tu cédula ya fue registrada y no puede ser modificada. Si necesitas cambiarla, contacta a soporte.
              </p>
            </div>
          </div>
        </div>
      )}

      {currentDetails && isLocked && !isEditing && (
        <div className="p-4 rounded-none bg-black text-white border border-zinc-700">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-white shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <div className="text-sm">
              <p className="font-medium text-white">Edición Temporizada</p>
              <p className="text-zinc-400">
                Por seguridad, solo puedes editar tus datos bancarios una vez cada 7 días.
                <br />
                Podrás editar nuevamente el: <span className="font-bold">
                  {nextUpdateDate?.toLocaleDateString('es-VE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {!isEditing ? (
        // View Mode
        <div className="space-y-4">
          {/* Pago Móvil */}
          {enabledMethods.pagoMovil && (
            <div className="glass-panel rounded-none p-4">
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[--color-success]" />
                Pago Móvil
              </h4>
              {currentDetails?.pagoMovilPhone ? (
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-[--color-muted]">Teléfono</p>
                    <p className="font-medium">{currentDetails.pagoMovilPhone}</p>
                  </div>
                  <div>
                    <p className="text-[--color-muted]">Banco</p>
                    <p className="font-medium">{currentDetails.pagoMovilBank || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-[--color-muted]">Cédula</p>
                    <p className="font-medium">{userCedula || 'N/A'}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[--color-muted]">No configurado</p>
              )}
            </div>
          )}

          {/* Transferencia */}
          {enabledMethods.transferencia && (
            <div className="glass-panel rounded-none p-4">
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-black text-white" />
                Transferencia Bancaria
              </h4>
              {currentDetails?.bankAccountNumber ? (
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-[--color-muted]">Banco</p>
                    <p className="font-medium">{currentDetails.bankName || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-[--color-muted]">Cuenta</p>
                    <p className="font-medium font-mono">{currentDetails.bankAccountNumber}</p>
                  </div>
                  <div>
                    <p className="text-[--color-muted]">Tipo</p>
                    <p className="font-medium">{currentDetails.bankAccountType || 'N/A'}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[--color-muted]">No configurado</p>
              )}
            </div>
          )}

          {/* Zelle */}
          {enabledMethods.zelle && (
            <div className="glass-panel rounded-none p-4">
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-black text-white" />
                Zelle
              </h4>
              {currentDetails?.zelleEmail ? (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-[--color-muted]">Email</p>
                    <p className="font-medium">{currentDetails.zelleEmail}</p>
                  </div>
                  <div>
                    <p className="text-[--color-muted]">Titular</p>
                    <p className="font-medium">{currentDetails.zelleHolder || 'N/A'}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[--color-muted]">No configurado</p>
              )}
            </div>
          )}

          <Button 
            onClick={() => setIsEditing(true)} 
            variant="secondary"
            disabled={currentDetails ? isLocked : false}
            className={currentDetails && isLocked ? 'opacity-50 cursor-not-allowed' : ''}
          >
            {currentDetails && isLocked ? `Edición disponible en ${7 - daysSinceLastUpdate} días` : 'Editar Datos Bancarios'}
          </Button>
        </div>
      ) : (
        // Edit Mode
        <div className="space-y-6 animate-fade-in">
          {/* Pago Móvil */}
          {enabledMethods.pagoMovil && (
            <div className="space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[--color-success]" />
                Pago Móvil
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Teléfono</label>
                  <Input
                    value={pagoMovilPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="04141234567"
                    inputMode="tel"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Banco</label>
                  <select
                    value={pagoMovilBank}
                    onChange={(e) => setPagoMovilBank(e.target.value)}
                    className="w-full px-4 py-3 rounded-none bg-transparent border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors"
                  >
                    <option value="">Seleccionar banco</option>
                    {banks.map((bank) => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Cédula</label>
                  <Input
                    value={userCedula || 'No registrada en tu perfil'}
                    disabled
                    className="opacity-50"
                  />
                  {!userCedula && (
                    <p className="text-xs text-[--color-warning] mt-1">
                      Debes registrar tu cédula en "Información Personal"
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Transferencia */}
          {enabledMethods.transferencia && (
            <div className="space-y-4 pt-4 border-t border-black/10">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-black text-white" />
                Transferencia Bancaria
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Banco</label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-3 rounded-none bg-transparent border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors"
                  >
                    <option value="">Seleccionar banco</option>
                    {banks.map((bank) => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Número de Cuenta</label>
                  <Input
                    value={bankAccountNumber}
                    onChange={(e) => handleAccountNumberChange(e.target.value)}
                    placeholder="01020000000000000000"
                    inputMode="numeric"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Tipo de Cuenta</label>
                  <select
                    value={bankAccountType}
                    onChange={(e) => setBankAccountType(e.target.value)}
                    className="w-full px-4 py-3 rounded-none bg-transparent border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors"
                  >
                    <option value="Corriente">Corriente</option>
                    <option value="Ahorro">Ahorro</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Zelle */}
          {enabledMethods.zelle && (
            <div className="space-y-4 pt-4 border-t border-black/10">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-black text-white" />
                Zelle
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Email Zelle</label>
                  <Input
                    type="email"
                    value={zelleEmail}
                    onChange={(e) => setZelleEmail(e.target.value)}
                    placeholder="tu@email.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Titular de la Cuenta</label>
                  <Input
                    value={zelleHolder}
                    onChange={(e) => setZelleHolder(e.target.value)}
                    placeholder="Nombre Completo"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
            <Button variant="ghost" onClick={() => setIsEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
