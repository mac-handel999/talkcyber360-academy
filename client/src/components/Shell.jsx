import { useTranslation } from 'react-i18next'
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
import SocialLinks from '../components/SocialLinks'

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
  { label: 'French', value: 'fr' },
  { label: 'Spanish', value: 'es' },
  { label: 'Hausa', value: 'ha' },
  { label: 'Yoruba', value: 'yo' },
  { label: 'Igbo', value: 'ig' },
  { label: 'Nigerian Pidgin', value: 'pcm' },
  { label: 'Swahili', value: 'sw' },
]

export default function Shell({ children }) {
  const [searchScope, setSearchScope] = useState('all')
  const { user, profile, signOut, loading } = useAuth()
  const { i18n, t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifLoading, setNotifLoading] = useState(false)
  const language = (i18n.language || 'en').slice(0, 2)
  const setLanguage = (lang) => {
    i18n.changeLanguage(lang)
    try { localStorage.setItem('academy-language', lang) } catch { /* ignore */ }
  }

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

  const openNotifications = useCallback(() => {
    closeAllOverlays()
    setNotificationsOpen(true)
  }, [closeAllOverlays])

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
    if (user) {
      const id = setTimeout(() => loadNotifications(), 0)
      return () => clearTimeout(id)
    }
  }, [user])

  const activeKey = useMemo(() => {
    const path = location.pathname
    if (path.startsWith('/instructor')) return 'manage-courses'
    if (path === '/leaderboard') return 'leaderboard'
    if (path === '/courses' || path.startsWith('/courses/')) return 'courses'
    if (path === '/credentials') return 'badges'
    if (path === '/profile' || path === '/history' || path === '/transcript') return 'dashboard'
    return 'dashboard'
  }, [location.pathname])

  const navItems = useMemo(() => {
    const base = SIDEBAR_ITEMS.map((item) => ({ ...item, active: activeKey === item.key, label: t(`nav.${item.key}`) }))
    if (isStaff) return [...base, ...STAFF_ITEMS.map((item) => ({ ...item, active: activeKey === item.key, label: t(`nav.${item.key}`) }))]
    return base
  }, [activeKey, isStaff, t])

  const mobileNavItems = useMemo(() => {
    const items = [...MOBILE_NAV_ITEMS].map((item) => ({ ...item, label: t(`nav.${item.key}`) }))
    if (isStaff) items.splice(3, 0, { key: 'instructor', label: t('nav.instructorPortal'), href: '/instructor', icon: 'Settings' })
    return items.map((item) => ({ ...item, active: location.pathname === item.href || location.pathname.startsWith(item.href + '/') }))
  }, [isStaff, location.pathname, t])

  const handleMenu = () => {
    setCollapsed((c) => !c)
  }

  const userMenuItems = (
    <div style={{ padding: 12 }}>
      <DropdownItem onClick={() => { closeAllOverlays(); navigate('/dashboard') }}>{t('nav.dashboard')}</DropdownItem>
      <DropdownItem onClick={() => { closeAllOverlays(); navigate('/profile') }}>{t('nav.profile')}</DropdownItem>
      {isStaff && <DropdownItem onClick={() => { closeAllOverlays(); navigate('/instructor') }}>{t('nav.instructorPortal')}</DropdownItem>}
      <DropdownItem onClick={() => { closeAllOverlays(); navigate('/leaderboard') }}>{t('nav.leaderboard')}</DropdownItem>
      <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
      <DropdownItem onClick={() => { closeAllOverlays(); signOut().then(() => navigate('/login', { replace: true })) }}>{t('nav.signOut')}</DropdownItem>
    </div>
  )

  const notificationsPanel = (
    <Drawer open={notificationsOpen} onOpenChange={setNotificationsOpen} side="right">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700 }}>{t('shell.notifications')}</h2>
        <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{notifications.length} items</span>
      </div>
      {notifLoading ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading…</div>
      ) : notifications.length === 0 ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
          <p style={{ margin: '0 0 12px' }}>{t('shell.notificationsEmpty')}</p>
          <p style={{ margin: '0 0 12px' }}>{t('contact.communityCardText')}</p>
          <SocialLinks variant="buttons" scope="academy" channels={['whatsappCommunity', 'whatsapp']} />
        </div>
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

      {/* Sidebar — desktop only (>= 1024px). Hidden on mobile; the footer nav bar handles navigation. */}
      {window.innerWidth >= 1024 && (
        <aside
          className={[
            'sidebar',
            collapsed ? 'sidebar--collapsed' : '',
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
                  onClick={() => { navigate(item.href); setCollapsed(false) }}
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  <SvgIcon name={item.icon} size={20} stroke={1.5} style={{ marginRight: 8, opacity: 0.85 }} />
                  <span className="sidebar-nav-label">{item.label}</span>
                </Button>
              )
            })}
          </nav>
          <div className="sidebar-contact">
            <SocialLinks variant="icons" scope="academy" size="sm" />
            <SocialLinks variant="buttons" scope="academy" size="sm" channels={['whatsappCommunity']} />
          </div>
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
      )}

      <div className={`shell-body ${collapsed ? 'shell-body--collapsed' : ''}`}>
        <header className="topbar">
          <div className="topbar-left">
            {window.innerWidth >= 1024 && (
              <button
                type="button"
                className="shell-menu-toggle"
                onClick={handleMenu}
                aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
                aria-expanded={!collapsed}
              >
                <SvgIcon name="Menu" size={20} stroke={1.5} />
              </button>
            )}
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
                {SCOPES.map((s) => <option key={s.value} value={s.value}>{t(`common.${s.label.toLowerCase()}`)}</option>)}
              </select>
              <input
                type="search"
                placeholder="Search courses, lessons, quizzes…"
                className="search-input"
                spellCheck={false}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const q = e.currentTarget.value.trim()
                    if (q) navigate(`/courses?search=${encodeURIComponent(q)}`)
                  }
                }}
              />
              <SvgIcon name="Search" size={16} stroke={1.5} style={{ position: 'absolute', left: 70, color: 'var(--text-muted)' }} />
            </div>
          </div>

          <div className="topbar-right">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/dashboard')}
              aria-label={t('nav.myLearning')}
            >
              {t('nav.myLearning')}
            </Button>

            <div className="topbar-lang" style={{ display: 'flex', alignItems: 'center', gap: 2, marginRight: 10 }}>
              <SvgIcon name="GlobeLang" size={16} stroke={1.5} style={{ color: 'var(--text-muted)' }} />
              <select
                value={language}
                onChange={(e) => {
                  const lang = e.target.value
                  setLanguage(lang)
                  i18n.changeLanguage(lang)
                  try { localStorage.setItem('academy-language', lang) } catch { /* ignore */ }
                }}
                aria-label="Language"
                className="lang-select"
                style={{ minWidth: 90 }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="topbar-help"
              onClick={() => navigate('/dashboard')}
              aria-label={t('shell.help')}
              title={t('shell.help')}
            >
              <SvgIcon name="QuestionMark" size={18} stroke={1.5} />
            </button>

            <div
              role="button"
              tabIndex={0}
              onClick={openNotifications}
              onKeyDown={(e) => { if (e.key === 'Enter') openNotifications() }}
              className="topbar-bell"
              aria-label={unreadCount > 0 ? `${unreadCount} ${t('shell.notifications')}` : t('shell.notifications')}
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
                onClick={() => { closeAllOverlays(); navigate('/profile') }}
                aria-label={t('nav.profile')}
              >
                <Avatar src="" alt={displayName} size="sm" status={true} className="header-avatar" />
                <span className="topbar-username" style={{ marginLeft: 6, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>{displayName}</span>
                <span style={{ marginLeft: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t(`common.${profile?.role || 'student'}`)}</span>
              </Button>
              <Dropdown open={profileOpen} onOpenChange={setProfileOpen} align="right">
                {userMenuItems}
              </Dropdown>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const root = document.documentElement
                const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
                root.dataset.theme = next
                try { localStorage.setItem('academy-theme', next) } catch { /* ignore */ }
              }}
              aria-label={document.documentElement.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={document.documentElement.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              <SvgIcon name={document.documentElement.dataset.theme === 'dark' ? 'Sun' : 'Moon'} size={18} stroke={1.5} />
            </Button>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary key={location.pathname}>{children ?? <Outlet />}</ErrorBoundary>
        </main>

        <footer className="app-footer-bar">
          <span>© {new Date().getFullYear()} TalkCyber360 Academy</span>
          <SocialLinks variant="icons" scope="academy" size="sm" />
          <Link to="/contact" className="footer-contact-link">{t('contact.contactUs')}</Link>
        </footer>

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
