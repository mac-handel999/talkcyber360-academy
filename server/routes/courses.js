import { Router } from 'express'
import { requireAuth, requireStaff } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('courses')
      .select('id, course_code, course_name, instructor_id, created_at')
      .order('course_name')
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.post('/', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const courseCode = req.body?.course_code?.trim()
    const courseName = req.body?.course_name?.trim()
    if (!courseCode || !courseName) {
      return res.status(400).json({ error: 'course_code and course_name are required.' })
    }
    if (courseCode.length > 40 || courseName.length > 200) {
      return res.status(400).json({ error: 'Course code or name is too long.' })
    }

    const { data, error } = await req.supabase
      .from('courses')
      .insert({
        course_code: courseCode,
        course_name: courseName,
        instructor_id: req.user.id,
      })
      .select()
      .single()
    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'A course with this code already exists.' })
      return next(error)
    }
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

export default router
