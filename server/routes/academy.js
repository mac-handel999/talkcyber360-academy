import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { sendBatchEmail } from '../lib/sendliberty.js'

const router = Router()
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_SCHEDULE_TEXT = 200
const MAX_CLASS_DURATION_MS = 8 * 60 * 60 * 1000
const BATCH_SIZE = 450

function isIsoDate(value) {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
}

function validHttpsUrl(value) {
  if (value === null || value === '') return true
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function validateScheduleItem(body, { partial = false } = {}) {
  const fields = {}
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() ||
      body.title.trim().length > MAX_SCHEDULE_TEXT || /[\r\n]/.test(body.title)) {
      return { error: 'Schedule title is required and must be 200 characters or fewer.' }
    }
    fields.title = body.title.trim()
  }
  if (!partial || body.notes !== undefined) {
    const notes = body.notes ?? ''
    if (typeof notes !== 'string' || notes.length > 2000) {
      return { error: 'Notes must be 2000 characters or fewer.' }
    }
    fields.notes = notes.trim() || null
  }
  if (!partial || body.starts_at !== undefined) {
    if (!isIsoDate(body.starts_at)) return { error: 'Start time must be an ISO date and time with a timezone.' }
    fields.starts_at = new Date(body.starts_at).toISOString()
  }
  if (!partial || body.ends_at !== undefined) {
    if (!isIsoDate(body.ends_at)) return { error: 'End time must be an ISO date and time with a timezone.' }
    fields.ends_at = new Date(body.ends_at).toISOString()
  }
  if (fields.starts_at && fields.ends_at) {
    const duration = Date.parse(fields.ends_at) - Date.parse(fields.starts_at)
    if (duration <= 0 || duration > MAX_CLASS_DURATION_MS) {
      return { error: 'End time must be after start time and within 8 hours.' }
    }
  }
  return { fields }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

async function getStudents(supabase) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, username')
    .eq('role', 'student')
    .order('id')
  if (error) throw error
  return data
}

async function enqueueClassNotice(supabase, session, { includeEmail = true } = {}) {
  const students = await getStudents(supabase)
  if (!students.length) return { total: 0 }

  const notificationRows = students.map((student) => ({
    profile_id: student.id,
    class_session_id: session.id,
    title: session.title,
    body: session.description || `A live class is scheduled for ${new Date(session.starts_at).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC.`,
    link: '/dashboard#class-schedule',
  }))
  const { error: notificationError } = await supabase
    .from('notifications')
    .upsert(notificationRows, { onConflict: 'profile_id,class_session_id', ignoreDuplicates: true })
  if (notificationError) throw notificationError

  if (includeEmail) {
    const startUtc = new Date(session.starts_at).toLocaleString('en-GB', {
      timeZone: 'UTC',
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    for (let index = 0; index < students.length; index += BATCH_SIZE) {
      const recipients = students.slice(index, index + BATCH_SIZE).map((student) => ({
        email: student.email,
        variables: {
          name: escapeHtml(student.full_name || student.username || 'student'),
          class_title: escapeHtml(session.title),
          class_time: `${startUtc} UTC`,
          details: escapeHtml(session.description || ''),
          meeting_link: session.teams_url || '',
        },
      }))
      await sendBatchEmail({
        subject: 'Academy class update: {{class_title}}',
        text: 'Hello {{name}},\n\n{{details}}\n\nClass time: {{class_time}}\n{{meeting_link}}',
        html: '<p>Hello {{name}},</p><p>{{details}}</p><p>Class time: {{class_time}}</p><p>{{meeting_link}}</p>',
        recipients,
      })
    }
  }
  return { total: students.length }
}

async function enqueueAnnouncement(supabase, announcement) {
  const students = await getStudents(supabase)
  if (!students.length) return 0
  const notifications = students.map((student) => ({
    profile_id: student.id,
    announcement_id: announcement.id,
    title: announcement.title,
    body: announcement.body,
    link: '/dashboard',
  }))
  const { error } = await supabase
    .from('notifications')
    .upsert(notifications, { onConflict: 'profile_id,announcement_id', ignoreDuplicates: true })
  if (error) throw error

  for (let index = 0; index < students.length; index += BATCH_SIZE) {
    const recipients = students.slice(index, index + BATCH_SIZE).map((student) => ({
      email: student.email,
      variables: {
        name: escapeHtml(student.full_name || student.username || 'student'),
        announcement_title: escapeHtml(announcement.title),
        announcement_body: escapeHtml(announcement.body),
      },
    }))
    await sendBatchEmail({
      subject: 'Academy announcement: {{announcement_title}}',
      text: 'Hello {{name}},\n\n{{announcement_body}}',
      html: '<p>Hello {{name}},</p><p>{{announcement_body}}</p>',
      recipients,
    })
  }
  return students.length
}

router.get('/leaderboard', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase.rpc('get_academy_leaderboard')
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.post('/activity/heartbeat', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const activityDate = new Date().toISOString().slice(0, 10)
    const { error } = await req.supabase
      .from('student_activity')
      .upsert(
        { student_id: req.user.id, activity_date: activityDate },
        { onConflict: 'student_id,activity_date', ignoreDuplicates: true },
      )
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.get('/schedule/mine', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('personal_study_schedule')
      .select('id, title, notes, starts_at, ends_at, created_at')
      .eq('student_id', req.user.id)
      .order('starts_at')
      .limit(100)
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.post('/schedule/mine', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { fields, error: validationError } = validateScheduleItem(req.body || {})
    if (validationError) return res.status(400).json({ error: validationError })
    if (Date.parse(fields.starts_at) < Date.now() - 60 * 60 * 1000) {
      return res.status(400).json({ error: 'Choose a study time that has not already passed.' })
    }
    const { data, error } = await req.supabase
      .from('personal_study_schedule')
      .insert({ ...fields, student_id: req.user.id })
      .select('id, title, notes, starts_at, ends_at, created_at')
      .single()
    if (error) return next(error)
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/schedule/mine/:id', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'A valid schedule id is required.' })
    const { data, error } = await req.supabase
      .from('personal_study_schedule')
      .delete()
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .select('id')
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Study plan not found.' })
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.get('/schedule/classes', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('class_sessions')
      .select('id, title, description, starts_at, ends_at, teams_url, created_at')
      .gte('ends_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order('starts_at')
      .limit(100)
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.post('/schedule/classes', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const body = req.body || {}
    const { fields, error: validationError } = validateScheduleItem(body)
    if (validationError) return res.status(400).json({ error: validationError })
    if (typeof body.description !== 'undefined' &&
      (typeof body.description !== 'string' || body.description.length > 2000)) {
      return res.status(400).json({ error: 'Class details must be 2000 characters or fewer.' })
    }
    if (!validHttpsUrl(body.teams_url)) {
      return res.status(400).json({ error: 'Meeting link must be a valid HTTPS URL.' })
    }
    if (Date.parse(fields.starts_at) <= Date.now()) {
      return res.status(400).json({ error: 'Class start time must be in the future.' })
    }

    const sessionFields = {
      title: fields.title,
      description: body.description?.trim() || null,
      starts_at: fields.starts_at,
      ends_at: fields.ends_at,
      teams_url: body.teams_url?.trim() || null,
      created_by: req.user.id,
    }
    const { data: session, error } = await req.supabase
      .from('class_sessions')
      .insert(sessionFields)
      .select('id, title, description, starts_at, ends_at, teams_url, created_at')
      .single()
    if (error) return next(error)

    let deliveryWarning
    try {
      const { total } = await enqueueClassNotice(req.supabase, session)
      if (total) deliveryWarning = undefined
    } catch (notificationError) {
      console.error('Class was scheduled but some student notifications could not be sent.', {
        status: notificationError.status,
        code: notificationError.code,
      })
      deliveryWarning = 'Class saved, but student notifications or email delivery could not be completed.'
    }
    return res.status(201).json({
      ...session,
      ...(deliveryWarning ? { notification_warning: deliveryWarning } : {}),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/announcements', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { title, body } = req.body || {}
    if (typeof title !== 'string' || !title.trim() || title.trim().length > MAX_SCHEDULE_TEXT || /[\r\n]/.test(title)) {
      return res.status(400).json({ error: 'Memo title is required and must be 200 characters or fewer.' })
    }
    if (typeof body !== 'string' || !body.trim() || body.trim().length > 5000) {
      return res.status(400).json({ error: 'Memo text is required and must be 5000 characters or fewer.' })
    }
    const { data: announcement, error } = await req.supabase
      .from('academy_announcements')
      .insert({ title: title.trim(), body: body.trim(), created_by: req.user.id })
      .select('id, title, body, created_at')
      .single()
    if (error) return next(error)

    let recipients = 0
    let notificationWarning
    try {
      recipients = await enqueueAnnouncement(req.supabase, announcement)
    } catch (deliveryError) {
      console.error('Announcement was saved but student delivery could not be completed.', {
        status: deliveryError.status,
        code: deliveryError.code,
      })
      notificationWarning = 'Memo saved, but some student notifications or emails could not be delivered.'
    }
    return res.status(201).json({
      id: announcement.id,
      recipients,
      ...(notificationWarning ? { notification_warning: notificationWarning } : {}),
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('notifications')
      .select('id, title, body, link, read_at, created_at')
      .eq('profile_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.patch('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    const { error } = await req.supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('profile_id', req.user.id)
      .is('read_at', null)
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'A valid notification id is required.' })
    const { data, error } = await req.supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('profile_id', req.user.id)
      .select('id')
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Notification not found.' })
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.get('/schedule/reminders', async (req, res, next) => {
  try {
    const expected = process.env.CRON_SECRET
    const token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : ''
    if (!expected) return res.status(503).json({ error: 'Scheduled email reminders are not configured.' })
    const expectedBytes = Buffer.from(expected)
    const tokenBytes = Buffer.from(token)
    if (expectedBytes.length !== tokenBytes.length || !timingSafeEqual(expectedBytes, tokenBytes)) {
      return res.status(401).json({ error: 'Unauthorized.' })
    }

    const now = new Date()
    const reminderWindow = new Date(now.getTime() + 48 * 60 * 60 * 1000)
    const { data: sessions, error } = await req.supabase
      .from('class_sessions')
      .select('id, title, description, starts_at, ends_at, teams_url')
      .gte('starts_at', now.toISOString())
      .lte('starts_at', reminderWindow.toISOString())
      .is('reminder_sent_at', null)
      .order('starts_at')
      .limit(20)
    if (error) return next(error)

    const delivered = []
    for (const session of sessions) {
      await enqueueClassNotice(req.supabase, session)
      const { error: updateError } = await req.supabase
        .from('class_sessions')
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq('id', session.id)
        .is('reminder_sent_at', null)
      if (updateError) return next(updateError)
      delivered.push(session.id)
    }
    return res.json({ reminders_sent: delivered.length })
  } catch (error) {
    return next(error)
  }
})

export default router
