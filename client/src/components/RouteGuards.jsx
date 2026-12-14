import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import StaffOnly from '../pages/StaffOnly'

export function isStaffRole(role) {
  return role === 'instructor_admin' || role === 'instructor' || role === 'admin'
}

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
    return <StaffOnly />
  }
  return children || <Outlet />
}

// Redirects staff users away from /dashboard to /instructor.
export function RedirectIfStaff({ children }) {
  const { profile, loading } = useAuth()

  if (loading) return <LoadingShell />
  if (isStaffRole(profile?.role)) {
    return <Navigate to="/instructor" replace />
  }
  return children || <Outlet />
}

export function HomeRedirect() {
  const { user, profile, loading } = useAuth()

  if (loading) return <LoadingShell />
  if (!user) return <Navigate to="/login" replace />
  if (isStaffRole(profile?.role)) {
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