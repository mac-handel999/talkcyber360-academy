// TalkCyber360 Academy — Server-side contact configuration.
// Mirror of client/src/config/contact.js (single source of truth for the UI).
// Keep the two in sync: this copy builds the contact footer appended to
// outgoing email. Empty values are omitted from the footer automatically.
//
// Formats: whatsapp = digits only ('2348012345678'); whatsappCommunity =
// 'https://chat.whatsapp.com/...' invite; email = plain address;
// linkedin/x/facebook/youtube/website = full https:// URLs.

const emptyEntry = {
  name: '',
  whatsapp: '',
  whatsappCommunity: '',
  email: '',
  linkedin: '',
  x: '',
  facebook: '',
  youtube: '',
  website: '',
  hours: '',
}

export const CONTACT = {
  academy: {
    ...emptyEntry,
    name: 'TalkCyber360 Academy',
  },
  company: {
    ...emptyEntry,
    name: 'TalkCyber360',
  },
}

export function whatsappDigits(value) {
  return String(value || '').replace(/\D/g, '')
}

export function whatsappLink(entry, message) {
  const digits = whatsappDigits(entry?.whatsapp)
  if (!digits) return ''
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}

// Ordered [{ label, href }] for every configured channel of an entry.
export function contactLinks(entry) {
  const links = []
  const whatsapp = whatsappLink(entry)
  if (whatsapp) links.push({ label: 'WhatsApp', href: whatsapp })
  const community = String(entry?.whatsappCommunity || '').trim()
  if (community) links.push({ label: 'Join our WhatsApp community', href: community })
  const email = String(entry?.email || '').trim()
  if (email) links.push({ label: 'Email us', href: `mailto:${email}` })
  const socials = [
    ['linkedin', 'LinkedIn'],
    ['x', 'X (Twitter)'],
    ['facebook', 'Facebook'],
    ['youtube', 'YouTube'],
    ['website', 'Website'],
  ]
  for (const [key, label] of socials) {
    const href = String(entry?.[key] || '').trim()
    if (href) links.push({ label, href })
  }
  return links
}

// Plain-text footer block, '' when nothing is configured.
export function contactFooterText(entry = CONTACT.academy) {
  const links = contactLinks(entry)
  if (links.length === 0) return ''
  const name = entry?.name || 'TalkCyber360 Academy'
  const lines = links.map((link) => `${link.label}: ${link.href}`)
  if (entry?.hours) lines.push(`Support hours: ${entry.hours}`)
  return `\n\n— ${name}\n${lines.join('\n')}`
}

// HTML footer block, '' when nothing is configured.
export function contactFooterHtml(entry = CONTACT.academy) {
  const links = contactLinks(entry)
  if (links.length === 0) return ''
  const name = entry?.name || 'TalkCyber360 Academy'
  const items = links
    .map((link) => `<a href="${link.href}">${link.label}</a>`)
    .join(' · ')
  const hours = entry?.hours ? `<br>Support hours: ${entry.hours}` : ''
  return `<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 12px">`
    + `<p style="font-size:13px;color:#6b7280;margin:0">— ${name}<br>${items}${hours}</p>`
}
