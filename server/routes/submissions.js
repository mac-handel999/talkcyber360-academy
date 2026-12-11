import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Router } from 'express'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { sendEmail } from '../lib/sendliberty.js'

const router = Router()
const MAX_FILE_SIZE = 10 * 1024 * 1024
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PDF_SIGNATURE = Buffer.from('%PDF-')
const MAX_FEEDBACK_LENGTH = 5000

function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

function safeFilename(originalName) {
  const basename = path.basename(originalName.replace(/\\/g, '/'))
  const normalized = basename
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)

  return normalized.endsWith('.pdf') ? normalized : `${normalized || 'submission'}.pdf`
}

async function removeUploadedFile(supabase, filePath) {
  try {
    const { error } = await supabase.storage.from('assignments').remove([filePath])
    return error
  } catch (error) {
    return error
  }
}

// GET /submissions (students see their own; staff see all)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    let query = req.supabase
      .from('submissions')
      .select(`
        id,
        file_path,
        status,
        grade,
        feedback,
        submitted_at,
        graded_at,
        assignment_id,
        student_id,
        graded_by,
        assignments!submissions_assignment_id_fkey ( id, title, description, due_date ),
        profiles!submissions_student_id_fkey ( id, full_name, email )
      `)
      .order('submitted_at', { ascending: false })

    if (req.profile.role === 'student') {
      query = query.eq('student_id', req.user.id)
    }

    const { data, error } = await query
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

// Create a short-lived direct-to-Supabase upload URL, avoiding Vercel's request-size cap.
router.post('/upload-url', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { assignment_id: assignmentId, filename } = req.body || {}
    if (!isUuid(assignmentId)) return res.status(400).json({ error: 'A valid assignment_id is required.' })
    if (typeof filename !== 'string' || path.extname(filename.replace(/\\/g, '/')).toLowerCase() !== '.pdf') {
      return res.status(400).json({ error: 'Only PDF files are allowed.' })
    }

    const { data: assignment, error: assignmentError } = await req.supabase
      .from('assignments')
      .select('id')
      .eq('id', assignmentId)
      .maybeSingle()

    if (assignmentError) return next(assignmentError)
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' })

    const { data: existingSubmission, error: existingError } = await req.supabase
      .from('submissions')
      .select('id')
      .eq('assignment_id', assignmentId)
      .eq('student_id', req.user.id)
      .maybeSingle()

    if (existingError) return next(existingError)
    if (existingSubmission) {
      return res.status(409).json({ error: 'A submission already exists for this assignment.' })
    }

    const filePath = `${req.user.id}/${assignmentId}/${Date.now()}-${randomUUID()}-${safeFilename(filename)}`
    const { data, error: uploadUrlError } = await req.supabase.storage
      .from('assignments')
      .createSignedUploadUrl(filePath, { upsert: false })
    if (uploadUrlError) return next(uploadUrlError)
    return res.status(201).json({ path: data.path, token: data.token })
  } catch (error) {
    return next(error)
  }
})

// Validate a direct upload and record its metadata after the storage transfer completes.
router.post('/confirm', requireAuth, requireRole('student'), async (req, res, next) => {
  let uploadedPath

  try {
    const { assignment_id: assignmentId, file_path: filePath } = req.body || {}
    if (!isUuid(assignmentId)) return res.status(400).json({ error: 'A valid assignment_id is required.' })
    if (typeof filePath !== 'string') return res.status(400).json({ error: 'A valid file_path is required.' })
    const [ownerId, pathAssignmentId, storedFilename] = filePath.split('/')
    if (
      ownerId !== req.user.id ||
      pathAssignmentId !== assignmentId ||
      !/^\d{13}-[0-9a-f-]{36}-[a-z0-9._-]{1,100}\.pdf$/i.test(storedFilename || '')
    ) {
      return res.status(400).json({ error: 'The uploaded file path is invalid.' })
    }
    uploadedPath = filePath

    const { data: assignment, error: assignmentError } = await req.supabase
      .from('assignments')
      .select('id, title, created_by')
      .eq('id', assignmentId)
      .maybeSingle()
    if (assignmentError) return next(assignmentError)
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' })

    const { data: existingSubmission, error: existingError } = await req.supabase
      .from('submissions')
      .select('id')
      .eq('assignment_id', assignmentId)
      .eq('student_id', req.user.id)
      .maybeSingle()
    if (existingError) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) console.error('Failed to clean up a PDF after a duplicate submission lookup error.')
      return next(existingError)
    }
    if (existingSubmission) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) console.error('Failed to clean up a duplicate submission PDF.')
      return res.status(409).json({ error: 'A submission already exists for this assignment.' })
    }

    const { data: pdf, error: downloadError } = await req.supabase.storage
      .from('assignments')
      .download(uploadedPath)
    if (downloadError || !pdf) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) console.error('Failed to clean up a PDF that could not be verified.')
      return res.status(400).json({ error: 'The uploaded PDF could not be verified.' })
    }
    if (pdf.size === 0 || pdf.size > MAX_FILE_SIZE) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) console.error('Failed to remove a PDF that exceeds the size limit.')
      return res.status(413).json({ error: 'PDF files must be between 1 byte and 10 MB.' })
    }
    const signature = Buffer.from(await pdf.slice(0, 1024).arrayBuffer())
    if (!signature.includes(PDF_SIGNATURE)) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) console.error('Failed to remove a PDF with an invalid file signature.')
      return res.status(400).json({ error: 'The uploaded file does not appear to be a valid PDF.' })
    }

    const { data, error: insertError } = await req.supabase
      .from('submissions')
      .insert({
        assignment_id: assignmentId,
        student_id: req.user.id,
        file_path: filePath,
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) {
        console.error('Failed to clean up an unrecorded submission PDF.')
        return res.status(500).json({ error: 'The submission could not be saved or its uploaded file removed. Contact support.' })
      }
      if (insertError.code === '23505') return res.status(409).json({ error: 'A submission already exists for this assignment.' })
      return next(insertError)
    }

    let notificationWarning
    if (assignment.created_by) {
      try {
        const { data: instructor, error: instructorError } = await req.supabase
          .from('profiles')
          .select('email, full_name')
          .eq('id', assignment.created_by)
          .maybeSingle()
        if (instructorError) throw instructorError
        if (instructor?.email) {
          const studentName = req.profile.full_name || req.profile.email
          const safeStudentName = escapeHtml(studentName)
          const safeAssignmentTitle = escapeHtml(assignment.title)
          await sendEmail({
            to: instructor.email,
            subject: `New assignment submission: ${assignment.title.replace(/[\r\n]/g, ' ')}`,
            html: `<p>Hello ${escapeHtml(instructor.full_name || 'Instructor')},</p><p>${safeStudentName} submitted <strong>${safeAssignmentTitle}</strong>.</p><p>Sign in to the academy portal to review the submission.</p>`,
            text: `${studentName} submitted "${assignment.title}". Sign in to the academy portal to review the submission.`,
          })
        }
      } catch (emailError) {
        console.error('Submission was saved but the instructor notification could not be sent.', { status: emailError.status })
        notificationWarning = 'Submission saved, but the instructor notification email could not be sent.'
      }
    }

    return res.status(201).json({ ...data, ...(notificationWarning ? { notification_warning: notificationWarning } : {}) })
  } catch (error) {
    if (uploadedPath) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) {
        console.error('Failed to clean up an unrecorded submission PDF.')
      }
    }
    return next(error)
  }
})

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

// POST /submissions/:id/grade (staff only)
router.post('/:id/grade', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    const { grade, feedback } = req.body || {}

    if (!isUuid(id)) return res.status(400).json({ error: 'A valid submission id is required.' })
    if (typeof grade !== 'number' || !Number.isFinite(grade) || grade < 0 || grade > 100) {
      return res.status(400).json({ error: 'grade must be a number between 0 and 100.' })
    }
    if (Math.round(grade * 100) !== grade * 100) {
      return res.status(400).json({ error: 'grade may have at most two decimal places.' })
    }
    if (feedback !== undefined && feedback !== null && typeof feedback !== 'string') {
      return res.status(400).json({ error: 'feedback must be text.' })
    }
    if (typeof feedback === 'string' && feedback.length > MAX_FEEDBACK_LENGTH) {
      return res.status(400).json({ error: `feedback must be ${MAX_FEEDBACK_LENGTH} characters or fewer.` })
    }

    const { data, error } = await req.supabase
      .from('submissions')
      .update({
        grade,
        feedback: feedback ?? null,
        status: 'graded',
        graded_by: req.user.id,
        graded_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .maybeSingle()

    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Submission not found.' })

    let notificationWarning
    try {
      const { data: student, error: studentError } = await req.supabase
        .from('profiles')
        .select('email, full_name')
        .eq('id', data.student_id)
        .maybeSingle()
      if (studentError) throw studentError
      const { data: assignment, error: assignmentError } = await req.supabase
        .from('assignments')
        .select('title')
        .eq('id', data.assignment_id)
        .maybeSingle()
      if (assignmentError) throw assignmentError
      if (student?.email && assignment) {
        const scoreText = `${grade}/100`
        const feedbackText = feedback ?? 'No written feedback was provided.'
        await sendEmail({
          to: student.email,
          subject: `Your assignment has been graded: ${assignment.title.replace(/[\r\n]/g, ' ')}`,
          html: `<p>Hello ${escapeHtml(student.full_name || 'student')},</p><p>Your submission for <strong>${escapeHtml(assignment.title)}</strong> has been graded.</p><p>Score: <strong>${scoreText}</strong></p><p>Feedback: ${escapeHtml(feedbackText)}</p><p>Sign in to your academy dashboard to review your grade.</p>`,
          text: `Hello ${student.full_name || 'student'}, your submission for "${assignment.title}" has been graded. Score: ${scoreText}. Feedback: ${feedbackText}. Sign in to your academy dashboard to review it.`,
        })
      }
    } catch (emailError) {
      console.error('Grade was saved but the student notification could not be sent.', { status: emailError.status })
      notificationWarning = 'Grade saved, but the student notification email could not be sent.'
    }

    return res.json({ ...data, ...(notificationWarning ? { notification_warning: notificationWarning } : {}) })
  } catch (error) {
    return next(error)
  }
})

// GET /submissions/:id/file-url (owner or staff; signed URL lasts five minutes)
router.get('/:id/file-url', requireAuth, async (req, res, next) => {
  try {
    if (!isUuid(req.params.id)) {
      return res.status(400).json({ error: 'A valid submission id is required.' })
    }

    const { data: submission, error: submissionError } = await req.supabase
      .from('submissions')
      .select('id, file_path, student_id')
      .eq('id', req.params.id)
      .maybeSingle()

    if (submissionError) return next(submissionError)
    if (!submission) return res.status(404).json({ error: 'Submission not found.' })

    const isOwner = submission.student_id === req.user.id
    const isStaff = ['instructor_admin', 'instructor', 'admin'].includes(req.profile.role)
    if (!isOwner && !isStaff) return res.status(403).json({ error: 'Forbidden.' })

    const { data, error: urlError } = await req.supabase.storage
      .from('assignments')
      .createSignedUrl(submission.file_path, 60 * 5)

    if (urlError || !data?.signedUrl) {
      return res.status(500).json({ error: 'Could not create a signed PDF URL.' })
    }

    return res.json({ url: data.signedUrl, expires_in: 300 })
  } catch (error) {
    return next(error)
  }
})

// GET /submissions/:id (students can read only their own submission)
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isUuid(req.params.id)) {
      return res.status(400).json({ error: 'A valid submission id is required.' })
    }

    const { data, error } = await req.supabase
      .from('submissions')
      .select(`
        id,
        file_path,
        status,
        grade,
        feedback,
        submitted_at,
        graded_at,
        assignment_id,
        student_id,
        graded_by,
        assignments ( id, title, description, due_date ),
        profiles!submissions_student_id_fkey ( id, full_name, email )
      `)
      .eq('id', req.params.id)
      .maybeSingle()

    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Submission not found.' })

    if (req.profile.role === 'student' && data.student_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden.' })
    }

    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

export default router
