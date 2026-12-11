import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import RequireAuth, { HomeRedirect, isStaffRole, RequireRole } from './components/RouteGuards'
import Login from './pages/Login'
import Signup from './pages/Signup'
import StudentDashboard from './pages/StudentDashboard'
import InstructorDashboard from './pages/InstructorDashboard'
import LandingPage from './pages/LandingPage'
import Leaderboard from './pages/Leaderboard'
import CredentialVerification from './pages/CredentialVerification'
import NotificationCenter from './components/NotificationCenter'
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
  const location = useLocation()
  const [theme, setTheme] = useState(() => localStorage.getItem('academy-theme') || 'dark')
  const [menuOpen, setMenuOpen] = useState(false)
  const [installPrompt, setInstallPrompt] = useState(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('academy-theme', theme)
  }, [theme])

  useEffect(() => {
    function handleInstallPrompt(event) {
      event.preventDefault()
      setInstallPrompt(event)
    }

    function handleAppInstalled() {
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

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
      <header className={`topbar ${menuOpen ? 'menu-open' : ''}`}>
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" />
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav id="primary-navigation" className={`topnav ${menuOpen ? 'topnav-open' : ''}`}>
          {!user && location.pathname === '/' && (
            <>
              <a href="#learning-path" className="nav-link landing-nav-link" onClick={() => setMenuOpen(false)}>Learning paths</a>
              <a href="#why-academy" className="nav-link landing-nav-link" onClick={() => setMenuOpen(false)}>About</a>
            </>
          )}
          {user ? (
            <>
              <span className="user-pill">
                {profile?.role || 'student'} · {profile?.full_name || profile?.email || 'User'}
              </span>
              {isStaff ? (
                <Link to="/instructor" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Instructor
                </Link>
              ) : (
                <Link to="/dashboard" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Dashboard
                </Link>
              )}
              <Link to="/leaderboard" className="nav-link" onClick={() => setMenuOpen(false)}>
                Leaderboard
              </Link>
              <NotificationCenter userId={user.id} />
              <button type="button" className="ghost-button" onClick={() => { setMenuOpen(false); signOut() }}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-link" onClick={() => setMenuOpen(false)}>
                Sign in
              </Link>
              <Link to="/signup" className="nav-link" onClick={() => setMenuOpen(false)}>
                Enroll now
              </Link>
            </>
          )}
          {installPrompt && (
            <button type="button" className="install-button" onClick={installApp}>
              Install app
            </button>
          )}
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? '☼' : '☾'}
          </button>
        </nav>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<LandingPage isAuthenticated={Boolean(user)} isStaff={isStaff} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/certificates/:publicId" element={<CredentialVerification />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <StudentDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <RequireAuth>
                <Leaderboard />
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