import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { createCredentialPdf } from '../lib/credentials.js'
import { sendBatchEmail, sendEmail } from '../lib/sendliberty.js'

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

function academyOrigin() {
  const configured = process.env.CLIENT_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173')
  return new URL(configured).origin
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

router.get('/awards/mine', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const [badgesResult, certificatesResult, pointsResult] = await Promise.all([
      req.supabase
        .from('module_badges')
        .select('id, public_id, earned_at, course_modules(title, course_id, courses(course_code, course_name))')
        .eq('student_id', req.user.id)
        .order('earned_at', { ascending: false }),
      req.supabase
        .from('course_certificates')
        .select('id, public_id, status, created_at, reviewed_at, rejection_reason, courses(course_code, course_name)')
        .eq('student_id', req.user.id)
        .order('created_at', { ascending: false }),
      req.supabase
        .from('academy_point_events')
        .select('points')
        .eq('student_id', req.user.id),
    ])
    if (badgesResult.error) return next(badgesResult.error)
    if (certificatesResult.error) return next(certificatesResult.error)
    if (pointsResult.error) return next(pointsResult.error)
    return res.json({
      badges: badgesResult.data,
      certificates: certificatesResult.data,
      points: pointsResult.data.reduce((total, event) => total + event.points, 0),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/awards/evaluate', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { data: courses, error: coursesError } = await req.supabase
      .from('courses')
      .select('id')
    if (coursesError) return next(coursesError)
    const results = await Promise.all(courses.map(async (course) => {
      const { data, error } = await req.supabase.rpc('evaluate_course_awards', {
        p_student_id: req.user.id,
        p_course_id: course.id,
      })
      if (error) throw error
      return data
    }))
    return res.json({
      badges_awarded: results.reduce((total, result) => total + result.badges_awarded, 0),
      certificates_submitted: results.filter((result) => result.certificate_submitted).length,
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/certificates/review', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { data: requests, error } = await req.supabase
      .from('course_certificates')
      .select('id, student_id, created_at, profiles!course_certificates_student_id_fkey(username, full_name), courses(id, course_code, course_name)')
      .eq('status', 'pending_review')
      .order('created_at')
      .limit(100)
    if (error) return next(error)
    if (!requests.length) return res.json([])

    const courseIds = [...new Set(requests.map((request) => request.courses.id))]
    const studentIds = [...new Set(requests.map((request) => request.student_id))]
    const { data: modules, error: modulesError } = await req.supabase
      .from('course_modules')
      .select('id, course_id, title')
      .in('course_id', courseIds)
    if (modulesError) return next(modulesError)
    if (!modules.length) return res.json(requests.map((request) => ({
      ...request,
      completion_evidence: [],
      total_modules: 0,
    })))
    const { data: badges, error: badgesError } = await req.supabase
      .from('module_badges')
      .select('student_id, module_id')
      .in('student_id', studentIds)
      .in('module_id', modules.map((module) => module.id))
    if (badgesError) return next(badgesError)

    return res.json(requests.map((request) => {
      const courseModules = modules.filter((module) => module.course_id === request.courses.id)
      const completedModuleIds = new Set(badges
        .filter((badge) => badge.student_id === request.student_id)
        .map((badge) => badge.module_id))
      return {
        ...request,
        completion_evidence: courseModules
          .filter((module) => completedModuleIds.has(module.id))
          .map((module) => module.title),
        total_modules: courseModules.length,
      }
    }))
  } catch (error) {
    return next(error)
  }
})

router.post('/certificates/:id/resubmit', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'A valid certificate id is required.' })
    const { data: certificate, error: certificateError } = await req.supabase
      .from('course_certificates')
      .select('id, course_id, status')
      .eq('id', req.params.id)
      .eq('student_id', req.user.id)
      .maybeSingle()
    if (certificateError) return next(certificateError)
    if (!certificate || certificate.status !== 'rejected') {
      return res.status(409).json({ error: 'Only a returned certificate can be resubmitted.' })
    }
    const { data, error } = await req.supabase.rpc('evaluate_course_awards', {
      p_student_id: req.user.id,
      p_course_id: certificate.course_id,
    })
    if (error) return next(error)
    if (!data.certificate_submitted) {
      return res.status(409).json({ error: 'The programme completion requirements are not currently met.' })
    }
    return res.json({ status: 'pending_review' })
  } catch (error) {
    return next(error)
  }
})

router.post('/certificates/:id/approve', requireAuth, requireStaff, async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'A valid certificate id is required.' })
    let { data: certificate, error: certificateError } = await req.supabase
      .from('course_certificates')
      .select('id, public_id, status, student_id, courses(course_code, course_name), profiles!course_certificates_student_id_fkey(email, full_name, username)')
      .eq('id', req.params.id)
      .maybeSingle()
    if (certificateError) return next(certificateError)
    if (!certificate) return res.status(404).json({ error: 'Certificate request not found.' })
    if (certificate.status === 'issuing') {
      const { error: recoveryError } = await req.supabase
        .from('course_certificates')
        .update({ status: 'pending_review', reviewed_by: null, reviewed_at: null })
        .eq('id', certificate.id)
        .eq('status', 'issuing')
        .lt('reviewed_at', new Date(Date.now() - 10 * 60 * 1000).toISOString())
      if (recoveryError) return next(recoveryError)
      const { data: refreshedCertificate, error: refreshError } = await req.supabase
        .from('course_certificates')
        .select('id, public_id, status, student_id, courses(course_code, course_name), profiles!course_certificates_student_id_fkey(email, full_name, username)')
        .eq('id', certificate.id)
        .maybeSingle()
      if (refreshError) return next(refreshError)
      certificate = refreshedCertificate
    }
    if (certificate.status !== 'pending_review') {
      return res.status(409).json({ error: `Certificate request is already ${certificate.status}.` })
    }

    const { data: claimed, error: claimError } = await req.supabase
      .from('course_certificates')
      .update({ status: 'issuing', reviewed_by: req.user.id, reviewed_at: new Date().toISOString() })
      .eq('id', certificate.id)
      .eq('status', 'pending_review')
      .select('id')
      .maybeSingle()
    if (claimError) return next(claimError)
    if (!claimed) return res.status(409).json({ error: 'Another staff member is reviewing this certificate.' })

    const verificationUrl = `${academyOrigin()}/certificates/${certificate.public_id}`
    let pdf
    try {
      pdf = await createCredentialPdf({
        kind: 'certificate',
        student: certificate.profiles,
        course: `${certificate.courses.course_code} · ${certificate.courses.course_name}`,
        publicId: certificate.public_id,
        issuedAt: new Date().toISOString(),
        verificationUrl,
      })
    } catch (pdfError) {
      const { error: releaseError } = await req.supabase
        .from('course_certificates')
        .update({ status: 'pending_review', reviewed_by: null, reviewed_at: null })
        .eq('id', certificate.id)
        .eq('status', 'issuing')
      if (releaseError) console.error('Certificate PDF generation failed and review claim could not be released.', { certificateId: certificate.id })
      return next(pdfError)
    }

    const reviewedAt = new Date().toISOString()
    const { error: approveError } = await req.supabase
      .from('course_certificates')
      .update({ status: 'approved', reviewed_by: req.user.id, reviewed_at: reviewedAt, rejection_reason: null })
      .eq('id', certificate.id)
      .eq('status', 'issuing')
    if (approveError) {
      const { error: releaseError } = await req.supabase
        .from('course_certificates')
        .update({ status: 'pending_review', reviewed_by: null, reviewed_at: null })
        .eq('id', certificate.id)
        .eq('status', 'issuing')
      if (releaseError) console.error('Certificate approval failed and review claim could not be released.', { certificateId: certificate.id })
      return next(approveError)
    }

    const { error: notificationError } = await req.supabase
      .from('notifications')
      .upsert({
        profile_id: certificate.student_id,
        certificate_id: certificate.id,
        title: 'Your certificate is approved',
        body: `${certificate.courses.course_name} certificate is ready to download and share.`,
        link: '/dashboard#credentials',
        read_at: null,
      }, { onConflict: 'profile_id,certificate_id' })
    if (notificationError) {
      console.error('Certificate was approved but the student inbox notification failed.', { certificateId: certificate.id })
    }

    let emailWarning
    try {
      await sendEmail({
        to: certificate.profiles.email,
        subject: `Your TalkCyber360 Academy certificate: ${certificate.courses.course_name}`,
        html: `<p>Hello ${escapeHtml(certificate.profiles.full_name || certificate.profiles.username || 'learner')},</p><p>Your certificate for <strong>${escapeHtml(certificate.courses.course_name)}</strong> has been reviewed and approved.</p><p><a href="${verificationUrl}">View and share your verified certificate</a>. A PDF copy is attached.</p>`,
        text: `Your certificate for ${certificate.courses.course_name} has been approved. View and share it at ${verificationUrl}. A PDF copy is attached.`,
        attachments: [{
          filename: `talkcyber360-certificate-${certificate.public_id}.pdf`,
          content: pdf.toString('base64'),
          type: 'application/pdf',
        }],
      })
    } catch (emailError) {
      console.error('Certificate was approved but its email could not be sent.', { status: emailError.status })
      emailWarning = 'Certificate approved, but the email could not be sent.'
    }

    return res.json({
      status: 'approved',
      public_id: certificate.public_id,
      verification_url: verificationUrl,
      ...(emailWarning ? { email_warning: emailWarning } : {}),
      ...(notificationError ? { notification_warning: 'Certificate approved, but the inbox notification could not be delivered.' } : {}),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/certificates/:id/reject', requireAuth, requireStaff, async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'A valid certificate id is required.' })
    const reason = req.body?.reason
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      return res.status(400).json({ error: 'Provide a rejection reason of 1000 characters or fewer.' })
    }
    const { data, error } = await req.supabase
      .from('course_certificates')
      .update({
        status: 'rejected',
        reviewed_by: req.user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: reason.trim(),
      })
      .eq('id', req.params.id)
      .eq('status', 'pending_review')
      .select('id, student_id')
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(409).json({ error: 'Certificate request is no longer awaiting review.' })
    const { error: notificationError } = await req.supabase
      .from('notifications')
      .upsert({
        profile_id: data.student_id,
        certificate_id: data.id,
        title: 'Certificate needs another review',
        body: reason.trim(),
        link: '/dashboard#credentials',
        read_at: null,
      }, { onConflict: 'profile_id,certificate_id' })
    if (notificationError) return next(notificationError)
    return res.json({ status: 'rejected' })
  } catch (error) {
    return next(error)
  }
})

router.get('/certificates/verify/:publicId', async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.publicId)) return res.status(404).json({ error: 'Credential not found.' })
    const { data: certificate, error: certificateError } = await req.supabase
      .from('course_certificates')
      .select('public_id, reviewed_at, profiles!course_certificates_student_id_fkey(username), courses(course_code, course_name)')
      .eq('public_id', req.params.publicId)
      .eq('status', 'approved')
      .maybeSingle()
    if (certificateError) return next(certificateError)
    if (certificate) {
      return res.json({
        type: 'course_certificate',
        public_id: certificate.public_id,
        username: certificate.profiles.username,
        course_code: certificate.courses.course_code,
        title: certificate.courses.course_name,
        issued_at: certificate.reviewed_at,
      })
    }
    const { data: badge, error: badgeError } = await req.supabase
      .from('module_badges')
      .select('public_id, earned_at, profiles!module_badges_student_id_fkey(username), course_modules(title, courses(course_code, course_name))')
      .eq('public_id', req.params.publicId)
      .maybeSingle()
    if (badgeError) return next(badgeError)
    if (!badge) return res.status(404).json({ error: 'Credential not found.' })
    return res.json({
      type: 'module_badge',
      public_id: badge.public_id,
      username: badge.profiles.username,
      course_code: badge.course_modules.courses.course_code,
      course_name: badge.course_modules.courses.course_name,
      title: badge.course_modules.title,
      issued_at: badge.earned_at,
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/badges/:publicId/download', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.publicId)) return res.status(404).json({ error: 'Badge not found.' })
    const { data: badge, error } = await req.supabase
      .from('module_badges')
      .select('public_id, student_id, earned_at, profiles(username, full_name), course_modules(title, courses(course_code, course_name))')
      .eq('public_id', req.params.publicId)
      .maybeSingle()
    if (error) return next(error)
    if (!badge) return res.status(404).json({ error: 'Badge not found.' })
    if (badge.student_id !== req.user.id && !['instructor_admin', 'instructor', 'admin'].includes(req.profile.role)) {
      return res.status(403).json({ error: 'Forbidden.' })
    }
    const pdf = await createCredentialPdf({
      kind: 'badge',
      student: badge.profiles,
      course: `${badge.course_modules.courses.course_code} · ${badge.course_modules.courses.course_name}`,
      module: badge.course_modules.title,
      publicId: badge.public_id,
      issuedAt: badge.earned_at,
      verificationUrl: `${academyOrigin()}/certificates/${badge.public_id}`,
    })
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="talkcyber360-badge-${badge.public_id}.pdf"` })
    return res.send(pdf)
  } catch (error) {
    return next(error)
  }
})

router.get('/certificates/:publicId/download', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.publicId)) return res.status(404).json({ error: 'Certificate not found.' })
    const { data: certificate, error } = await req.supabase
      .from('course_certificates')
      .select('public_id, student_id, status, reviewed_at, profiles!course_certificates_student_id_fkey(username, full_name), courses(course_code, course_name)')
      .eq('public_id', req.params.publicId)
      .maybeSingle()
    if (error) return next(error)
    if (!certificate || certificate.status !== 'approved') return res.status(404).json({ error: 'Certificate is not available.' })
    if (certificate.student_id !== req.user.id && !['instructor_admin', 'instructor', 'admin'].includes(req.profile.role)) {
      return res.status(403).json({ error: 'Forbidden.' })
    }
    const pdf = await createCredentialPdf({
      kind: 'certificate',
      student: certificate.profiles,
      course: `${certificate.courses.course_code} · ${certificate.courses.course_name}`,
      publicId: certificate.public_id,
      issuedAt: certificate.reviewed_at,
      verificationUrl: `${academyOrigin()}/certificates/${certificate.public_id}`,
    })
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="talkcyber360-certificate-${certificate.public_id}.pdf"` })
    return res.send(pdf)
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

// Public stats for the landing page (no session required).
router.get('/stats', async (req, res, next) => {
  try {
    const [profiles, courses, badges] = await Promise.all([
      req.supabase.from('profiles').select('id, role'),
      req.supabase.from('courses').select('id, level'),
      req.supabase.from('module_badges').select('id'),
    ])
    const learners = (profiles.data || []).filter((p) => p.role === 'student').length
    const tracks = new Set((courses.data || []).map((c) => c.level).filter(Boolean)).size
    return res.json({
      learners,
      tracks,
      courses: (courses.data || []).length,
      badges: (badges.data || []).length,
    })
  } catch (error) {
    return next(error)
  }
})

// Public read-only course list for the landing page (no session required).
// Safe fields only: no instructor internals, no plan pricing (from config).
router.get('/courses', async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('courses')
      .select('id, course_code, course_name, description, level, estimated_hours, thumbnail_url')
      .order('course_name')
    if (error) return next(error)
    return res.json((data || []).map((c) => ({
      id: c.id,
      course_code: c.course_code,
      course_name: c.course_name,
      description: c.description || '',
      level: c.level || 'Beginner',
      estimated_hours: c.estimated_hours || 0,
      thumbnail_url: c.thumbnail_url || null,
    })))
  } catch (error) {
    return next(error)
  }
})

// GET /academy/profile/me — current student's own profile.
router.get('/profile/me', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('profiles')
      .select('id, email, full_name, username, student_reg_no, role, avatar_url, bio, created_at')
      .eq('id', req.user.id)
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Profile not found.' })
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

// PATCH /academy/profile/me — update the current student's own profile fields.
router.patch('/profile/me', requireAuth, async (req, res, next) => {
  try {
    const { full_name, username, bio, avatar_url } = req.body || {}
    const updates = {}
    if (typeof full_name === 'string') updates.full_name = full_name.trim() || null
    if (typeof username === 'string') updates.username = username.trim() || null
    if (typeof bio === 'string') updates.bio = bio.trim() || null
    if (typeof avatar_url === 'string') updates.avatar_url = avatar_url.trim() || null

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No updatable fields provided.' })
    }

    const { data, error } = await req.supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.user.id)
      .select('id, email, full_name, username, student_reg_no, role, avatar_url, bio, created_at')
      .single()
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})


// GET /academy/registrations — list registered students (staff only)
router.get('/registrations', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('registered_students')
      .select('*, courses(course_code, course_name), course_plans(duration_months, price_usd)')
      .order('created_at', { ascending: false })
    if (error) return next(error)
    return res.json(data || [])
  } catch (error) {
    return next(error)
  }
})

// POST /academy/registrations — add a single registered student (staff only)
router.post('/registrations', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { reg_no, full_name, email, course_id, plan_id, payment_status, payment_reference, amount_paid, currency } = req.body || {}
    if (!reg_no || !full_name || !course_id) {
      return res.status(400).json({ error: 'reg_no, full_name, and course_id are required.' })
    }
    const { data, error } = await req.supabase
      .from('registered_students')
      .insert({
        reg_no: reg_no.trim(),
        full_name: full_name.trim(),
        email: email ? email.trim() : null,
        course_id,
        plan_id: plan_id || null,
        payment_status: payment_status || 'pending',
        payment_reference: payment_reference || null,
        amount_paid: amount_paid || null,
        currency: currency || 'USD',
        registered_by: req.user.id,
      })
      .select()
      .single()
    if (error) {
      if (/duplicate key/i.test(error.message)) {
        return res.status(409).json({ error: 'This registration number already exists.' })
      }
      return next(error)
    }
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

// PATCH /academy/registrations/:id — update payment status, reference, etc. (staff only)
router.patch('/registrations/:id', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    const { payment_status, payment_reference, amount_paid, currency } = req.body || {}
    const updates = {}
    if (payment_status) updates.payment_status = payment_status
    if (payment_reference !== undefined) updates.payment_reference = payment_reference
    if (amount_paid !== undefined) updates.amount_paid = amount_paid
    if (currency) updates.currency = currency

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No updatable fields provided.' })
    }

    const { data, error } = await req.supabase
      .from('registered_students')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

// DELETE /academy/registrations/:id — revoke/delete (staff only)
router.delete('/registrations/:id', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    const { error } = await req.supabase
      .from('registered_students')
      .delete()
      .eq('id', id)
    if (error) return next(error)
    return res.json({ ok: true })
  } catch (error) {
    return next(error)
  }
})

export default router
