import app from '../server/server.js'

export default function handler(req, res) {
  const url = new URL(req.url, 'https://vercel.local')
  const route = url.searchParams.get('route')

  if (!route || route.startsWith('/') || route.split('/').includes('..')) {
    return res.status(400).json({ error: 'Invalid API route.' })
  }

  url.searchParams.delete('route')
  req.url = `/${route}${url.searchParams.size ? `?${url.searchParams.toString()}` : ''}`
  return app(req, res)
}
