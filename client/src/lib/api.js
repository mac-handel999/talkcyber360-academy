import { supabase } from './supabase'

// Use the local Express server during development and same-origin Vercel functions in production.
export const API_BASE = import.meta.env.VITE_API_URL || (
  import.meta.env.DEV ? 'http://localhost:3000' : '/api'
)

// Thin wrapper around fetch that attaches the current Supabase access token.
export async function apiFetch(path, options = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const headers = new Headers(options.headers)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (!headers.has('Content-Type') && options.body && !isFormData) {
    headers.set('Content-Type', 'application/json')
  }
  if (session?.access_token) {
    headers.set('Authorization', `Bearer ${session.access_token}`)
  }

  const apiPath = path.startsWith('/') ? path.slice(1) : path
  const res = await fetch(`${API_BASE.replace(/\/+$/, '')}/${apiPath}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed: ${res.status}`)
  }
  if (res.status === 204) return null
  return res.json().catch(() => {
    throw new Error('The server returned an unexpected response. Please try again.')
  })
}