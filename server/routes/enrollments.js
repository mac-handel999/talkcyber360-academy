import { Router } from 'express'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import {
  validatePlan,
  isFreeCourse,
  getCoursePlans,
  PAYMENT_INSTRUCTIONS,
} from '../config/pricing.js'

const router = Router()
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /enrollments/plan?course_id=<uuid>
// Returns the pricing config for a course so the client can render plan options.
// The server is the authority; the client never sends a price to be trusted.
router.get('/plan', requireAuth, async (req, res, next) => {
  try {
    const { course_id: courseId } = req.query
    if (!courseId || !UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }

    const { data: course, error: courseError } = await req.supabase
      .from('courses')
      .select('id, course_code')
      .eq('id', courseId)
      .maybeSingle()
    if (courseError) return next(courseError)
    if (!course) return res.status(404).json({ error: 'Course not found.' })

    if (isFreeCourse(course.course_code)) {
      return res.json({
        course_id: course.id,
        course_code: course.course_code,
        free: true,
        plans: [],
        payment_instructions: null,
      })
    }

    const plans = getCoursePlans(course.course_code).map((plan) => ({
      months: plan.months,
      price: plan.price,
      includesExam: plan.includesExam || null,
    }))

    return res.json({
      course_id: course.id,
      course_code: course.course_code,
      free: false,
      plans,
      payment_instructions: PAYMENT_INSTRUCTIONS,
    })
  } catch (error) {
    return next(error)
  }
})

// GET /enrollments/access?course_id=<uuid>
// Returns whether the current student can access the course content.
// Free courses are open to any signed-in student. Paid courses require an
// active, non-expired enrollment.
router.get('/access', requireAuth, async (req, res, next) => {
  try {
    const { course_id: courseId } = req.query
    if (!courseId || !UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }

    const { data: course, error: courseError } = await req.supabase
      .from('courses')
      .select('id, course_code')
      .eq('id', courseId)
      .maybeSingle()
    if (courseError) return next(courseError)
    if (!course) return res.status(404).json({ error: 'Course not found.' })

    if (isFreeCourse(course.course_code)) {
      return res.json({
        course_id: course.id,
        course_code: course.course_code,
        free: true,
        canAccess: true,
        enrollment: null,
      })
    }

    const now = new Date().toISOString()
    const { data: enrollment, error } = await req.supabase
      .from('enrollments')
      .select('id, status, starts_at, expires_at, price_paid_usd, duration_months')
      .eq('student_id', req.user.id)
      .eq('course_id', courseId)
      .maybeSingle()
    if (error) return next(error)

    let canAccess = false
    let enrollmentStatus = enrollment ? enrollment.status : 'none'

    if (enrollment && enrollment.status === 'active' && enrollment.expires_at && enrollment.expires_at > now) {
      canAccess = true
    }

    return res.json({
      course_id: course.id,
      course_code: course.course_code,
      free: false,
      canAccess,
      enrollment: enrollment || null,
      enrollmentStatus,
    })
  } catch (error) {
    return next(error)
  }
})

// GET /enrollments/mine
// Student's own enrollments with plan and course details.
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('enrollments')
      .select(`
        id, course_id, plan_id, duration_months, price_paid_usd, status,
        starts_at, expires_at, created_at, updated_at,
        course_plans (duration_months, price_usd, includes_exam, exam_label, is_active),
        courses (id, course_code, course_name, level, estimated_hours, thumbnail_url)
      `)
      .eq('student_id', req.user.id)
      .order('created_at', { ascending: false })
    if (error) return next(error)
    return res.json(data || [])
  } catch (error) {
    return next(error)
  }
})

// GET /enrollments
// Instructor admin queue of all enrollments.
router.get('/', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('enrollments')
      .select(`
        id, student_id, course_id, plan_id, duration_months, price_paid_usd, status,
        starts_at, expires_at, created_at, updated_at,
        profiles (id, username, full_name, email),
        courses (id, course_code, course_name),
        course_plans (duration_months, price_usd, includes_exam, exam_label)
      `)
      .order('created_at', { ascending: false })
    if (error) return next(error)
    return res.json(data || [])
  } catch (error) {
    return next(error)
  }
})

// POST /enrollments
// Create a pending_payment enrollment for a paid course. Free courses enroll
// instantly (no enrollment row; access is open to any signed-in student).
router.post('/', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { course_id: courseId, months, price } = req.body || {}
    if (!courseId || !UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }

    const { data: course, error: courseError } = await req.supabase
      .from('courses')
      .select('id, course_code')
      .eq('id', courseId)
      .maybeSingle()
    if (courseError) return next(courseError)
    if (!course) return res.status(404).json({ error: 'Course not found.' })

    // Free courses: instant enrollment, no plan row.
    if (isFreeCourse(course.course_code)) {
      return res.json({
        course_id: course.id,
        course_code: course.course_code,
        free: true,
        status: 'active',
        message: 'Enrolled. Start learning.',
      })
    }

    // Validate the plan against the server config (never trust client price).
    const validation = validatePlan(course.course_code, months, price)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const plan = validation.plan

    // Look up (or create) the course_plans row for this course + duration.
    const { data: planRow, error: planError } = await req.supabase
      .from('course_plans')
      .select('id')
      .eq('course_id', courseId)
      .eq('duration_months', plan.months)
      .maybeSingle()
    if (planError) return next(planError)

    let planId = planRow ? planRow.id : null
    if (!planId) {
      const { data: inserted, error: insertError } = await req.supabase
        .from('course_plans')
        .insert({
          course_id: courseId,
          duration_months: plan.months,
          price_usd: plan.price,
          includes_exam: Boolean(plan.includesExam),
          exam_label: plan.includesExam || null,
          is_active: true,
        })
        .select('id')
        .single()
      if (insertError) return next(insertError)
      planId = inserted.id
    }

    const startsAt = new Date().toISOString()
    const expiryDate = new Date(startsAt)
    expiryDate.setMonth(expiryDate.getMonth() + plan.months)

    // Prevent duplicate enrollments for the same student + course.
    const { data: existing, error: existingError } = await req.supabase
      .from('enrollments')
      .select('id, status')
      .eq('student_id', req.user.id)
      .eq('course_id', courseId)
      .maybeSingle()
    if (existingError) return next(existingError)
    if (existing) {
      return res.status(409).json({
        error: 'You already have an enrollment for this course.',
        enrollment: { id: existing.id, status: existing.status },
      })
    }

    const { data, error } = await req.supabase
      .from('enrollments')
      .insert({
        student_id: req.user.id,
        course_id: courseId,
        plan_id: planId,
        duration_months: plan.months,
        price_paid_usd: plan.price,
        status: 'pending_payment',
        starts_at: startsAt,
        expires_at: expiryDate.toISOString(),
      })
      .select()
      .single()
    if (error) return next(error)

    return res.status(201).json({
      ...data,
      free: false,
      payment_instructions: PAYMENT_INSTRUCTIONS,
    })
  } catch (error) {
    return next(error)
  }
})

// POST /enrollments/:id/activate
// Instructor admin marks a pending_payment enrollment as active and computes
// starts_at / expires_at. This is the manual "Mark as paid / Activate" action.
router.post('/:id/activate', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { id } = req.params
    if (!UUID_PATTERN.test(id)) {
      return res.status(400).json({ error: 'A valid enrollment id is required.' })
    }

    const { data: enrollment, error: fetchError } = await req.supabase
      .from('enrollments')
      .select('*, course_plans(duration_months)')
      .eq('id', id)
      .maybeSingle()
    if (fetchError) return next(fetchError)
    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' })
    if (enrollment.status !== 'pending_payment') {
      return res.status(400).json({ error: 'Only pending_payment enrollments can be activated.' })
    }

    const startsAt = new Date().toISOString()
    const expiryDate = new Date(startsAt)
    expiryDate.setMonth(expiryDate.getMonth() + enrollment.course_plans.duration_months)

    const { data, error } = await req.supabase
      .from('enrollments')
      .update({
        status: 'active',
        starts_at: startsAt,
        expires_at: expiryDate.toISOString(),
      })
      .eq('id', id)
      .select()
      .single()
    if (error) return next(error)

    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

// POST /enrollments/:id/cancel
// Instructor admin or the student cancels an enrollment.
router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params
    if (!UUID_PATTERN.test(id)) {
      return res.status(400).json({ error: 'A valid enrollment id is required.' })
    }

    const { data: enrollment, error: fetchError } = await req.supabase
      .from('enrollments')
      .select('id, student_id, status')
      .eq('id', id)
      .maybeSingle()
    if (fetchError) return next(fetchError)
    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' })

    const isOwner = enrollment.student_id === req.user.id
    const isStaff = req.profile && (req.profile.role === 'instructor_admin')
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' })
    }

    const { data, error } = await req.supabase
      .from('enrollments')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .select()
      .single()
    if (error) return next(error)

    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

export default router
