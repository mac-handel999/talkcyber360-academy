import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'

const router = Router()
const MAX_FILE_SIZE = 10 * 1024 * 1024
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PDF_SIGNATURE = Buffer.from('%PDF-')
const MAX_FEEDBACK_LENGTH = 5000

const receivePdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 1, parts: 2 },
  fileFilter(req, file, callback) {
    const filename = file.originalname.replace(/\\/g, '/')
    if (
      file.mimetype !== 'application/pdf' ||
      path.extname(filename).toLowerCase() !== '.pdf'
    ) {
      const error = new Error('Only PDF files are allowed.')
      error.status = 400
      return callback(error)
    }
    callback(null, true)
  },
}).single('file')

function handlePdfUpload(req, res, next) {
  receivePdf(req, res, (error) => {
    if (!error) return next()
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'PDF files must be 10 MB or smaller.' })
    }
    return res.status(error.status || 400).json({ error: error.message || 'Invalid PDF upload.' })
  })
}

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

// POST /submissions (student only; receives and stores the PDF on the server)
router.post('/', requireAuth, requireRole('student'), handlePdfUpload, async (req, res, next) => {
  let uploadedPath

  try {
    const { assignment_id: assignmentId } = req.body
    const file = req.file

    if (!isUuid(assignmentId)) {
      return res.status(400).json({ error: 'A valid assignment_id is required.' })
    }
    if (!file || file.size === 0) {
      return res.status(400).json({ error: 'Choose a non-empty PDF file to submit.' })
    }
    if (!file.buffer.subarray(0, 1024).includes(PDF_SIGNATURE)) {
      return res.status(400).json({ error: 'The uploaded file does not appear to be a valid PDF.' })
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

    const filename = safeFilename(file.originalname)
    uploadedPath = `${req.user.id}/${assignmentId}/${Date.now()}-${randomUUID()}-${filename}`

    const { error: uploadError } = await req.supabase.storage
      .from('assignments')
      .upload(uploadedPath, file.buffer, {
        cacheControl: '3600',
        contentType: 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) {
        console.error('Failed to clean up a PDF after a storage upload error.')
      }
      return res.status(502).json({ error: 'Could not store the submitted PDF.' })
    }

    const { data, error: insertError } = await req.supabase
      .from('submissions')
      .insert({
        assignment_id: assignmentId,
        student_id: req.user.id,
        file_path: uploadedPath,
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      const cleanupError = await removeUploadedFile(req.supabase, uploadedPath)
      if (cleanupError) {
        console.error('Failed to clean up an unrecorded submission PDF.')
        return res.status(500).json({
          error: 'The submission could not be saved and its uploaded file could not be removed. Contact support.',
        })
      }

      if (insertError.code === '23505') {
        return res.status(409).json({ error: 'A submission already exists for this assignment.' })
      }
      return res.status(500).json({ error: 'Could not save the submission.' })
    }

    return res.status(201).json(data)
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
    return res.json(data)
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
