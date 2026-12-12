// A username must never be rendered if it is actually an email address.
// Some profiles were created with username === email; prefer the person's
// real name, then a non-email username, then a neutral fallback.
export function profileDisplayName(profile, fallback = 'Learner') {
  if (!profile) return fallback
  const fullName = typeof profile.full_name === 'string' ? profile.full_name.trim() : ''
  if (fullName) return fullName
  const username = typeof profile.username === 'string' ? profile.username.trim() : ''
  if (username && username !== profile.email && !username.includes('@')) return username
  return fallback
}

export function safePublicLabel(value, fallback = 'Academy learner') {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed || trimmed.includes('@')) return fallback
  return trimmed
}
