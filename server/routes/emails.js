import { Router } from 'express'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { getBatchEmailStatus, sendBatchEmail } from '../lib/sendliberty.js'

const router = Router()
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BATCH_ID_PATTERN = /^[a-z0-9_-]{10,100}$/i
const MAX_RECIPIENTS = 450
const MAX_HTML_LENGTH = 100_000
const MAX_TEXT_LENGTH = 50_000

router.get('/recipients', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('profiles')
      .select('id, email, full_name, username, role')
      .order('full_name')
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.post('/batch', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { user_ids: userIds, subject, html, text, replyTo } = req.body || {}
    if (!Array.isArray(userIds) || userIds.length === 0 || userIds.length > MAX_RECIPIENTS) {
      return res.status(400).json({ error: `Provide between 1 and ${MAX_RECIPIENTS} registered user IDs.` })
    }
    if (userIds.some((id) => typeof id !== 'string' || !UUID_PATTERN.test(id))) {
      return res.status(400).json({ error: 'Every recipient must be a valid user ID.' })
    }
    if (typeof subject !== 'string' || !subject.trim() || subject.length > 998 || /[\r\n]/.test(subject)) {
      return res.status(400).json({ error: 'A valid email subject of 998 characters or fewer is required.' })
    }
    if (html !== undefined && (typeof html !== 'string' || html.length > MAX_HTML_LENGTH)) {
      return res.status(400).json({ error: 'HTML content is invalid or too long.' })
    }
    if (text !== undefined && (typeof text !== 'string' || text.length > MAX_TEXT_LENGTH)) {
      return res.status(400).json({ error: 'Plain-text content is invalid or too long.' })
    }
    if (!html?.trim() && !text?.trim()) {
      return res.status(400).json({ error: 'Provide HTML or plain-text email content.' })
    }
    if (replyTo !== undefined && (typeof replyTo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo))) {
      return res.status(400).json({ error: 'replyTo must be a valid email address.' })
    }

    const uniqueIds = [...new Set(userIds)]
    const { data: profiles, error } = await req.supabase
      .from('profiles')
      .select('id, email, full_name, username')
      .in('id', uniqueIds)

    if (error) return next(error)
    if (profiles.length !== uniqueIds.length) {
      return res.status(400).json({ error: 'One or more recipients are not registered users.' })
    }

    const result = await sendBatchEmail({
      subject: subject.trim(),
      html,
      text,
      replyTo,
      recipients: profiles.map((profile) => ({
        email: profile.email,
        variables: {
          name: profile.full_name || profile.username || 'student',
          username: profile.username || '',
        },
      })),
    })

    return res.status(202).json(result)
  } catch (error) {
    return next(error)
  }
})

router.get('/batch/:batchId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { batchId } = req.params
    if (!BATCH_ID_PATTERN.test(batchId)) {
      return res.status(400).json({ error: 'A valid Sendliberty batch ID is required.' })
    }
    return res.json(await getBatchEmailStatus(batchId))
  } catch (error) {
    return next(error)
  }
})

export default router
