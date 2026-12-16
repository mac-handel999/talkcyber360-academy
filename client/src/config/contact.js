// TalkCyber360 Academy — Contact & social links configuration (single source of truth)
// Every contact/social link in the app reads from THIS file. Change a value
// here once and it updates everywhere. Leave a value empty ('') to hide
// that icon/link everywhere automatically — no dead icons are shipped.
//
// Formats:
// - whatsapp: digits only, international format, no '+', spaces or dashes
//   (e.g. '2348012345678' for +234 801 234 5678). Used as https://wa.me/<digits>.
// - whatsappCommunity: a WhatsApp group/community invite URL
//   (e.g. 'https://chat.whatsapp.com/XXXXXXXXXX').
// - email: a plain support address (e.g. 'support@yourdomain.com').
//   Used as mailto:<address>.
// - linkedin / x / facebook / youtube / website: full https:// URLs.
// - hours: free text, e.g. 'Mon–Fri, 9am–5pm WAT'. Empty hides the hours line.
//
// Academy and Company are separate so the two brands can have different
// accounts. If both brands share the same accounts, copy the same values
// into both blocks (or leave company empty and use scope="academy").
//
// NOTE: mirror these values in server/config/contact.js (email footers).
// These values are PUBLIC — use business accounts/numbers only.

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

// Keep in sync with the client config above. The server reads its copy in
// server/config/contact.js to build the footer appended to outgoing email.
export const CONTACT_SCOPES = ['academy', 'company']

// Strip everything except digits from a WhatsApp number.
export function whatsappDigits(value) {
  return String(value || '').replace(/\D/g, '')
}

// https://wa.me/<digits>?text=<url-encoded message> — '' when no number set.
export function whatsappLink(entry, message) {
  const digits = whatsappDigits(entry?.whatsapp)
  if (!digits) return ''
  const text = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${text}`
}

// mailto:<address>?subject=...&body=... — '' when no email set.
export function mailtoLink(entry, { subject = '', body = '' } = {}) {
  const email = String(entry?.email || '').trim()
  if (!email) return ''
  const params = new URLSearchParams()
  if (subject) params.set('subject', subject)
  if (body) params.set('body', body)
  const query = params.toString()
  return query ? `mailto:${email}?${query}` : `mailto:${email}`
}

// True when an entry has at least one usable channel.
export function hasContact(entry) {
  if (!entry) return false
  return Boolean(
    whatsappDigits(entry.whatsapp)
    || String(entry.whatsappCommunity || '').trim()
    || String(entry.email || '').trim()
    || String(entry.linkedin || '').trim()
    || String(entry.x || '').trim()
    || String(entry.facebook || '').trim()
    || String(entry.youtube || '').trim()
    || String(entry.website || '').trim()
  )
}

// True when the given scope ('academy' | 'company') has any channel.
export function hasScopeContact(scope) {
  return hasContact(CONTACT[scope])
}

// Resolve an entry by scope, falling back to the academy entry.
export function contactEntry(scope) {
  return CONTACT[scope] || CONTACT.academy
}
