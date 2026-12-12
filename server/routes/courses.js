import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { sanitizeQuestions } from '../lib/quiz.js'

const router = Router()
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_LESSON_CONTENT_LENGTH = 50000
const MAX_QUIZ_QUESTIONS = 20
const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const IMAGE_SIGNATURES = {
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
}

// Course-pack columns (see supabase/migrations/001_course_pack_columns.sql).
// If a database has not applied that migration yet, reads retry with the
// pre-pack select list and rows are backfilled with safe defaults, so the
// dashboard keeps working instead of failing on a missing column.
function isMissingColumnError(error) {
  if (!error) return false
  const message = `${error.code || ''} ${error.message || ''}`
  return /42703|column .* does not exist|Could not find the .* column/i.test(message)
}

async function withColumnFallback(queryFactory) {
  const first = await queryFactory(false)
  if (!first.error || !isMissingColumnError(first.error)) return first
  return queryFactory(true)
}

const COURSE_SELECT_FULL = 'id, course_code, course_name, description, level, estimated_hours, thumbnail_url, instructor_id, certificate_title, reference_links, created_at'
const COURSE_SELECT_BASE = 'id, course_code, course_name, description, level, estimated_hours, thumbnail_url, instructor_id, created_at'
const withCourseDefaults = (row) => (row ? { certificate_title: null, reference_links: [], ...row } : row)

const MODULE_SELECT_FULL = 'id, course_id, title, description, sort_order, badge_name, badge_description, badge_points, created_at'
const MODULE_SELECT_BASE = 'id, course_id, title, description, sort_order, created_at'
const withModuleDefaults = (row) => ({ badge_name: null, badge_description: null, badge_points: 100, ...row })

const QUIZ_SELECT_FULL = 'id, module_id, title, description, is_pop_quiz, max_attempts, pass_percent, created_at'
const QUIZ_SELECT_BASE = 'id, module_id, title, description, is_pop_quiz, max_attempts, created_at'
const withQuizDefaults = (row) => ({ pass_percent: 70, ...row })

const LESSON_SELECT_FULL = 'id, course_id, module_id, title, content, resource_url, image_path, image_alt, objectives, key_terms, illustration_svg, estimated_minutes, sort_order, created_at'
const LESSON_SELECT_BASE = 'id, course_id, module_id, title, content, resource_url, image_path, image_alt, sort_order, created_at'
const withLessonDefaults = (row) => ({ objectives: [], key_terms: [], illustration_svg: null, estimated_minutes: null, ...row })

function isValidResourceUrl(value) {
  if (value === null || value === '') return true
  if (typeof value !== 'string' || value.length > 2048) return false

  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

function validateLessonFields(body, { partial = false } = {}) {
  const fields = {}

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
      return { error: 'Lesson title is required and must be 200 characters or fewer.' }
    }
    fields.title = body.title.trim()
  }

  if (!partial || body.content !== undefined) {
    const content = body.content ?? ''
    if (typeof content !== 'string' || content.length > MAX_LESSON_CONTENT_LENGTH) {
      return { error: `Lesson content must be ${MAX_LESSON_CONTENT_LENGTH} characters or fewer.` }
    }
    fields.content = content.trim()
  }

  if (!partial || body.resource_url !== undefined) {
    if (body.resource_url !== undefined && body.resource_url !== null && typeof body.resource_url !== 'string') {
      return { error: 'Resource link must be a valid HTTP or HTTPS URL.' }
    }
    const resourceUrl = typeof body.resource_url === 'string' ? body.resource_url.trim() || null : null
    if (!isValidResourceUrl(resourceUrl)) {
      return { error: 'Resource link must be a valid HTTP or HTTPS URL.' }
    }
    fields.resource_url = resourceUrl
  }

  if (!partial || body.sort_order !== undefined) {
    const sortOrder = body.sort_order ?? 0
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
      return { error: 'Lesson order must be a whole number between 0 and 10000.' }
    }
    fields.sort_order = sortOrder
  }

  if (body.module_id !== undefined) {
    if (body.module_id !== null && !UUID_PATTERN.test(body.module_id)) {
      return { error: 'A valid module id is required.' }
    }
    fields.module_id = body.module_id || null
  }
  if (body.image_path !== undefined) {
    if (body.image_path !== null && (
      typeof body.image_path !== 'string' ||
      !/^course-media\/modules\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:png|jpe?g|webp)$/i.test(body.image_path)
    )) {
      return { error: 'Lesson image path is invalid.' }
    }
    fields.image_path = body.image_path || null
  }
  if (body.image_alt !== undefined) {
    if (body.image_alt !== null && (typeof body.image_alt !== 'string' || body.image_alt.length > 200)) {
      return { error: 'Lesson image description must be 200 characters or fewer.' }
    }
    fields.image_alt = body.image_alt?.trim() || null
  }
  for (const key of ['objectives', 'key_terms']) {
    if (body[key] !== undefined) {
      const values = body[key]
      if (values !== null && (!Array.isArray(values) || values.length > 20 ||
        values.some((value) => typeof value !== 'string' || !value.trim() || value.trim().length > 200))) {
        return { error: `${key === 'objectives' ? 'Learning objectives' : 'Key terms'} must be up to 20 short text entries.` }
      }
      fields[key] = values === null ? [] : values.map((value) => value.trim())
    }
  }
  if (body.estimated_minutes !== undefined) {
    if (body.estimated_minutes !== null &&
      (!Number.isInteger(body.estimated_minutes) || body.estimated_minutes < 1 || body.estimated_minutes > 600)) {
      return { error: 'Lesson duration must be a whole number between 1 and 600 minutes.' }
    }
    fields.estimated_minutes = body.estimated_minutes
  }
  if (body.illustration_svg !== undefined) {
    const svg = body.illustration_svg
    if (svg !== null && (typeof svg !== 'string' || svg.length > 30000 || !svg.trim().startsWith('<svg') ||
      /<script|<iframe|<video|<image|javascript:|\son\w+\s*=/i.test(svg))) {
      return { error: 'Lesson illustration must be a single safe inline SVG.' }
    }
    fields.illustration_svg = svg?.trim() || null
  }

  return { fields }
}

function validateModuleFields(body, { partial = false } = {}) {
  const fields = {}
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
      return { error: 'Module title is required and must be 200 characters or fewer.' }
    }
    fields.title = body.title.trim()
  }
  if (!partial || body.description !== undefined) {
    const description = body.description ?? ''
    if (typeof description !== 'string' || description.length > 2000) {
      return { error: 'Module description must be 2000 characters or fewer.' }
    }
    fields.description = description.trim() || null
  }
  if (!partial || body.sort_order !== undefined) {
    const sortOrder = body.sort_order ?? 0
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
      return { error: 'Module order must be a whole number between 0 and 10000.' }
    }
    fields.sort_order = sortOrder
  }
  if (body.badge_name !== undefined) {
    if (body.badge_name !== null && (typeof body.badge_name !== 'string' || body.badge_name.trim().length > 200)) {
      return { error: 'Badge name must be 200 characters or fewer.' }
    }
    fields.badge_name = typeof body.badge_name === 'string' ? body.badge_name.trim() || null : null
  }
  if (body.badge_description !== undefined) {
    if (body.badge_description !== null && (typeof body.badge_description !== 'string' || body.badge_description.length > 2000)) {
      return { error: 'Badge description must be 2000 characters or fewer.' }
    }
    fields.badge_description = typeof body.badge_description === 'string' ? body.badge_description.trim() || null : null
  }
  if (body.badge_points !== undefined) {
    if (!Number.isInteger(body.badge_points) || body.badge_points < 0 || body.badge_points > 10000) {
      return { error: 'Badge points must be a whole number between 0 and 10000.' }
    }
    fields.badge_points = body.badge_points
  }
  return { fields }
}

function validateQuiz(body) {
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
    return { error: 'Quiz title is required and must be 200 characters or fewer.' }
  }
  if (body.description !== undefined && body.description !== null &&
    (typeof body.description !== 'string' || body.description.length > 2000)) {
    return { error: 'Quiz description must be 2000 characters or fewer.' }
  }
  const maxAttempts = body.max_attempts ?? 3
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    return { error: 'Quiz attempts must be a whole number between 1 and 10.' }
  }
  const passPercent = body.pass_percent ?? 70
  if (!Number.isInteger(passPercent) || passPercent < 1 || passPercent > 100) {
    return { error: 'Quiz pass mark must be a whole number between 1 and 100.' }
  }
  if (body.is_pop_quiz !== undefined && typeof body.is_pop_quiz !== 'boolean') {
    return { error: 'is_pop_quiz must be a boolean.' }
  }
  if (!Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > MAX_QUIZ_QUESTIONS) {
    return { error: `Provide between 1 and ${MAX_QUIZ_QUESTIONS} quiz questions.` }
  }
  for (const [index, question] of body.questions.entries()) {
    if (typeof question?.prompt !== 'string' || !question.prompt.trim() || question.prompt.trim().length > 1000) {
      return { error: `Question ${index + 1} needs a prompt of 1000 characters or fewer.` }
    }
    if (!Array.isArray(question.choices) || question.choices.length < 2 || question.choices.length > 6 ||
      question.choices.some((choice) => typeof choice !== 'string' || !choice.trim() || choice.length > 250)) {
      return { error: `Question ${index + 1} must have 2–6 non-empty choices of 250 characters or fewer.` }
    }
    if (!Number.isInteger(question.correct_index) ||
      question.correct_index < 0 || question.correct_index >= question.choices.length) {
      return { error: `Question ${index + 1} has an invalid correct answer.` }
    }
    if (question.explanation !== undefined && question.explanation !== null &&
      (typeof question.explanation !== 'string' || question.explanation.length > 1000)) {
      return { error: `Question ${index + 1} explanation must be 1000 characters or fewer.` }
    }
  }
  return {
    fields: {
      title: body.title.trim(),
      description: typeof body.description === 'string' ? body.description.trim() || null : null,
      is_pop_quiz: body.is_pop_quiz ?? false,
      max_attempts: maxAttempts,
      pass_percent: passPercent,
      questions: body.questions.map((question, sort_order) => ({
        prompt: question.prompt.trim(),
        choices: question.choices.map((choice) => choice.trim()),
        correct_index: question.correct_index,
        explanation: typeof question.explanation === 'string' ? question.explanation.trim() || null : null,
        sort_order,
      })),
    },
  }
}

function validImagePath(value, moduleId) {
  if (typeof value !== 'string') return false
  const match = value.match(/^course-media\/modules\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/i)
  return Boolean(match && match[1].toLowerCase() === moduleId?.toLowerCase())
}

async function verifyModuleImage(supabase, moduleId, imagePath) {
  if (!imagePath) return null
  if (!validImagePath(imagePath, moduleId)) {
    const error = new Error('Lesson image does not belong to the selected module.')
    error.status = 400
    throw error
  }
  const { data: image, error: downloadError } = await supabase.storage
    .from('course-media')
    .download(imagePath.slice('course-media/'.length))
  if (downloadError || !image || image.size > MAX_IMAGE_SIZE) {
    const error = new Error('Lesson image could not be verified or exceeds 5 MB.')
    error.status = 400
    throw error
  }
  const bytes = Buffer.from(await image.slice(0, 12).arrayBuffer())
  const isPng = bytes.subarray(0, 8).equals(IMAGE_SIGNATURES['image/png'])
  const isJpeg = bytes.subarray(0, 3).equals(IMAGE_SIGNATURES['image/jpeg'])
  const isWebp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!isPng && !isJpeg && !isWebp) {
    const error = new Error('Lesson image must be a valid PNG, JPEG, or WebP image.')
    error.status = 400
    throw error
  }
  return imagePath
}

async function removeModuleImage(supabase, imagePath) {
  if (!imagePath) return null
  const { error } = await supabase.storage
    .from('course-media')
    .remove([imagePath.slice('course-media/'.length)])
  return error
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await withColumnFallback((fallback) => req.supabase
      .from('courses')
      .select(fallback ? COURSE_SELECT_BASE : COURSE_SELECT_FULL)
      .order('course_name'))
    if (error) return next(error)
    return res.json((data || []).map(withCourseDefaults))
  } catch (error) {
    return next(error)
  }
})

router.get('/plans', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('course_plans')
      .select('id, course_id, duration_months, price_usd, includes_exam, exam_label, is_active, created_at, courses(course_code, course_name)')
      .order('created_at', { ascending: false })
    if (error) return next(error)
    return res.json(data || [])
  } catch (error) {
    return next(error)
  }
})

router.get('/:courseId/plans', requireAuth, async (req, res, next) => {
  try {
    const { courseId } = req.params
    if (!UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }
    const { data, error } = await req.supabase
      .from('course_plans')
      .select('id, duration_months, price_usd, includes_exam, exam_label, is_active, created_at')
      .eq('course_id', courseId)
      .order('duration_months')
    if (error) return next(error)
    return res.json(data || [])
  } catch (error) {
    return next(error)
  }
})

router.post('/:courseId/plans', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { courseId } = req.params
    if (!UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }
    const { duration_months, price_usd, includes_exam, exam_label } = req.body || {}
    if (!Number.isInteger(duration_months) || duration_months < 1) {
      return res.status(400).json({ error: 'duration_months must be a positive integer.' })
    }
    if (typeof price_usd !== 'number' || price_usd < 0) {
      return res.status(400).json({ error: 'price_usd must be a non-negative number.' })
    }
    const { data, error } = await req.supabase
      .from('course_plans')
      .insert({
        course_id: courseId,
        duration_months,
        price_usd,
        includes_exam: Boolean(includes_exam),
        exam_label: exam_label || null,
        is_active: true,
      })
      .select()
      .single()
    if (error) return next(error)
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

router.put('/plans/:planId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { planId } = req.params
    if (!UUID_PATTERN.test(planId)) {
      return res.status(400).json({ error: 'A valid plan id is required.' })
    }
    const { duration_months, price_usd, includes_exam, exam_label, is_active } = req.body || {}
    const fields = {}
    if (duration_months !== undefined) {
      if (!Number.isInteger(duration_months) || duration_months < 1) {
        return res.status(400).json({ error: 'duration_months must be a positive integer.' })
      }
      fields.duration_months = duration_months
    }
    if (price_usd !== undefined) {
      if (typeof price_usd !== 'number' || price_usd < 0) {
        return res.status(400).json({ error: 'price_usd must be a non-negative number.' })
      }
      fields.price_usd = price_usd
    }
    if (includes_exam !== undefined) fields.includes_exam = Boolean(includes_exam)
    if (exam_label !== undefined) fields.exam_label = exam_label || null
    if (is_active !== undefined) fields.is_active = Boolean(is_active)
    if (!Object.keys(fields).length) {
      return res.status(400).json({ error: 'Provide at least one field to update.' })
    }
    const { data, error } = await req.supabase
      .from('course_plans')
      .update(fields)
      .eq('id', planId)
      .select()
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Plan not found.' })
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/plans/:planId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { planId } = req.params
    if (!UUID_PATTERN.test(planId)) {
      return res.status(400).json({ error: 'A valid plan id is required.' })
    }
    const { error } = await req.supabase.from('course_plans').delete().eq('id', planId)
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.get('/modules', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await withColumnFallback((fallback) => req.supabase
      .from('course_modules')
      .select(fallback ? MODULE_SELECT_BASE : MODULE_SELECT_FULL)
      .order('sort_order')
      .order('created_at'))
    if (error) return next(error)
    return res.json((data || []).map(withModuleDefaults))
  } catch (error) {
    return next(error)
  }
})

router.get('/quizzes', requireAuth, async (req, res, next) => {
  try {
    const { data: rawQuizzes, error } = await withColumnFallback((fallback) => req.supabase
      .from('course_quizzes')
      .select(fallback ? QUIZ_SELECT_BASE : QUIZ_SELECT_FULL)
      .order('created_at'))
    if (error) return next(error)
    const quizzes = (rawQuizzes || []).map(withQuizDefaults)

    const quizIds = quizzes.map((quiz) => quiz.id)
    if (!quizIds.length) return res.json([])

    const { data: questions, error: questionsError } = await req.supabase
      .from('course_quiz_questions')
      .select('id, quiz_id, prompt, choices, explanation, sort_order, correct_index')
      .in('quiz_id', quizIds)
      .order('sort_order')
    if (questionsError) return next(questionsError)

    let attempts = []
    if (req.profile.role === 'student') {
      const { data, error: attemptsError } = await req.supabase
        .from('course_quiz_attempts')
        .select('quiz_id, score, total_questions, submitted_at')
        .eq('student_id', req.user.id)
      if (attemptsError) return next(attemptsError)
      attempts = data
    }

    return res.json(quizzes.map((quiz) => ({
      ...quiz,
      questions: sanitizeQuestions(questions.filter((question) => question.quiz_id === quiz.id)),
      attempts: attempts.filter((attempt) => attempt.quiz_id === quiz.id),
    })))
  } catch (error) {
    return next(error)
  }
})

router.post('/media-upload-url', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { module_id: moduleId, content_type: contentType } = req.body || {}
    if (!UUID_PATTERN.test(moduleId || '')) return res.status(400).json({ error: 'A valid module id is required.' })
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(contentType)) {
      return res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are allowed.' })
    }

    const { data: module, error: moduleError } = await req.supabase
      .from('course_modules')
      .select('id')
      .eq('id', moduleId)
      .maybeSingle()
    if (moduleError) return next(moduleError)
    if (!module) return res.status(404).json({ error: 'Module not found.' })

    const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[contentType]
    const filePath = `modules/${moduleId}/${randomUUID()}.${extension}`
    const { data, error } = await req.supabase.storage
      .from('course-media')
      .createSignedUploadUrl(filePath, { upsert: false })
    if (error) return next(error)
    return res.status(201).json({ path: `course-media/${data.path}`, token: data.token })
  } catch (error) {
    return next(error)
  }
})

router.get('/media-url', requireAuth, async (req, res, next) => {
  try {
    const imagePath = req.query.path
    if (typeof imagePath !== 'string' ||
      !/^course-media\/modules\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:png|jpe?g|webp)$/i.test(imagePath)) {
      return res.status(400).json({ error: 'A valid course image path is required.' })
    }
    const { data, error } = await req.supabase.storage
      .from('course-media')
      .createSignedUrl(imagePath.slice('course-media/'.length), 60 * 15)
    if (error) return next(error)
    return res.json({ url: data.signedUrl, expires_in: 900 })
  } catch (error) {
    return next(error)
  }
})

router.post('/:courseId/modules', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { courseId } = req.params
    if (!UUID_PATTERN.test(courseId)) return res.status(400).json({ error: 'A valid course id is required.' })
    const { fields, error: validationError } = validateModuleFields(req.body || {})
    if (validationError) return res.status(400).json({ error: validationError })

    const { data: course, error: courseError } = await req.supabase
      .from('courses')
      .select('id')
      .eq('id', courseId)
      .maybeSingle()
    if (courseError) return next(courseError)
    if (!course) return res.status(404).json({ error: 'Course not found.' })

    const { data, error } = await req.supabase
      .from('course_modules')
      .insert({ ...fields, course_id: courseId })
      .select()
      .single()
    if (error) return next(error)
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

router.put('/modules/:moduleId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { moduleId } = req.params
    if (!UUID_PATTERN.test(moduleId)) return res.status(400).json({ error: 'A valid module id is required.' })
    const { fields, error: validationError } = validateModuleFields(req.body || {}, { partial: true })
    if (validationError) return res.status(400).json({ error: validationError })
    if (!Object.keys(fields).length) return res.status(400).json({ error: 'Provide module fields to update.' })

    const { data, error } = await req.supabase
      .from('course_modules')
      .update(fields)
      .eq('id', moduleId)
      .select()
      .maybeSingle()
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Module not found.' })
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/modules/:moduleId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { moduleId } = req.params
    if (!UUID_PATTERN.test(moduleId)) return res.status(400).json({ error: 'A valid module id is required.' })
    const { error } = await req.supabase.from('course_modules').delete().eq('id', moduleId)
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.post('/modules/:moduleId/quizzes', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { moduleId } = req.params
    if (!UUID_PATTERN.test(moduleId)) return res.status(400).json({ error: 'A valid module id is required.' })
    const { fields, error: validationError } = validateQuiz(req.body || {})
    if (validationError) return res.status(400).json({ error: validationError })

    const { data: module, error: moduleError } = await req.supabase
      .from('course_modules')
      .select('id')
      .eq('id', moduleId)
      .maybeSingle()
    if (moduleError) return next(moduleError)
    if (!module) return res.status(404).json({ error: 'Module not found.' })

    const baseQuizFields = {
      module_id: moduleId,
      title: fields.title,
      description: fields.description,
      is_pop_quiz: fields.is_pop_quiz,
      max_attempts: fields.max_attempts,
    }
    let { data: quiz, error: quizError } = await req.supabase
      .from('course_quizzes')
      .insert({ ...baseQuizFields, pass_percent: fields.pass_percent })
      .select('id, module_id, title, description, is_pop_quiz, max_attempts, pass_percent')
      .single()
    if (quizError && isMissingColumnError(quizError)) {
      ;({ data: quiz, error: quizError } = await req.supabase
        .from('course_quizzes')
        .insert(baseQuizFields)
        .select('id, module_id, title, description, is_pop_quiz, max_attempts')
        .single())
      if (!quizError && quiz) quiz = withQuizDefaults(quiz)
    }
    if (quizError) return next(quizError)

    const questions = fields.questions.map((question) => ({ ...question, quiz_id: quiz.id }))
    const { error: insertError } = await req.supabase.from('course_quiz_questions').insert(questions)
    if (insertError) {
      const { error: cleanupError } = await req.supabase.from('course_quizzes').delete().eq('id', quiz.id)
      if (cleanupError) {
        console.error('Quiz setup failed and incomplete quiz cleanup also failed.', { quizId: quiz.id })
        return res.status(500).json({ error: 'Quiz could not be saved or safely removed. Contact support.' })
      }
      return next(insertError)
    }
    return res.status(201).json(quiz)
  } catch (error) {
    return next(error)
  }
})

router.post('/quizzes/:quizId/attempts', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { quizId } = req.params
    if (!UUID_PATTERN.test(quizId)) return res.status(400).json({ error: 'A valid quiz id is required.' })
    if (!Array.isArray(req.body?.answers) || req.body.answers.length < 1 ||
      req.body.answers.length > MAX_QUIZ_QUESTIONS) {
      return res.status(400).json({ error: 'Submit a valid set of quiz answers.' })
    }
    if (req.body.answers.some((answer) =>
      !UUID_PATTERN.test(answer?.question_id || '') ||
      !Number.isInteger(answer?.choice_index) ||
      answer.choice_index < 0 ||
      answer.choice_index > 5
    ) || new Set(req.body.answers.map((answer) => answer?.question_id)).size !== req.body.answers.length) {
      return res.status(400).json({ error: 'Quiz answers are invalid.' })
    }
    const { data, error } = await req.supabase.rpc('submit_course_quiz_attempt', {
      p_quiz_id: quizId,
      p_student_id: req.user.id,
      p_answers: req.body.answers,
    })
    if (error?.message?.includes('QUIZ_ATTEMPTS_EXHAUSTED')) {
      return res.status(409).json({ error: 'You have used all attempts for this quiz.' })
    }
    if (error?.message?.includes('QUIZ_NOT_FOUND')) return res.status(404).json({ error: 'Quiz not found.' })
    if (error?.message?.includes('INVALID_QUIZ_ANSWERS')) return res.status(400).json({ error: 'Quiz answers are invalid.' })
    if (error) return next(error)
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/quizzes/:quizId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { quizId } = req.params
    if (!UUID_PATTERN.test(quizId)) return res.status(400).json({ error: 'A valid quiz id is required.' })
    const { error } = await req.supabase.from('course_quizzes').delete().eq('id', quizId)
    if (error) return next(error)
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.get('/lessons', requireAuth, async (req, res, next) => {
  try {
    const { data: rawLessons, error } = await withColumnFallback((fallback) => req.supabase
      .from('course_lessons')
      .select(fallback ? LESSON_SELECT_BASE : LESSON_SELECT_FULL)
      .order('sort_order')
      .order('created_at'))
    if (error) return next(error)
    const lessons = (rawLessons || []).map(withLessonDefaults)

    let completedAtByLesson = new Map()
    if (req.profile.role === 'student') {
      const { data: progress, error: progressError } = await req.supabase
        .from('course_lesson_progress')
        .select('lesson_id, completed_at')
        .eq('student_id', req.user.id)
      if (progressError) return next(progressError)
      completedAtByLesson = new Map(progress.map((entry) => [entry.lesson_id, entry.completed_at]))
    }

    const lessonsWithImages = await Promise.all(lessons.map(async (lesson) => {
      if (!lesson.image_path) return lesson
      const { data, error: imageError } = await req.supabase.storage
        .from('course-media')
        .createSignedUrl(lesson.image_path.slice('course-media/'.length), 60 * 15)
      if (imageError) throw imageError
      return { ...lesson, image_url: data.signedUrl }
    }))
    return res.json(lessonsWithImages.map((lesson) => ({
      ...lesson,
      completed_at: completedAtByLesson.get(lesson.id) || null,
    })))
  } catch (error) {
    return next(error)
  }
})

router.get('/:courseId', requireAuth, async (req, res, next) => {
  try {
    const { courseId } = req.params
    if (!UUID_PATTERN.test(courseId)) {
      return res.status(400).json({ error: 'A valid course id is required.' })
    }
    const { data, error } = await withColumnFallback((fallback) => req.supabase
      .from('courses')
      .select(fallback ? COURSE_SELECT_BASE : COURSE_SELECT_FULL)
      .eq('id', courseId)
      .maybeSingle())
    if (error) return next(error)
    if (!data) return res.status(404).json({ error: 'Course not found.' })
    return res.json(withCourseDefaults(data))
  } catch (error) {
    return next(error)
  }
})

router.post('/:courseId/lessons', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { courseId } = req.params
    if (!UUID_PATTERN.test(courseId)) return res.status(400).json({ error: 'A valid course id is required.' })

    const { fields, error: validationError } = validateLessonFields(req.body || {})
    if (validationError) return res.status(400).json({ error: validationError })
    if (!fields.content && !fields.resource_url) {
      return res.status(400).json({ error: 'Add lesson text or a resource link.' })
    }
    if (fields.image_path && !fields.module_id) {
      return res.status(400).json({ error: 'A lesson image requires a module.' })
    }

    const { data: course, error: courseError } = await req.supabase
      .from('courses')
      .select('id')
      .eq('id', courseId)
      .maybeSingle()
    if (courseError) return next(courseError)
    if (!course) return res.status(404).json({ error: 'Course not found.' })
    if (fields.module_id) {
      const { data: module, error: moduleError } = await req.supabase
        .from('course_modules')
        .select('id')
        .eq('id', fields.module_id)
        .eq('course_id', courseId)
        .maybeSingle()
      if (moduleError) return next(moduleError)
      if (!module) return res.status(400).json({ error: 'The selected module does not belong to this course.' })
    }
    await verifyModuleImage(req.supabase, fields.module_id, fields.image_path)

    const { data, error } = await req.supabase
      .from('course_lessons')
      .insert({ ...fields, course_id: courseId, created_by: req.user.id })
      .select()
      .single()
    if (error) return next(error)
    return res.status(201).json(data)
  } catch (error) {
    return next(error)
  }
})

router.put('/lessons/:lessonId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { lessonId } = req.params
    if (!UUID_PATTERN.test(lessonId)) return res.status(400).json({ error: 'A valid lesson id is required.' })

    const { fields, error: validationError } = validateLessonFields(req.body || {}, { partial: true })
    if (validationError) return res.status(400).json({ error: validationError })
    if (!Object.keys(fields).length) return res.status(400).json({ error: 'Provide at least one lesson field to update.' })

    const { data: existing, error: existingError } = await req.supabase
      .from('course_lessons')
      .select('course_id, module_id, content, resource_url, image_path')
      .eq('id', lessonId)
      .maybeSingle()
    if (existingError) return next(existingError)
    if (!existing) return res.status(404).json({ error: 'Lesson not found.' })
    if (
      !(fields.content ?? existing.content)?.trim() &&
      !(fields.resource_url ?? existing.resource_url)
    ) {
      return res.status(400).json({ error: 'A lesson must include text or a resource link.' })
    }
    const moduleId = fields.module_id !== undefined ? fields.module_id : existing.module_id
    const imagePath = fields.image_path !== undefined ? fields.image_path : existing.image_path
    if (fields.module_id) {
      const { data: module, error: moduleError } = await req.supabase
        .from('course_modules')
        .select('id')
        .eq('id', fields.module_id)
        .eq('course_id', existing.course_id)
        .maybeSingle()
      if (moduleError) return next(moduleError)
      if (!module) return res.status(400).json({ error: 'The selected module does not belong to this course.' })
    }
    await verifyModuleImage(req.supabase, moduleId, imagePath)

    const { data, error } = await req.supabase
      .from('course_lessons')
      .update(fields)
      .eq('id', lessonId)
      .select()
      .single()
    if (error) return next(error)
    if (existing.image_path && fields.image_path !== undefined && fields.image_path !== existing.image_path) {
      const cleanupError = await removeModuleImage(req.supabase, existing.image_path)
      if (cleanupError) {
        console.error('Lesson image was updated but the previous private image could not be removed.', {
          lessonId,
          code: cleanupError.code,
        })
        return res.json({ ...data, cleanup_warning: 'Lesson saved, but the previous image could not be removed.' })
      }
    }
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/lessons/:lessonId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { lessonId } = req.params
    if (!UUID_PATTERN.test(lessonId)) return res.status(400).json({ error: 'A valid lesson id is required.' })

    const { data: lesson, error: lessonError } = await req.supabase
      .from('course_lessons')
      .select('id, image_path')
      .eq('id', lessonId)
      .maybeSingle()
    if (lessonError) return next(lessonError)
    if (!lesson) return res.status(404).json({ error: 'Lesson not found.' })

    const { error } = await req.supabase
      .from('course_lessons')
      .delete()
      .eq('id', lessonId)
    if (error) return next(error)
    const cleanupError = await removeModuleImage(req.supabase, lesson.image_path)
    if (cleanupError) {
      console.error('Lesson was deleted but its private image could not be removed.', {
        lessonId,
        code: cleanupError.code,
      })
      return res.json({ cleanup_warning: 'Lesson deleted, but its private image could not be removed.' })
    }
    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.post('/lessons/:lessonId/progress', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { lessonId } = req.params
    if (!UUID_PATTERN.test(lessonId)) return res.status(400).json({ error: 'A valid lesson id is required.' })

    const { data, error } = await req.supabase
      .from('course_lesson_progress')
      .insert({ lesson_id: lessonId, student_id: req.user.id })
      .select()
      .single()
    if (error?.code === '23503') return res.status(404).json({ error: 'Lesson not found.' })
    if (error?.code === '23505') {
      const { data: existingProgress, error: existingError } = await req.supabase
        .from('course_lesson_progress')
        .select('lesson_id, student_id, completed_at')
        .eq('lesson_id', lessonId)
        .eq('student_id', req.user.id)
        .maybeSingle()
      if (existingError) return next(existingError)
      if (existingProgress) return res.json(existingProgress)
    }
    if (error) return next(error)
    return res.json(data)
  } catch (error) {
    return next(error)
  }
})

router.delete('/lessons/:lessonId/progress', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { lessonId } = req.params
    if (!UUID_PATTERN.test(lessonId)) return res.status(400).json({ error: 'A valid lesson id is required.' })

    const { error } = await req.supabase
      .from('course_lesson_progress')
      .delete()
      .eq('lesson_id', lessonId)
      .eq('student_id', req.user.id)
    if (error) return next(error)
    return res.status(204).send()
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
