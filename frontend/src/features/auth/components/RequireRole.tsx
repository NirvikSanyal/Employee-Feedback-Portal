import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import type { UserRole } from '../types'
export function RequireRole({ role }: { role: UserRole }) {
  const { user, loading } = useAuth()
  if (loading) return <main id="main-content" className="loading" role="status">Restoring your session…</main>
  if (!user) return <Navigate to="/" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <Outlet />
}
