'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { formatCurrency } from '@/lib/currency'
import { toast } from 'sonner'
import {
  createAdministrator,
  updateAdministrator,
  toggleAdministratorStatus,
  deleteAdministrator,
} from '@/actions/admin.actions'
import { useRouter } from 'next/navigation'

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

interface Payment {
  id: string
  method: string
  cedula: string | null
  bankOrigin: string | null
  phoneNumber: string | null
  referenceNumber: string | null
  proofImageUrl: string | null
  status: string
  createdAt: Date
}

interface Order {
  id: string
  orderNumber: string
  status: string
  totalUSD: number
  createdAt: Date
  payment: Payment | null
}

interface User {
  id: string
  name: string | null
  email: string
  role: string
  cedula: string | null
  phone: string | null
  isBlacklisted: boolean
  blacklistReason: string | null
  createdAt: Date
  addresses: Address[]
  orders: Order[]
  _count: { orders: number }
}

interface UsersManagementProps {
  admins: User[]
  users: User[]
  deletedUsers?: Record<string, unknown>[]
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'PAGO PENDIENTE',
  VERIFYING: 'VERIFICANDO',
  APPROVED: 'APROBADO',
  PACKING: 'EMPACANDO',
  SHIPPED: 'ENVIADO',
  DELIVERED: 'ENTREGADO',
  CANCELLED: 'CANCELADO',
}

export function UsersManagement({ admins, users, deletedUsers = [] }: UsersManagementProps) {
  const router = useRouter()
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'users' | 'admins' | 'deleted'>('users')
  const [searchTerm, setSearchTerm] = useState('')
  const [showAdminModal, setShowAdminModal] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<User | null>(null)
  const [isSavingAdmin, setIsSavingAdmin] = useState(false)
  const [adminFormData, setAdminFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'STAFF' as 'ADMIN' | 'STAFF',
  })

  const openAdminModal = (admin?: User) => {
    if (admin) {
      setEditingAdmin(admin)
      setAdminFormData({
        name: admin.name || '',
        email: admin.email || '',
        password: '',
        confirmPassword: '',
        role: admin.role as 'ADMIN' | 'STAFF',
      })
    } else {
      setEditingAdmin(null)
      setAdminFormData({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'STAFF',
      })
    }
    setShowAdminModal(true)
  }

  const handleSaveAdmin = async () => {
    if (!adminFormData.name || !adminFormData.email) {
      toast.error('Nombre y email son requeridos')
      return
    }
    if (!editingAdmin && !adminFormData.password) {
      toast.error('Contraseña requerida para nuevos usuarios')
      return
    }
    if (adminFormData.password !== adminFormData.confirmPassword) {
      toast.error('Las contraseñas no coinciden')
      return
    }

    setIsSavingAdmin(true)
    try {
      const res = editingAdmin
        ? await updateAdministrator({ id: editingAdmin.id, ...adminFormData })
        : await createAdministrator(adminFormData)

      if (res.success) {
        toast.success(editingAdmin ? 'Administrador actualizado' : 'Administrador creado')
        setShowAdminModal(false)
        router.refresh()
      } else {
        toast.error(res.error || 'Error al guardar')
      }
    } catch {
      toast.error('Error inesperado')
    } finally {
      setIsSavingAdmin(false)
    }
  }

  const handleToggleStatus = async (admin: User) => {
    const res = await toggleAdministratorStatus(admin.id)
    if (res.success) {
      toast.success(admin.isBlacklisted ? 'Activado' : 'Suspendido')
      router.refresh()
    } else toast.error(res.error)
  }

  const handleDeleteAdmin = async (admin: User) => {
    if (!confirm('¿Eliminar administrador?')) return
    const res = await deleteAdministrator(admin.id)
    if (res.success) {
      toast.success('Eliminado')
      router.refresh()
    } else toast.error(res.error)
  }

  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users
    const term = searchTerm.toLowerCase()
    return users.filter(
      (user) =>
        user.name?.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term) ||
        user.cedula?.toLowerCase().includes(term) ||
        user.phone?.includes(term),
    )
  }, [users, searchTerm])

  const filteredAdmins = useMemo(() => {
    if (!searchTerm) return admins
    const term = searchTerm.toLowerCase()
    return admins.filter(
      (admin) =>
        admin.name?.toLowerCase().includes(term) || admin.email.toLowerCase().includes(term),
    )
  }, [admins, searchTerm])

  const filteredDeleted = useMemo(() => {
    if (!searchTerm) return deletedUsers
    const term = searchTerm.toLowerCase()
    return deletedUsers.filter(
      (u) =>
        (u.email as string)?.toLowerCase().includes(term) ||
        (u.cedula as string)?.toLowerCase().includes(term),
    )
  }, [deletedUsers, searchTerm])

  const toggleUserDetails = (userId: string) => {
    setExpandedUserId(expandedUserId === userId ? null : userId)
  }

  const renderUserRow = (user: User) => (
    <div key={user.id}>
      {/* Main row */}
      <div className="border-b border-black/10 hover:bg-black/[0.02] transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-4 gap-3">
          {/* Left: avatar + name/email */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 bg-black text-white flex items-center justify-center text-sm font-bold shrink-0">
              {(user.name || user.email)[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{user.name || 'Sin nombre'}</p>
              <p className="text-xs text-black/40 truncate">{user.email}</p>
            </div>
          </div>

          {/* Right: badges + actions */}
          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
            {/* Role badge */}
            <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 border border-black">
              {user.role}
            </span>

            {/* Order count */}
            <span className="text-xs text-black/40 font-mono hidden md:block">
              {user._count.orders} pedidos
            </span>

            {/* Status badge */}
            {user.isBlacklisted ? (
              <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 border border-black/30 text-black/40">
                Bloqueado
              </span>
            ) : (
              <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 bg-black text-white">
                Activo
              </span>
            )}

            {/* Created date */}
            <span className="text-xs text-black/40 hidden lg:block">
              {new Date(user.createdAt).toLocaleDateString('es-VE')}
            </span>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleUserDetails(user.id)}
                className="text-black/30 text-xs select-none hover:text-black transition-colors px-1"
                title="Ver detalles"
              >
                {expandedUserId === user.id ? '▲' : '▼'}
              </button>

              {(user.role === 'ADMIN' || user.role === 'STAFF') && (
                <div className="flex items-center gap-1 border-l border-black/10 pl-2 ml-1">
                  <button
                    onClick={() => openAdminModal(user)}
                    className="text-black/40 hover:text-black transition-colors p-1"
                    title="Editar"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleStatus(user)}
                    className="text-black/40 hover:text-black transition-colors p-1"
                    title={user.isBlacklisted ? 'Activar' : 'Suspender'}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDeleteAdmin(user)}
                    className="text-black/40 hover:text-black transition-colors p-1"
                    title="Eliminar"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {expandedUserId === user.id && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-black/[0.02] border-b border-black/10 px-4 py-5 space-y-5">
              {/* Blacklist warning */}
              {user.isBlacklisted && user.blacklistReason && (
                <div className="border-l-4 border-black bg-black/5 p-3">
                  <p className="text-xs font-bold uppercase tracking-widest mb-1">Razon del Bloqueo</p>
                  <p className="text-sm">{user.blacklistReason}</p>
                </div>
              )}

              {/* Basic info grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 border border-black mb-4">
                <div className="border-r border-black last:border-r-0 p-3">
                  <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-1">Nombre</p>
                  <p className="text-sm font-medium">{user.name || 'No especificado'}</p>
                </div>
                <div className="border-r border-black last:border-r-0 p-3">
                  <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-1">Cedula</p>
                  <p className="text-sm font-medium font-mono">{user.cedula || 'No registrada'}</p>
                </div>
                <div className="border-r border-black last:border-r-0 p-3">
                  <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-1">Telefono</p>
                  <p className="text-sm font-medium font-mono">{user.phone || 'No registrado'}</p>
                </div>
                <div className="p-3">
                  <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-1">Registro</p>
                  <p className="text-sm font-medium">
                    {new Date(user.createdAt).toLocaleDateString('es-VE', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </div>

              {/* Addresses */}
              <div>
                <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-3">
                  Direcciones ({user.addresses.length})
                </p>
                {user.addresses.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {user.addresses.map((addr) => (
                      <div key={addr.id} className="border border-black p-3 text-sm">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-bold uppercase tracking-widest text-xs">{addr.label}</span>
                          {addr.isDefault && (
                            <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 bg-black text-white">
                              Principal
                            </span>
                          )}
                        </div>
                        <p className="text-black/60">{addr.fullName}</p>
                        <p className="text-black/60 font-mono text-xs">{addr.phone}</p>
                        <p className="text-black/60">{addr.address}</p>
                        <p className="text-black/60">{addr.city}, {addr.state}</p>
                        {addr.reference && (
                          <p className="text-black/40 text-xs mt-1">Ref: {addr.reference}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-black/40">No tiene direcciones guardadas</p>
                )}
              </div>

              {/* Orders */}
              <div>
                <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-3">
                  Historial de Pedidos ({user._count.orders})
                </p>
                {user.orders.length > 0 ? (
                  <div className="space-y-0">
                    {user.orders.map((order, idx) => (
                      <div
                        key={order.id}
                        className={`py-3 ${idx > 0 ? 'border-t border-black/10' : ''}`}
                      >
                        {/* Order header */}
                        <div className="flex flex-wrap items-center gap-4 mb-2">
                          <span className="font-mono text-sm font-bold">{order.orderNumber}</span>
                          <span className="text-[10px] uppercase tracking-widest font-bold">
                            {ORDER_STATUS_LABELS[order.status] ?? order.status}
                          </span>
                          <span className="font-mono text-sm">{formatCurrency(order.totalUSD, 'USD')}</span>
                          <span className="text-xs text-black/40">
                            {new Date(order.createdAt).toLocaleDateString('es-VE')}
                          </span>
                        </div>

                        {/* Payment data */}
                        {order.payment && (
                          <div className="mt-2 pt-2 border-t border-black/10">
                            <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-2">Datos del Pago</p>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                              <div>
                                <p className="text-black/40 uppercase tracking-widest mb-0.5">Metodo</p>
                                <p className="font-medium">{order.payment.method.replace('_', ' ')}</p>
                              </div>
                              <div>
                                <p className="text-black/40 uppercase tracking-widest mb-0.5">Cedula</p>
                                <p className="font-medium font-mono">{order.payment.cedula || 'N/A'}</p>
                              </div>
                              <div>
                                <p className="text-black/40 uppercase tracking-widest mb-0.5">Banco</p>
                                <p className="font-medium">{order.payment.bankOrigin || 'N/A'}</p>
                              </div>
                              <div>
                                <p className="text-black/40 uppercase tracking-widest mb-0.5">Referencia</p>
                                <p className="font-medium font-mono">{order.payment.referenceNumber || 'N/A'}</p>
                              </div>
                            </div>

                            {order.payment.proofImageUrl && (
                              <div className="mt-3">
                                <p className="text-[10px] uppercase tracking-widest text-black/40 font-bold mb-2">Comprobante</p>
                                <a
                                  href={order.payment.proofImageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block"
                                >
                                  <div className="relative w-28 h-28 border border-black overflow-hidden">
                                    <Image
                                      src={order.payment.proofImageUrl}
                                      alt="Comprobante de pago"
                                      fill
                                      className="object-cover"
                                    />
                                  </div>
                                </a>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-black/40">No tiene pedidos registrados</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Search */}
      <input
        className="w-full border border-black p-3 text-sm focus:outline-none"
        placeholder="Buscar por nombre, email, cedula o telefono..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {/* Tabs */}
      <div className="flex border border-black">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-5 py-2.5 text-xs font-bold uppercase tracking-widest border-r border-black transition-colors ${
            activeTab === 'users' ? 'bg-black text-white' : 'hover:bg-black/5'
          }`}
        >
          Clientes ({filteredUsers.length}{searchTerm ? ` / ${users.length}` : ''})
        </button>
        <button
          onClick={() => setActiveTab('admins')}
          className={`px-5 py-2.5 text-xs font-bold uppercase tracking-widest border-r border-black transition-colors ${
            activeTab === 'admins' ? 'bg-black text-white' : 'hover:bg-black/5'
          }`}
        >
          Administradores ({filteredAdmins.length}{searchTerm ? ` / ${admins.length}` : ''})
        </button>
        <button
          onClick={() => setActiveTab('deleted')}
          className={`px-5 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors ${
            activeTab === 'deleted' ? 'bg-black text-white' : 'hover:bg-black/5'
          }`}
        >
          Borrados ({filteredDeleted.length}{searchTerm ? ` / ${deletedUsers.length}` : ''})
        </button>
      </div>

      {/* Tab panels */}
      <AnimatePresence mode="wait">
        {activeTab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
          >
            <div className="border border-black">
              {/* Panel header */}
              <div className="px-4 py-3 border-b border-black flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-widest">Clientes Registrados</span>
              </div>
              {filteredUsers.length > 0 ? (
                filteredUsers.map(renderUserRow)
              ) : (
                <div className="p-8 text-center text-sm text-black/40">
                  {searchTerm ? 'No se encontraron clientes con esa busqueda' : 'No hay clientes registrados'}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'admins' && (
          <motion.div
            key="admins"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
          >
            <div className="border border-black">
              {/* Panel header */}
              <div className="px-4 py-3 border-b border-black flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest">Equipo Administrativo</span>
                <button
                  onClick={() => openAdminModal()}
                  className="px-4 py-1.5 text-xs font-bold uppercase tracking-widest bg-black text-white hover:bg-black/80 transition-colors"
                >
                  + Nuevo Miembro
                </button>
              </div>
              {filteredAdmins.length > 0 ? (
                filteredAdmins.map(renderUserRow)
              ) : (
                <div className="p-8 text-center text-sm text-black/40">
                  {searchTerm ? 'No se encontraron administradores con esa busqueda' : 'No hay administradores registrados'}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'deleted' && (
          <motion.div
            key="deleted"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
          >
            <div className="border border-black">
              <div className="px-4 py-3 border-b border-black">
                <span className="text-xs font-bold uppercase tracking-widest">Usuarios Borrados / Historial</span>
              </div>
              <div className="p-4">
                {filteredDeleted.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredDeleted.map((log) => (
                      <div key={log.id as string} className="border border-black p-3 flex flex-col gap-2">
                        <div className="flex justify-between items-start gap-2">
                          <span
                            className="font-medium text-sm truncate"
                            title={log.email as string}
                          >
                            {log.email as string}
                          </span>
                          <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 border border-black/30 text-black/40 shrink-0">
                            Eliminado
                          </span>
                        </div>
                        {!!log.cedula && (
                          <p className="text-xs text-black/40 font-mono">Cedula: {log.cedula as string}</p>
                        )}
                        {(log.historyData as { user?: { phone?: string } })?.user?.phone && (
                          <p className="text-xs text-black/40 font-mono">
                            Telefono: {(log.historyData as { user?: { phone?: string } }).user?.phone}
                          </p>
                        )}
                        <p className="text-[10px] text-black/30 mt-auto pt-2 border-t border-black/10">
                          Borrado: {new Date(log.deletedAt as string).toLocaleDateString('es-VE')}{' '}
                          {new Date(log.deletedAt as string).toLocaleTimeString('es-VE')}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-sm text-black/40">
                    {searchTerm ? 'No se encontraron registros con esa busqueda' : 'No hay usuarios borrados actualmente'}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin modal */}
      <AnimatePresence>
        {showAdminModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
            onClick={() => setShowAdminModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              className="w-full max-w-md bg-white border border-black overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div className="bg-black text-white px-6 py-4 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-widest">
                  {editingAdmin ? 'Editar Miembro' : 'Nuevo Miembro de Equipo'}
                </h3>
                <button
                  onClick={() => setShowAdminModal(false)}
                  className="text-white/60 hover:text-white transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal body */}
              <div className="p-6 space-y-4">
                {/* Name */}
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-black/40 font-bold block mb-1">
                    Nombre
                  </label>
                  <input
                    className="w-full border border-black p-2.5 text-sm focus:outline-none"
                    value={adminFormData.name}
                    onChange={(e) => setAdminFormData({ ...adminFormData, name: e.target.value })}
                    placeholder="Nombre real"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-black/40 font-bold block mb-1">
                    Email
                  </label>
                  <input
                    className="w-full border border-black p-2.5 text-sm focus:outline-none"
                    type="email"
                    value={adminFormData.email}
                    onChange={(e) => setAdminFormData({ ...adminFormData, email: e.target.value })}
                    placeholder="email@osiiris.com"
                  />
                </div>

                {/* Password */}
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-black/40 font-bold block mb-1">
                    {editingAdmin ? 'Nueva Contrasena (opcional)' : 'Contrasena'}
                  </label>
                  <input
                    className="w-full border border-black p-2.5 text-sm focus:outline-none"
                    type="password"
                    value={adminFormData.password}
                    onChange={(e) => setAdminFormData({ ...adminFormData, password: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>

                {/* Confirm password */}
                {adminFormData.password && (
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-black/40 font-bold block mb-1">
                      Confirmar Contrasena
                    </label>
                    <input
                      className="w-full border border-black p-2.5 text-sm focus:outline-none"
                      type="password"
                      value={adminFormData.confirmPassword}
                      onChange={(e) =>
                        setAdminFormData({ ...adminFormData, confirmPassword: e.target.value })
                      }
                      placeholder="••••••••"
                    />
                  </div>
                )}

                {/* Role selector */}
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-black/40 font-bold block mb-1">
                    Rol del Miembro
                  </label>
                  <div className="flex gap-0">
                    {(['ADMIN', 'STAFF'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setAdminFormData({ ...adminFormData, role: r })}
                        className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-widest border border-black transition-colors ${
                          adminFormData.role === r ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowAdminModal(false)}
                    className="flex-1 py-2.5 text-xs font-bold uppercase tracking-widest border border-black bg-white text-black hover:bg-black/5 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSaveAdmin}
                    disabled={isSavingAdmin}
                    className="flex-1 py-2.5 text-xs font-bold uppercase tracking-widest border border-black bg-black text-white hover:bg-black/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSavingAdmin ? 'Guardando...' : 'Guardar Miembro'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
