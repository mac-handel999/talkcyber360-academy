import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingShell />
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children || <Outlet />
}

export function RequireRole({ roles, children }) {
  const { profile, loading } = useAuth()

  if (loading) return <LoadingShell />
  if (!profile || !roles.includes(profile.role)) {
    if (profile?.role === 'instructor' || profile?.role === 'admin') {
      return <Navigate to="/instructor" replace />
    }
    return <Navigate to="/dashboard" replace />
  }
  return children || <Outlet />
}

export function HomeRedirect() {
  const { user, profile, loading } = useAuth()

  if (loading) return <LoadingShell />
  if (!user) return <Navigate to="/login" replace />
  if (profile?.role === 'instructor' || profile?.role === 'admin') {
    return <Navigate to="/instructor" replace />
  }
  return <Navigate to="/dashboard" replace />
}

function LoadingShell() {
  return (
    <div className="app-shell">
      <div className="panel loading-panel">
        <p>Loading…</p>
      </div>
    </div>
  )
}

export default RequireAuth