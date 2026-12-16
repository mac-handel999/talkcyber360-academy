/* ==========================================================================
   TalkCyber360 Academy — SocialLinks
   Renders contact/social links from client/src/config/contact.js.
   Empty config values are hidden automatically (renders null when a scope
   has no channels). Brand icons are inline simple-icons-style SVGs because
   lucide has no brand glyphs and react-icons is not available offline.
   ========================================================================== */

import { useTranslation } from 'react-i18next'
import { useMemo } from 'react'
import SvgIcon from './ui/icons'
import {
  CONTACT_SCOPES,
  contactEntry,
  mailtoLink,
  whatsappLink,
} from '../config/contact'

function BrandIcon({ name, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  }
  switch (name) {
    case 'whatsapp':
      return (
        <svg {...common} viewBox="0 0 448 512">
          <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg {...common}>
          <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.55C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.72C24 .77 23.2 0 22.22 0z" />
        </svg>
      )
    case 'x':
      return (
        <svg {...common}>
          <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zm-1.29 19.49h2.04L6.49 3.24H4.3z" />
        </svg>
      )
    case 'facebook':
      return (
        <svg {...common}>
          <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.89v2.26h3.32l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07" />
        </svg>
      )
    case 'youtube':
      return (
        <svg {...common}>
          <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />
        </svg>
      )
    case 'whatsappCommunity':
      return <SvgIcon name="Users" size={size} stroke={2} />
    case 'email':
      return <SvgIcon name="Mail" size={size} stroke={2} />
    case 'website':
      return <SvgIcon name="Globe" size={size} stroke={2} />
    default:
      return null
  }
}

// Build the ordered channel list for one scope entry. `t` resolves labels;
// `message`/`subject`/`body` pre-fill the WhatsApp / email links.
function buildLinks(entry, scope, t, { message, subject, body, channels }) {
  const wanted = channels && channels.length ? channels : null
  const include = (key) => !wanted || wanted.includes(key)
  const links = []

  if (include('whatsapp')) {
    const href = whatsappLink(entry, message || t('contact.whatsappGreeting'))
    if (href) links.push({ key: 'whatsapp', href, label: t('contact.chatOnWhatsApp'), scope, external: true })
  }
  if (include('whatsappCommunity')) {
    const href = String(entry.whatsappCommunity || '').trim()
    if (href) links.push({ key: 'whatsappCommunity', href, label: t('contact.joinCommunity'), scope, external: true })
  }
  if (include('email')) {
    const href = mailtoLink(entry, { subject: subject || t('contact.emailSubject'), body })
    if (href) links.push({ key: 'email', href, label: t('contact.emailUs'), value: entry.email, scope, external: false })
  }
  const socials = [
    ['linkedin', 'contact.linkedin'],
    ['x', 'contact.x'],
    ['facebook', 'contact.facebook'],
    ['youtube', 'contact.youtube'],
    ['website', 'contact.website'],
  ]
  for (const [key, labelKey] of socials) {
    if (!include(key)) continue
    const href = String(entry[key] || '').trim()
    if (href) links.push({ key, href, label: t(labelKey), scope, external: true })
  }
  return links
}

const ICON_SIZES = { sm: 16, md: 20, lg: 24 }

/**
 * SocialLinks — config-driven contact/social links.
 * @param {'icons'|'list'|'buttons'} variant
 * @param {'academy'|'company'|'both'} scope
 * @param {'sm'|'md'|'lg'} size
 * @param {string} message  Pre-filled WhatsApp message.
 * @param {string} subject  Pre-filled email subject.
 * @param {string} body     Pre-filled email body.
 * @param {string[]} channels  Optional allow-list, e.g. ['whatsapp', 'email'].
 * @param {Array} entries   Optional explicit link list (tests/storybook).
 */
export default function SocialLinks({
  variant = 'icons',
  scope = 'academy',
  size = 'md',
  message = '',
  subject = '',
  body = '',
  channels = null,
  entries = null,
  className = '',
}) {
  const { t } = useTranslation()
  const scopes = scope === 'both' ? CONTACT_SCOPES : [scope]

  const groups = useMemo(() => {
    if (entries) return [{ scope, links: entries }]
    return scopes
      .map((s) => ({
        scope: s,
        label: s === 'company' ? t('contact.company') : t('contact.academy'),
        links: buildLinks(contactEntry(s), s, t, { message, subject, body, channels }),
      }))
      .filter((g) => g.links.length > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, message, subject, body, channels, entries, t])

  if (groups.length === 0) return null

  const iconSize = ICON_SIZES[size] || ICON_SIZES.md
  const showGroupLabels = groups.length > 1

  return (
    <div className={`social-links social-links--${variant} social-links--${size} ${className}`}>
      {groups.map((group) => (
        <div key={group.scope} className="social-links__group">
          {showGroupLabels && (
            <span className="social-links__group-label">{group.label}</span>
          )}
          <div className="social-links__list" role="list">
            {group.links.map((link) => {
              const aria = showGroupLabels ? `${link.label} — ${group.label}` : link.label
              return (
                <a
                  key={`${group.scope}-${link.key}`}
                  href={link.href}
                  className="social-links__item"
                  aria-label={aria}
                  title={aria}
                  {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  <span className="social-links__icon" aria-hidden="true">
                    <BrandIcon name={link.key} size={iconSize} />
                  </span>
                  {variant !== 'icons' && (
                    <span className="social-links__label">
                      {link.label}
                      {variant === 'list' && link.value ? (
                        <span className="social-links__value">{link.value}</span>
                      ) : null}
                    </span>
                  )}
                </a>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

