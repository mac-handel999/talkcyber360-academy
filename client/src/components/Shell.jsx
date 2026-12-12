import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import {
  Button,
  Card,
  Badge,
  Avatar,
  Dropdown,
  DropdownItem,
  Drawer,
  Skeleton,
  StatTile,
} from './ui'
import { userAvatarColor, userInitials } from '../lib/avatar'
import { profileDisplayName } from '../lib/displayName'
import ErrorBoundary from './ErrorBoundary'

const SIDEBAR_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: '◈' },
  { key: 'courses', label: 'My Courses', href: '/dashboard', icon: '⌘' },
  { key: 'catalogue', label: 'Course Catalogue', href: '/courses', icon: '☰' },
  { key: 'quizzes', label: 'Quizzes', href: '/dashboard', icon: '⟁' },
        { key: 'badges', label: 'Badges & Certificates', href: '/credentials', icon: '✦' },
  { key: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: '★' },
  { key: 'schedule', label: 'Schedule', href: '/dashboard', icon: '⟳' },
  { key: 'inbox', label: 'Inbox', href: '/dashboard', icon: '✉' },
]

const STAFF_ITEMS = [
  { key: 'manage-courses', label: 'Manage Courses', href: '/instructor', icon: '⚙' },
  { key: 'submissions', label: 'Submissions & Grading', href: '/instructor', icon: '📄' },
  { key: 'approvals', label: 'Approvals', href: '/instructor', icon: '✅' },
  { key: 'announcements', label: 'Announcements', href: '/instructor', icon: '📢' },
]

export default function Shell({ children }) {
  const { user, profile, signOut, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifLoading, setNotifLoading] = useState(false)

  const isStaff = useMemo(() => {
    const role = profile?.role
    return role === 'instructor_admin' || role === 'instructor' || role === 'admin'
  }, [profile?.role])

  const displayName = useMemo(() => profileDisplayName(profile), [profile])

  const avatarInitials = useMemo(() => userInitials(displayName), [displayName])
  const avatarColor = useMemo(() => userAvatarColor(displayName), [displayName])

  useEffect(() => {
    const handleResize = () => setSidebarOpen(false)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Close the mobile drawer when navigating
  useEffect(() => {
    const timer = window.setTimeout(() => setSidebarOpen(false), 0)
    return () => window.clearTimeout(timer)
  }, [location.pathname])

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

  const handleMenu = () => {
    if (window.innerWidth >= 1024) {
      setCollapsed((c) => !c)
    } else {
      setSidebarOpen((o) => !o)
    }
  }

  const handleOverlayKeyDown = (e) => {
    if (e.key === 'Escape') setSidebarOpen(false)
  }

  const userMenuItems = (
    <div style={{ padding: 12 }}>
      <DropdownItem onClick={() => navigate('/dashboard')}>My Dashboard</DropdownItem>
      {isStaff && <DropdownItem onClick={() => navigate('/instructor')}>Instructor Portal</DropdownItem>}
      <DropdownItem onClick={() => navigate('/leaderboard')}>Leaderboard</DropdownItem>
      <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
      <DropdownItem onClick={() => signOut()}>Sign out</DropdownItem>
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
              onClick={() => {
                setNotificationsOpen(false)
                navigate(item.link || '/dashboard')
              }}
              style={{
                display: 'flex',
                alignItems: 'start',
                gap: 8,
                padding: 10,
                border: 'none',
                background: item.read_at ? 'transparent' : 'rgba(0, 229, 238, 0.06)',
                borderRadius: 8,
                cursor: 'pointer',
                textAlign: 'left',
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
        <Button variant="ghost" size="sm" onClick={() => setNotificationsOpen(false)} fullWidth>
          Mark all read
        </Button>
        <button
          type="button"
          style={{
            flex: 1,
            padding: '8px 10px',
            border: '1px solid var(--border)',
            borderRadius: 8,
            background: 'transparent',
            color: 'var(--text-secondary)',
            fontSize: '0.82rem',
            cursor: 'pointer',
            textAlign: 'left',
          }}
          onClick={() => {
            // Browser notification permission toggle moved here
            if ('Notification' in window) {
              Notification.requestPermission()
            }
          }}
        >
          Enable browser pop-ups
        </button>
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
      {/* Mobile drawer overlay — only in the DOM when open and below 1024px */}
      {sidebarOpen && window.innerWidth < 1024 && (
        <div
          className="shell-overlay"
          onClick={() => setSidebarOpen(false)}
          onKeyDown={handleOverlayKeyDown}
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
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
              <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" style={{ height: 32, width: 'auto' }} />
            </Link>
          </div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
            {navItems.map((item) => (
              <Button
                key={item.key}
                variant={item.active ? 'primary' : 'ghost'}
                size="sm"
                fullWidth
                onClick={() => { navigate(item.href); setSidebarOpen(false); setCollapsed(false) }}
                style={{ justifyContent: 'flex-start', textAlign: 'left' }}
              >
                <span style={{ marginRight: 8, opacity: 0.8 }}>{item.icon}</span>
                <span className="sidebar-nav-label">{item.label}</span>
              </Button>
            ))}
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
              ☰
            </button>
            <div className="breadcrumb">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {location.pathname.split('/').filter(Boolean).pop() || 'home'}
              </span>
            </div>
          </div>

          <div className="topbar-center">
            <div style={{ position: 'relative', maxWidth: 420, width: '100%' }}>
              <input
                type="search"
                placeholder="Search courses, lessons, quizzes…"
                className="search-input"
                spellCheck={false}
              />
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}>🔍</span>
            </div>
          </div>

          <div className="topbar-right">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              onKeyDown={(e) => { if (e.key === 'Enter') setNotificationsOpen(!notificationsOpen) }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 10px',
                border: '1px solid var(--border)',
                borderRadius: 10,
                background: 'var(--surface-raised)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: 1.25 }}>✉</span>
              {unreadCount > 0 && (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 18,
                  height: 18,
                  borderRadius: 9,
                  background: 'var(--danger)',
                  color: '#fff',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                }}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </div>

            <Button type="button" variant="ghost" size="sm" onClick={() => {
              const root = document.documentElement
              const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
              root.dataset.theme = next
              localStorage.setItem('academy-theme', next)
            }} aria-label="Toggle theme">
              {document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'}
            </Button>

            <div className="user-menu-wrapper" style={{ position: 'relative', display: 'inline-block' }}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                aria-haspopup="true"
                aria-expanded={userMenuOpen}
              >
                <Avatar src="" alt={displayName} size="sm" status={true} className="header-avatar" />
                <span className="topbar-username" style={{ marginLeft: 6, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>{displayName}</span>
              </Button>
              <Dropdown open={userMenuOpen} onOpenChange={setUserMenuOpen} align="right">
                {userMenuItems}
              </Dropdown>
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>
        </main>

        {notificationsPanel}
      </div>
    </div>
  )
}
