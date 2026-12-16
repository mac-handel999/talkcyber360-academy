/* ==========================================================================
   TalkCyber360 Academy — ProfileDrawer
   Slides from the right: avatar + name + role + sign out, grouped links.
   Name + role only, never email. Backdrop closes on outside click / Esc.
   ========================================================================== */

import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { SvgIcon } from './ui/icons'
import { contactEntry, mailtoLink, whatsappLink } from '../config/contact'

const GROUPS = [
  {
    title: 'Dashboard',
    items: [
      { label: 'My Learning', href: '/dashboard', icon: 'Compass' },
    ],
  },
  {
    title: 'Profile',
    items: [
      { label: 'Update Profile', href: '/profile', icon: 'User' },
      { label: 'Badges & Certificates', href: '/credentials', icon: 'Award' },
      { label: 'Learning History', href: '/history', icon: 'BookOpen' },
      { label: 'Transcript', href: '/transcript', icon: 'BookOpen' },
    ],
  },
  {
    title: 'Support',
    items: [
      { label: 'Help', href: '/help', icon: 'Share2' },
      { label: 'Feedback', href: '/feedback', icon: 'Share2' },
      { label: 'Contact us', href: '/contact', icon: 'Share2' },
    ],
  },
]

export default function ProfileDrawer({ open, onOpenChange, profile }) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { signOut } = useAuth()
  const displayName = (profile && profile.username) || 'Learner'
  const role = (profile && profile.role) || 'student'

  const academy = contactEntry('academy')
  const whatsappHref = whatsappLink(academy, t('contact.whatsappGreeting'))
  const emailHref = mailtoLink(academy, { subject: t('contact.emailSubject') })
  const communityHref = String(academy.whatsappCommunity || '').trim()
  const externalSupportItems = [
    ...(whatsappHref ? [{ label: t('contact.chatOnWhatsApp'), href: whatsappHref, icon: 'Share2', external: true }] : []),
    ...(emailHref ? [{ label: t('contact.emailUs'), href: emailHref, icon: 'Mail', external: true }] : []),
    ...(communityHref ? [{ label: t('contact.joinCommunity'), href: communityHref, icon: 'Users', external: true }] : []),
  ]
  const groups = GROUPS.map((group) => (
    group.title === 'Support'
      ? { ...group, items: [...group.items, ...externalSupportItems] }
      : group
  ))

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') close() }
    if (open) window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, close])

  if (!open) return null

  const isStaff = role === 'instructor_admin' || role === 'instructor' || role === 'admin'

  const handleSignOut = async () => {
    close()
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  return (
    <>
      <div
        className="ui-profile-overlay"
        onClick={close}
        onKeyDown={(e) => { if (e.key === 'Escape') close() }}
        role="presentation"
        tabIndex={-1}
      />
      <div className="ui-profile-drawer" role="dialog" aria-modal="true" aria-label="Profile menu" onClick={(e) => e.stopPropagation()}>
        <div className="ui-profile__header">
          <button type="button" className="ui-profile__close" onClick={close} aria-label="Close">
            <SvgIcon name="X" size={20} stroke={2} />
          </button>
          <div className="ui-profile__user">
            <div className="ui-profile__avatar-wrap">
              <div className="ui-profile__avatar" aria-hidden="true">
                {displayName.charAt(0).toUpperCase()}
              </div>
            </div>
            <div className="ui-profile__copy">
              <div className="ui-profile__name">{displayName}</div>
              <div className="ui-profile__role">{role.charAt(0).toUpperCase() + role.slice(1)}</div>
              {isStaff && <span className="ui-profile__badge">Staff</span>}
            </div>
          </div>
          <button type="button" className="ui-profile__signout" onClick={handleSignOut}>
            <SvgIcon name="LogOut" size={16} stroke={2} /> Sign out
          </button>
        </div>

        <nav className="ui-profile__nav">
          {groups.map((group) => (
            <div key={group.title} className="ui-profile__group">
              <p className="ui-profile__group-title">{group.title}</p>
              <ul className="ui-profile__list">
                {group.items.map((item) => (
                  <li key={item.label} className="ui-profile__list-item">
                    {item.external ? (
                      <a
                        href={item.href}
                        className="ui-profile__list-link ui-profile__list-link--external"
                        target={item.href.startsWith('mailto:') ? undefined : '_blank'}
                        rel={item.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                        onClick={close}
                      >
                        <SvgIcon name={item.icon} size={16} stroke={2} />
                        <span>{item.label}</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="ui-profile__list-link"
                        onClick={() => { close(); navigate(item.href) }}
                      >
                        <SvgIcon name={item.icon} size={16} stroke={2} />
                        <span>{item.label}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </>
  )
}
