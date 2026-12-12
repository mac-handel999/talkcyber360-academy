const AVATAR_COLORS = [
  '#00e5ee', '#00f0f5', '#10b981', '#34d399', '#22c55e',
  '#6366f1', '#818cf8', '#a78bfa', '#c084fc', '#d8b4fe',
  '#f472b6', '#fb7185', '#ef4444', '#f87171', '#fbbf24',
  '#f59e0b', '#06b6d4', '#14b8a6', '#84cc16', '#a3e635',
]

export function userInitials(username) {
  if (!username) return '?'
  const parts = username.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}

export function userAvatarColor(username) {
  if (!username) return AVATAR_COLORS[0]
  let hash = 0
  for (let i = 0; i < username.length; i++) {
    hash = (hash << 5) - hash + username.charCodeAt(i)
    hash |= 0
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}
