import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { createClient } from '@supabase/supabase-js'
import submissionsRoutes from './routes/submissions.js'
import assignmentsRoutes from './routes/assignments.js'
import coursesRoutes from './routes/courses.js'
import authRoutes from './routes/auth.js'
import emailRoutes from './routes/emails.js'
import academyRoutes from './routes/academy.js'
import enrollmentsRoutes from './routes/enrollments.js'

const app = express()
const port = process.env.PORT || 3000
app.set('trust proxy', 1)

// Service-role client — used for storage signed URLs and admin queries.
// This key must never be sent to the browser.
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
)

// CORS limited to the configured client URL, plus Vercel preview origins.
const configuredClientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
const isPreview = process.env.VERCEL_ENV === 'preview'
app.use(
  cors({
    origin: (origin, callback) => {
      // Same-origin requests (no Origin header) — /api calls are same-origin.
      if (!origin) return callback(null, true)
      if (origin === configuredClientUrl) return callback(null, true)
      // Allow *.vercel.app preview origins only on preview deployments.
      if (isPreview && origin.endsWith('.vercel.app')) return callback(null, true)
      return callback(new Error(`Not allowed by CORS: ${origin}`))
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

app.use(express.json({ limit: '256kb' }))

// Attach the service-role client to every request for routes that need it.
app.use((req, res, next) => {
  req.supabase = supabase
  next()
})

// In Vercel services mode the /api prefix is part of the path forwarded by
// the top-level rewrite. Strip it so Express routes (mounted without /api)
// match in both production and local development.
app.use((req, res, next) => {
  if (req.url.startsWith('/api/') || req.url === '/api') {
    req.url = req.url.replace(/^\/api/, '') || '/'
  }
  next()
})

app.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }))

app.use('/auth', authRoutes)
app.use('/emails', emailRoutes)
app.use('/academy', academyRoutes)
app.use('/submissions', submissionsRoutes)
app.use('/assignments', assignmentsRoutes)
app.use('/courses', coursesRoutes)
app.use('/enrollments', enrollmentsRoutes)

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err)
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500
  if (err.retryAfter) res.set('Retry-After', err.retryAfter)
  const message = status < 500 ? err.message : 'Internal server error'
  res.status(status).json({ error: message })
})

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`server running on http://localhost:${port}`)
  })
}

export default app