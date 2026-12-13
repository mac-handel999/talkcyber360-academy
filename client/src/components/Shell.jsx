import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import {
  Button,
  Avatar,
  Dropdown,
  DropdownItem,
  Drawer,
  SvgIcon,
} from './ui'
import { profileDisplayName } from '../lib/displayName'
import ErrorBoundary from './ErrorBoundary'
import AnnouncementBanner from '../components/AnnouncementBanner'
import MegaMenu from '../components/MegaMenu'
import ProfileDrawer from '../components/ProfileDrawer'

const SIDEBAR_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard' },
  { key: 'courses', label: 'My Courses', href: '/dashboard', icon: 'LayoutList' },
  { key: 'catalogue', label: 'Course Catalogue', href: '/courses', icon: 'BookOpen' },
  { key: 'quizzes', label: 'Quizzes', href: '/dashboard', icon: 'Target' },
  { key: 'badges', label: 'Badges & Certificates', href: '/credentials', icon: 'Award' },
  { key: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: 'TrendingUp' },
  { key: 'schedule', label: 'Schedule', href: '/dashboard', icon: 'Compass' },
  { key: 'inbox', label: 'Inbox', href: '/dashboard', icon: 'Mail' },
]

const MOBILE_NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard' },
  { key: 'courses', label: 'My Courses', href: '/dashboard', icon: 'LayoutList' },
  { key: 'badges', label: 'Badges', href: '/credentials', icon: 'Award' },
  { key: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: 'TrendingUp' },
  { key: 'profile', label: 'Profile', href: '/profile', icon: 'User' },
]

const STAFF_ITEMS = [
  { key: 'manage-courses', label: 'Manage Courses', href: '/instructor', icon: 'Settings' },
  { key: 'submissions', label: 'Submissions & Grading', href: '/instructor', icon: 'FileText' },
  { key: 'approvals', label: 'Approvals', href: '/instructor', icon: 'ShieldCheck' },
  { key: 'announcements', label: 'Announcements', href: '/instructor', icon: 'Megaphone' },
]

const SCOPES = [
  { label: 'All', value: 'all' },
  { label: 'Courses', value: 'courses' },
  { label: 'Lessons', value: 'lessons' },
  { label: 'Quizzes', value: 'quizzes' },
]

const LANGUAGES = [
  { label: 'English', value: 'en' },
  { label: 'Español', value: 'es' },
  { label: 'Français', value: 'fr' },
]

export default function Shell({ children }) {
  const { user, profile, signOut, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifLoading, setNotifLoading] = useState(false)
  const [searchScope, setSearchScope] = useState('all')
  const [language, setLanguage] = useState('en')

  const isStaff = useMemo(() => {
    const role = profile?.role
    return role === 'instructor_admin' || role === 'instructor' || role === 'admin'
  }, [profile?.role])

  const displayName = useMemo(() => profileDisplayName(profile), [profile])

  const closeAllOverlays = useCallback(() => {
    setMegaOpen(false)
    setProfileOpen(false)
    setNotificationsOpen(false)
  }, [])

  const openMega = useCallback(() => {
    closeAllOverlays()
    setMegaOpen(true)
  }, [closeAllOverlays])

  const openProfile = useCallback(() => {
    closeAllOverlays()
    setProfileOpen(true)
  }, [closeAllOverlays])

  const openNotifications = useCallback(() => {
    closeAllOverlays()
    setNotificationsOpen(true)
  }, [closeAllOverlays])

  useEffect(() => {
    const handleResize = () => setSidebarOpen(false)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setSidebarOpen(false), 0)
    return () => window.clearTimeout(timer)
  }, [location.pathname])

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') closeAllOverlays()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [closeAllOverlays])

  async function loadNotifications() {
    if (!user) return
    setNotifLoading(true)
    try {
      const items = await apiFetch('/academy/notifications')
      setNotifications(items)
      setUnreadCount(items.filter((i) => !i.read_at).length)
    } catch {
      setNotifications([])
      setUnreadCount(0)
    } finally {
      setNotifLoading(false)
    }
  }

  useEffect(() => {
    if (user) loadNotifications()
  }, [user])

  const activeKey = useMemo(() => {
    const path = location.pathname
    if (path.startsWith('/instructor')) return 'manage-courses'
    if (path === '/leaderboard') return 'leaderboard'
    return 'dashboard'
  }, [location.pathname])

  const navItems = useMemo(() => {
    const base = SIDEBAR_ITEMS.map((item) => ({ ...item, active: activeKey === item.key }))
    if (isStaff) return [...base, ...STAFF_ITEMS.map((item) => ({ ...item, active: activeKey === item.key }))]
    return base
  }, [activeKey, isStaff])

  const mobileNavItems = useMemo(() => {
    const items = [...MOBILE_NAV_ITEMS]
    if (isStaff) items.splice(3, 0, { key: 'instructor', label: 'Instructor', href: '/instructor', icon: 'Settings' })
    return items.map((item) => ({ ...item, active: location.pathname === item.href || location.pathname.startsWith(item.href + '/') }))
  }, [isStaff, location.pathname])

  const handleMenu = () => {
    if (window.innerWidth >= 1024) {
      setCollapsed((c) => !c)
    } else {
      setSidebarOpen((o) => !o)
    }
  }

  const userMenuItems = (
    <div style={{ padding: 12 }}>
      <DropdownItem onClick={() => { closeAllOverlays(); navigate('/dashboard') }}>My Dashboard</DropdownItem>
      {isStaff && <DropdownItem onClick={() => { closeAllOverlays(); navigate('/instructor') }}>Instructor Portal</DropdownItem>}
      <DropdownItem onClick={() => { closeAllOverlays(); navigate('/leaderboard') }}>Leaderboard</DropdownItem>
      <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
      <DropdownItem onClick={() => { closeAllOverlays(); signOut() }}>Sign out</DropdownItem>
    </div>
  )

  const notificationsPanel = (
    <Drawer open={notificationsOpen} onOpenChange={setNotificationsOpen} side="right">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700 }}>Notifications</h2>
        <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{notifications.length} items</span>
      </div>
      {notifLoading ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading…</div>
      ) : notifications.length === 0 ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>You're all caught up.</div>
      ) : (
        <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setNotificationsOpen(false); navigate(item.link || '/dashboard') }}
              style={{
                display: 'flex', alignItems: 'start', gap: 8, padding: 10, border: 'none',
                background: item.read_at ? 'transparent' : 'rgba(0, 229, 238, 0.06)', borderRadius: 8,
                cursor: 'pointer', textAlign: 'left',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-primary)' }}>{item.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>{item.body}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  {new Date(item.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      <div style={{ padding: 12, borderTop: '1px solid var(--border)', marginTop: 8, display: 'flex', gap: 8 }}>
        <Button variant="ghost" size="sm" onClick={() => { setNotificationsOpen(false); apiFetch('/academy/notifications/read-all', { method: 'POST' }).catch(() => {}) }} fullWidth>
          Mark all read
        </Button>
        <Link to="/dashboard" style={{ textDecoration: 'none' }}>
          <button type="button" style={{ flex: 1, padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.82rem', cursor: 'pointer', textAlign: 'left' }}>
            Go to Inbox
          </button>
        </Link>
      </div>
    </Drawer>
  )

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh', color: 'var(--text-secondary)' }}>
        Loading your session…
      </div>
    )
  }

  return (
    <div className={`app-shell${collapsed ? ' app-shell--rail' : ''}`}>
      <AnnouncementBanner />

      {/* Mobile sidebar overlay — only while open and below 1024px */}
      {sidebarOpen && window.innerWidth < 1024 && (
        <div
          className="shell-overlay"
          onClick={() => setSidebarOpen(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') setSidebarOpen(false) }}
          role="presentation"
          tabIndex={-1}
        />
      )}

      {/* Sidebar — fixed icon rail/full on desktop, off-screen drawer on mobile */}
      <aside
        className={[
          'sidebar',
          collapsed ? 'sidebar--collapsed' : '',
          sidebarOpen && window.innerWidth < 1024 ? 'sidebar--open' : '',
        ].filter(Boolean).join(' ')}
      >
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
              <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" style={{ height: 32, width: 'auto' }} />
            </Link>
          </div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            {navItems.map((item) => {
              return (
                <Button
                  key={item.key}
                  variant={item.active ? 'primary' : 'ghost'}
                  size="sm"
                  fullWidth
                  onClick={() => { navigate(item.href); setSidebarOpen(false); setCollapsed(false) }}
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  <SvgIcon name={item.icon} size={20} stroke={1.5} style={{ marginRight: 8, opacity: 0.85 }} />
                  <span className="sidebar-nav-label">{item.label}</span>
                </Button>
              )
            })}
          </nav>
          <div style={{ paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar src="" alt={displayName} size="md" status={true} className="sidebar-avatar" />
            <div className="sidebar-user-copy" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {displayName}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{profile?.role || 'student'}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className={`shell-body ${collapsed ? 'shell-body--collapsed' : ''}`}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="shell-menu-toggle"
              onClick={handleMenu}
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!collapsed}
            >
              <SvgIcon name="Menu" size={20} stroke={1.5} />
            </button>
            <Link to="/" className="topbar-brand" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8, marginRight: 16 }}>
              <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" style={{ height: 28, width: 'auto' }} />
              <span className="topbar-brand-text">TalkCyber360</span>
            </Link>
            <Button type="button" variant="outline" size="sm" onClick={openMega} aria-expanded={megaOpen} aria-haspopup="true">
              <SvgIcon name="Menu" size={16} stroke={2} style={{ marginRight: 6 }} /> Explore
            </Button>
          </div>

          <div className="topbar-center">
            <div style={{ position: 'relative', maxWidth: 460, width: '100%', display: 'flex', alignItems: 'center', gap: 8 }}>
              <select
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value)}
                className="search-scope"
                aria-label="Search scope"
              >
                {SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <input
                type="search"
                placeholder="Search courses, lessons, quizzes…"
                className="search-input"
                spellCheck={false}
              />
              <SvgIcon name="Search" size={16} stroke={1.5} style={{ position: 'absolute', left: 70, color: 'var(--text-muted)' }} />
            </div>
          </div>

          <div className="topbar-right">
            <a href="/dashboard" className="topbar-tab" style={{ textDecoration: 'none', color: 'var(--text-secondary)' }}>
              My Learning
            </a>

            <div className="topbar-lang" style={{ display: 'flex', alignItems: 'center', gap: 2, marginRight: 10 }}>
              <SvgIcon name="GlobeLang" size={16} stroke={1.5} style={{ color: 'var(--text-muted)' }} />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label="Language"
                className="lang-select"
              >
                {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>

            <button
              type="button"
              className="topbar-help"
              onClick={() => navigate('/dashboard')}
              aria-label="Help"
              title="Help"
            >
              <SvgIcon name="QuestionMark" size={18} stroke={1.5} />
            </button>

            <div
              role="button"
              tabIndex={0}
              onClick={openNotifications}
              onKeyDown={(e) => { if (e.key === 'Enter') openNotifications() }}
              className="topbar-bell"
              aria-label={unreadCount > 0 ? `${unreadCount} notifications` : 'Notifications'}
              aria-haspopup="true"
              aria-expanded={notificationsOpen}
            >
              <SvgIcon name={unreadCount > 0 ? 'Bell' : 'BellDot'} size={20} stroke={1.5} />
              {unreadCount > 0 && (
                <span className="topbar-bell-dot" />
              )}
            </div>

            <div className="user-menu-wrapper" style={{ position: 'relative', display: 'inline-block' }}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={openProfile}
                aria-haspopup="true"
                aria-expanded={profileOpen}
              >
                <Avatar src="" alt={displayName} size="sm" status={true} className="header-avatar" />
                <span className="topbar-username" style={{ marginLeft: 6, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>{displayName}</span>
                <span style={{ marginLeft: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>{profile?.role || 'student'}</span>
              </Button>
              <Dropdown open={profileOpen} onOpenChange={setProfileOpen} align="right">
                {userMenuItems}
              </Dropdown>
            </div>

            <button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const root = document.documentElement
                const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
                root.dataset.theme = next
                localStorage.setItem('academy-theme', next)
              }}
              aria-label={document.documentElement.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title="Toggle theme"
            >
              {document.documentElement.dataset.theme === 'dark' ? (
                <SvgIcon name="Sun" size={18} stroke={1.5} />
              ) : (
                <SvgIcon name="Moon" size={18} stroke={1.5} />
              )}
            </button>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary key={location.pathname}>{children ?? <Outlet />}</ErrorBoundary>
        </main>

        {notificationsPanel}

        {/* Mobile footer nav bar — icon + text buttons on small screens */}
        {window.innerWidth < 1024 && (
          <nav className="mobile-footer-nav" aria-label="Main navigation">
            {mobileNavItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`mobile-footer-item ${item.active ? 'mobile-footer-item--active' : ''}`}
                onClick={() => { navigate(item.href) }}
              >
                <SvgIcon name={item.icon} size={20} stroke={1.5} />
                <span className="mobile-footer-label">{item.label}</span>
              </button>
            ))}
          </nav>
        )}

      </div>

      {megaOpen && <MegaMenu open={megaOpen} onOpenChange={setMegaOpen} />}
      {profileOpen && <ProfileDrawer open={profileOpen} onOpenChange={setProfileOpen} profile={profile} />}
    </div>
  )
}
