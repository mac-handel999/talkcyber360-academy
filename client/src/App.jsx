import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import RequireAuth, { HomeRedirect, isStaffRole, RequireRole } from './components/RouteGuards'
import Login from './pages/Login'
import Signup from './pages/Signup'
import StudentDashboard from './pages/StudentDashboard'
import InstructorDashboard from './pages/InstructorDashboard'
import './App.css'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  )
}

function AppShell() {
  const { user, profile, signOut, loading } = useAuth()

  if (loading) {
    return (
      <div className="app-shell">
        <div className="panel loading-panel">
          <p>Loading your session…</p>
        </div>
      </div>
    )
  }

  const isStaff = isStaffRole(profile?.role)

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">
          talkcyber360 academy
        </Link>

        <nav className="topnav">
          {user ? (
            <>
              <span className="user-pill">
                {profile?.role || 'student'} · {profile?.full_name || profile?.email || 'User'}
              </span>
              {isStaff ? (
                <Link to="/instructor" className="nav-link">
                  Instructor
                </Link>
              ) : (
                <Link to="/dashboard" className="nav-link">
                  Dashboard
                </Link>
              )}
              <button type="button" className="ghost-button" onClick={signOut}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-link">
                Sign in
              </Link>
              <Link to="/signup" className="nav-link">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <StudentDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/instructor"
            element={
              <RequireAuth>
                <RequireRole roles={['instructor_admin', 'instructor', 'admin']}>
                  <InstructorDashboard />
                </RequireRole>
              </RequireAuth>
            }
          />
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </main>
    </div>
  )
}