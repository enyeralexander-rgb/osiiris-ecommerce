import { getAllUsersWithDetails, getAllDeletedUsers } from '@/actions/admin.actions'
import { UsersManagement } from '@/components/admin/UsersManagement'

export const dynamic = 'force-dynamic'

export default async function AdminUsersPage() {
  const [result, deletedResult] = await Promise.all([
    getAllUsersWithDetails(),
    getAllDeletedUsers()
  ])

  if (!result.success || !result.data) {
    return (
      <div className="space-y-6">
        <p className="text-[--color-error]">{result.error ?? 'Error al cargar usuarios'}</p>
      </div>
    )
  }

  const users = result.data
  const deletedUsers = deletedResult.data || []

  // Separate admins and regular users
  const admins = users.filter((u) => u.role === 'ADMIN' || u.role === 'STAFF')
  const regularUsers = users.filter((u) => u.role === 'USER')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Gestión de Usuarios</h1>
        <p className="text-[--color-muted]">
          Administra los usuarios registrados en la plataforma
        </p>
      </div>

      <UsersManagement admins={admins} users={regularUsers} deletedUsers={deletedUsers} />
    </div>
  )
}
