import { Router } from 'express'
import { requireAuth, requireStaff } from '../middleware/auth.js'

const router = Router()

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
    const { title, description, due_date } = req.body
    if (!title) return res.status(400).json({ error: 'title is required' })

    const { data, error } = await req.supabase
      .from('assignments')
      .insert({ title, description, due_date: due_date || null, created_by: req.user.id })
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    next(err)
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