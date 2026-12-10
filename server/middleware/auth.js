import { createClient } from '@supabase/supabase-js'

// Anon-key client used only to verify the Bearer JWT locally.
function anonClient() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  })
}

// Verifies the Supabase JWT in the Authorization header and attaches
// `req.user` (auth user) and `req.profile` (row from public.profiles).
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
    if (!token) return res.status(401).json({ error: 'Missing authorization token' })

    const supabase = anonClient()
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }

    req.user = data.user

    // Load the authoritative role using the service-role client, bypassing RLS.
    const { data: profile, error: profileError } = await req.supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', data.user.id)
      .maybeSingle()

    if (profileError) return next(profileError)
    if (!profile) return res.status(403).json({ error: 'Profile not found' })
    req.profile = profile
    return next()
  } catch (error) {
    return next(error)
  }
}

// Allow only the given roles. Must be used after requireAuth.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.profile) return res.status(401).json({ error: 'Unauthorized' })
    if (!roles.includes(req.profile.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' })
    }
    next()
  }
}

// Convenience alias for staff roles.
export function requireStaff(req, res, next) {
  return requireRole('instructor_admin', 'instructor', 'admin')(req, res, next)
}

export default requireAuth