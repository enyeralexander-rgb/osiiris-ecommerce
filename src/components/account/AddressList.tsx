'use client'

import { useState } from 'react'
import { Button } from '@/components/ui'
import { AddressModal } from '@/components/checkout/AddressModal'
import { deleteAddress, setDefaultAddress } from '@/actions/address.actions'
import { toast } from 'sonner'

interface Address {
  id: string
  label: string
  fullName: string
  phone: string
  state: string
  city: string
  address: string
  reference: string | null
  isDefault: boolean
}

interface AddressListProps {
  addresses: Address[]
  enabledStates?: string[]
}

export function AddressList({ addresses: initialAddresses, enabledStates }: AddressListProps) {
  const [addresses, setAddresses] = useState(initialAddresses)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleAddressCreated = (newAddress: Address) => {
    setAddresses([...addresses, newAddress])
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      const result = await deleteAddress(id)
      if (!result.success) {
        throw new Error(result.error)
      }
      setAddresses(addresses.filter((a) => a.id !== id))
      toast.success('Dirección eliminada')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    } finally {
      setDeletingId(null)
    }
  }

  const handleSetDefault = async (id: string) => {
    try {
      const result = await setDefaultAddress(id)
      if (!result.success) {
        throw new Error(result.error)
      }
      setAddresses(
        addresses.map((a) => ({
          ...a,
          isDefault: a.id === id,
        }))
      )
      toast.success('Dirección principal actualizada')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar')
    }
  }

  if (addresses.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-[--color-muted] mb-4">No tienes direcciones guardadas</p>
        <Button onClick={() => setIsModalOpen(true)}>
          Agregar Dirección
        </Button>
        <AddressModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleAddressCreated}
          enabledStates={enabledStates}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {addresses.map((address) => (
        <div
          key={address.id}
          className={`
            p-4 rounded-none border-2 transition-colors
            ${address.isDefault ? 'border-[--color-accent]' : 'border-black/10'}
          `}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium">{address.label}</span>
                {address.isDefault && (
                  <span className="text-xs px-2 py-0.5 bg-[--color-accent]/20 text-[--color-accent] rounded-full">
                    Principal
                  </span>
                )}
              </div>
              <p className="text-sm text-[--color-muted]">
                {address.fullName} • {address.phone}
              </p>
              <p className="text-sm text-[--color-muted]">
                {address.address}
              </p>
              <p className="text-sm text-[--color-muted]">
                {address.city}, {address.state}
              </p>
              {address.reference && (
                <p className="text-sm text-[--color-muted]">
                  Ref: {address.reference}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {!address.isDefault && (
                <button
                  onClick={() => handleSetDefault(address.id)}
                  className="text-xs text-[--color-accent] hover:underline"
                >
                  Hacer principal
                </button>
              )}
              <button
                onClick={() => handleDelete(address.id)}
                disabled={deletingId === address.id}
                className="text-xs text-[--color-error] hover:underline disabled:opacity-50"
              >
                {deletingId === address.id ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      ))}

      <Button variant="ghost" onClick={() => setIsModalOpen(true)} className="w-full">
        + Agregar Nueva Dirección
      </Button>

      <AddressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleAddressCreated}
        enabledStates={enabledStates}
      />
    </div>
  )
}
