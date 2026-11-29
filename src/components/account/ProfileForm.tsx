'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button, Input } from '@/components/ui'
import { updateProfile, deleteUserAccount, updatePasswordFromProfile, updateEmailFromProfile } from '@/actions/user.actions'
import { logout } from '@/actions/auth.actions'
import { toast } from 'sonner'

interface ProfileFormData {
  name: string
  lastName: string
  email: string
  cedula: string
  phone: string
}

interface ProfileFormProps {
  user: {
    id: string
    name: string
    lastName: string
    email: string
    cedula?: string
    phone?: string
  }
}

export function ProfileForm({ user }: ProfileFormProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteInput, setDeleteInput] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Password change state
  const [showPasswordChange, setShowPasswordChange] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  // Email change state
  const [showEmailChange, setShowEmailChange] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [isChangingEmail, setIsChangingEmail] = useState(false)

  const { register, handleSubmit, reset } = useForm<ProfileFormData>({
    defaultValues: {
      name: user.name,
      lastName: user.lastName || '',
      email: user.email,
      cedula: user.cedula || '',
      phone: user.phone || '',
    },
  })

  const cedulaLocked = !!user.cedula

  const onSubmit = async (data: ProfileFormData) => {
    setIsSubmitting(true)
    try {
      const result = await updateProfile({
        name: data.name,
        lastName: data.lastName,
        phone: data.phone,
        cedula: cedulaLocked ? undefined : data.cedula,
      })

      if (result.success) {
        toast.success('Perfil actualizado')
        setIsEditing(false)
      } else {
        toast.error(result.error || 'Error al actualizar')
      }
    } catch {
      toast.error('Error al actualizar')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    reset({
      name: user.name,
      lastName: user.lastName || '',
      email: user.email,
      cedula: user.cedula || '',
      phone: user.phone || '',
    })
    setIsEditing(false)
  }

  const handleDeleteAccount = async () => {
    if (deleteInput !== 'ELIMINAR') return
    setIsDeleting(true)
    try {
      const res = await deleteUserAccount()
      if (res.success) {
        toast.success('Cuenta eliminada. Cerrando sesión...')
        await logout()
      } else {
        toast.error(res.error || 'Error al eliminar la cuenta')
        setIsDeleting(false)
      }
    } catch {
      toast.error('Ocurrió un error inesperado al eliminar')
      setIsDeleting(false)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (newPassword.length < 8) {
      toast.error('La nueva contraseña debe tener al menos 8 caracteres')
      return
    }
    
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas no coinciden')
      return
    }

    setIsChangingPassword(true)
    try {
      const res = await updatePasswordFromProfile(currentPassword, newPassword)
      if (res.success) {
        toast.success('Contraseña actualizada con éxito')
        setShowPasswordChange(false)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        toast.error(res.error || 'Error al cambiar la contraseña')
      }
    } catch {
      toast.error('Ocurrió un error al cambiar la contraseña')
    } finally {
      setIsChangingPassword(false)
    }
  }

  const handleEmailChange = async (e: React.FormEvent) => {
    e.preventDefault()

    setIsChangingEmail(true)
    try {
      const res = await updateEmailFromProfile(newEmail)
      if (res.success) {
        toast.success('Correo electrónico actualizado. Por favor, inicia sesión nuevamente.')
        setShowEmailChange(false)
        setNewEmail('')
        // Optionally logout user to force re-auth with new email
        await logout()
      } else {
        toast.error(res.error || 'Error al cambiar cuenta de correo')
      }
    } catch {
      toast.error('Ocurrió un error al cambiar el correo')
    } finally {
      setIsChangingEmail(false)
    }
  }

  if (!isEditing) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-linear-to-br from-[--color-accent] to-purple-500 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
            {(user.name || user.email).charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-lg">{user.name} {user.lastName || ''}</p>
            <p className="text-[--color-muted]">{user.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
          <div className="glass-panel rounded-none p-4">
            <p className="text-xs text-[--color-muted] uppercase tracking-wider mb-1">Cédula</p>
            <p className="font-medium">{user.cedula || 'No registrada'}</p>
            {cedulaLocked && (
              <p className="text-xs text-amber-500 mt-1">No modificable</p>
            )}
          </div>
          <div className="glass-panel rounded-none p-4">
            <p className="text-xs text-[--color-muted] uppercase tracking-wider mb-1">Teléfono</p>
            <p className="font-medium">{user.phone || 'No registrado'}</p>
          </div>
        </div>

        <Button variant="ghost" onClick={() => setIsEditing(true)}>
          Editar Perfil
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Nombre</label>
          <Input
            {...register('name', { required: true })}
            placeholder="Tu nombre"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Apellido</label>
          <Input
            {...register('lastName', { required: true })}
            placeholder="Tu apellido"
          />
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium mb-2">Email</label>
          <Input
            {...register('email', { required: true })}
            type="email"
            placeholder="tu@email.com"
            disabled
            className="opacity-50"
          />
          <p className="text-xs text-[--color-muted] mt-1">
            El email no se puede cambiar
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="flex items-center gap-2 text-sm font-medium mb-2">
            Cédula / RIF
            {cedulaLocked && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-500">
                Verificada
              </span>
            )}
          </label>
          <Input
            {...register('cedula')}
            placeholder="V-12345678"
            disabled={cedulaLocked}
            className={cedulaLocked ? 'opacity-50' : ''}
          />
          {!cedulaLocked && (
            <p className="text-xs text-[--color-muted] mt-1">
              Importante: Usaremos esta cédula para todos tus pagos. Una vez guardada no podrás modificarla.
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Teléfono</label>
          <Input
            {...register('phone', {
              pattern: { value: /^[0-9+]*$/, message: 'Solo números y +' },
              onChange: (e) => {
                e.target.value = e.target.value.replace(/[^0-9+]/g, '')
              }
            })}
            placeholder="04141234567"
            inputMode="tel"
          />
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
        </Button>
        <Button type="button" variant="ghost" onClick={handleCancel}>
          Cancelar
        </Button>
      </div>
    </form>

    {/* Change Email and Password Zone */}
    <div className="pt-8 mt-8 border-t border-[--color-border]">
        <h3 className="text-lg font-medium mb-2">Seguridad y Acceso</h3>
        <p className="text-sm text-[--color-muted] mb-4">
          Actualiza tus credenciales de acceso para mantener tu cuenta segura. (Nota: Las cuentas de Google no pueden modificar su acceso desde aquí).
        </p>
        
        <div className="flex gap-4 mb-6">
          {!showPasswordChange && (
            <Button 
              variant="ghost" 
              className="border border-[--color-border]"
              onClick={() => {
                setShowPasswordChange(true)
                setShowEmailChange(false)
              }}
            >
              Cambiar Contraseña
            </Button>
          )}

          {!showEmailChange && (
            <Button 
              variant="ghost" 
              className="border border-[--color-border]"
              onClick={() => {
                setShowEmailChange(true)
                setShowPasswordChange(false)
              }}
            >
              Cambiar Email
            </Button>
          )}
        </div>

        {showEmailChange && (
          <form onSubmit={handleEmailChange} className="p-4 rounded-none bg-[--color-glass-light] border border-[--color-border] space-y-4 animate-fade-in max-w-md">
            <div>
              <label className="block text-sm font-medium mb-2">Nuevo Correo Electrónico</label>
              <Input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nuevo@correo.com"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button 
                type="submit"
                disabled={isChangingEmail}
              >
                {isChangingEmail ? 'Actualizando...' : 'Actualizar Email'}
              </Button>
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => {
                  setShowEmailChange(false)
                  setNewEmail('')
                }}
                disabled={isChangingEmail}
              >
                Cancelar
              </Button>
            </div>
          </form>
        )}
        
        {showPasswordChange && (
          <form onSubmit={handlePasswordChange} className="p-4 rounded-none bg-[--color-glass-light] border border-[--color-border] space-y-4 animate-fade-in max-w-md">
            <div>
              <label className="block text-sm font-medium mb-2">Contraseña Actual</label>
              <Input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Nueva Contraseña</label>
              <Input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Confirmar Contraseña</label>
              <Input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button 
                type="submit"
                disabled={isChangingPassword}
              >
                {isChangingPassword ? 'Actualizando...' : 'Actualizar'}
              </Button>
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => {
                  setShowPasswordChange(false)
                  setCurrentPassword('')
                  setNewPassword('')
                  setConfirmPassword('')
                }}
                disabled={isChangingPassword}
              >
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Danger Zone */}
      <div className="pt-8 mt-8 border-t border-[--color-error]/20">
        <h3 className="text-lg font-medium text-[--color-error] mb-2">Zona de Peligro</h3>
        <p className="text-sm text-[--color-muted] mb-4">
          Eliminar tu cuenta es una acción irreversible. Perderás permanentemente tu historial de pedidos, listas de deseos y configuraciones conectadas a este perfil.
        </p>

        {!showDeleteConfirm ? (
          <Button 
            variant="ghost" 
            className="text-[--color-error] hover:text-[--color-error] hover:bg-[--color-error]/10"
            onClick={() => setShowDeleteConfirm(true)}
          >
            Eliminar mi cuenta
          </Button>
        ) : (
          <div className="p-4 rounded-none bg-[--color-error]/10 border border-[--color-error]/20 space-y-4 animate-fade-in">
            <p className="text-sm font-medium text-[--color-error]">
              ¿Estás completamente seguro? Escribe <strong>ELIMINAR</strong> para confirmar.
            </p>
            <div className="flex gap-3">
              <Input
                value={deleteInput}
                onChange={(e) => setDeleteInput(e.target.value)}
                placeholder="ELIMINAR"
                className="max-w-[200px] border-[--color-error]/30 focus:border-[--color-error]"
              />
            </div>
            <div className="flex gap-3">
              <Button 
                variant="secondary"
                className="bg-[--color-error] hover:bg-[--color-error] text-white border-0"
                disabled={deleteInput !== 'ELIMINAR' || isDeleting}
                onClick={handleDeleteAccount}
              >
                {isDeleting ? 'Eliminando...' : 'Confirmar Eliminación'}
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeleteInput('')
                }}
                disabled={isDeleting}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
