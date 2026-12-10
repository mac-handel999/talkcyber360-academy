import { Router } from 'express'
import { requireAuth, requireStaff } from '../middleware/auth.js'

const router = Router()
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// GET /assignments  (auth required; everyone can read)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('assignments')
      .select(`
        id,
        title,
        description,
        due_date,
        created_at,
        created_by,
        course_id,
        courses ( id, course_code, course_name ),
        profiles!assignments_created_by_fkey ( full_name )
      `)
      .order('created_at', { ascending: false })

    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    next(err)
  }
})

// POST /assignments  (staff only)
router.post('/', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { title, description, due_date, course_id } = req.body
    if (!title?.trim()) return res.status(400).json({ error: 'title is required' })
    if (title.trim().length > 200) return res.status(400).json({ error: 'title is too long' })
    if (description && typeof description !== 'string') return res.status(400).json({ error: 'description must be text' })
    if (due_date && (!DATE_PATTERN.test(due_date) || Number.isNaN(Date.parse(due_date)))) {
      return res.status(400).json({ error: 'due_date must use YYYY-MM-DD format' })
    }
    if (course_id !== undefined && course_id !== null && !UUID_PATTERN.test(course_id)) {
      return res.status(400).json({ error: 'A valid course_id is required' })
    }
    if (course_id) {
      const { data: course, error: courseError } = await req.supabase
        .from('courses')
        .select('id')
        .eq('id', course_id)
        .maybeSingle()
      if (courseError) return next(courseError)
      if (!course) return res.status(404).json({ error: 'Course not found' })
    }

    const { data, error } = await req.supabase
      .from('assignments')
      .insert({
        title: title.trim(),
        description: description?.trim() || null,
        due_date: due_date || null,
        course_id: course_id || null,
        created_by: req.user.id,
      })
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    next(err)
  }
})

router.put('/:id', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    const { title, description, due_date, course_id } = req.body || {}
    if (!UUID_PATTERN.test(id)) return res.status(400).json({ error: 'A valid assignment id is required' })
    if (title !== undefined && (!title?.trim() || title.trim().length > 200)) {
      return res.status(400).json({ error: 'A valid title is required' })
    }
    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({ error: 'description must be text' })
    }
    if (due_date !== undefined && due_date && (!DATE_PATTERN.test(due_date) || Number.isNaN(Date.parse(due_date)))) {
      return res.status(400).json({ error: 'due_date must use YYYY-MM-DD format' })
    }
    if (course_id !== undefined && course_id !== null && !UUID_PATTERN.test(course_id)) {
      return res.status(400).json({ error: 'A valid course_id is required' })
    }

    const updates = {}
    if (title !== undefined) updates.title = title.trim()
    if (description !== undefined) updates.description = description.trim() || null
    if (due_date !== undefined) updates.due_date = due_date || null
    if (course_id !== undefined) updates.course_id = course_id || null

    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No assignment fields provided' })

    const { data, error } = await req.supabase
      .from('assignments')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Assignment not found' })
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/:id', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    if (!UUID_PATTERN.test(id)) return res.status(400).json({ error: 'A valid assignment id is required' })

    const { error } = await req.supabase
      .from('assignments')
      .delete()
      .eq('id', id)
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

// GET /assignments/:id/submissions  (staff: all; student: own only)
router.get('/:id/submissions', requireAuth, async (req, res, next) => {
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
        student_id,
        profiles!submissions_student_id_fkey ( id, full_name, email )
      `)
      .eq('assignment_id', req.params.id)

    if (req.profile.role === 'student') {
      query = query.eq('student_id', req.user.id)
    }

    const { data, error } = await query
    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    next(err)
  }
})

export default router