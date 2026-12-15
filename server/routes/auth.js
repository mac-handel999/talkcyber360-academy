import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { sendTemplateEmail } from '../lib/sendliberty.js'

const router = Router()
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please try again later.' },
})

function getAppUrl() {
  const previewUrl = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : null
  const configuredUrl = previewUrl || process.env.CLIENT_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173')
  return new URL(configuredUrl)
}

router.post('/signup', signupLimiter, async (req, res, next) => {
  try {
    const {
      email: rawEmail,
      password,
      full_name: fullName,
      username,
      student_reg_no: studentRegNo,
    } = req.body || {}
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''

    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Enter a valid email address.' })
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' })
    }
    if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 120) {
      return res.status(400).json({ error: 'Full name is required and must be 120 characters or fewer.' })
    }
    if (typeof username !== 'string' || !username.trim() || username.trim().length > 50) {
      return res.status(400).json({ error: 'Username is required and must be 50 characters or fewer.' })
    }
    if (typeof studentRegNo !== 'string' || !studentRegNo.trim() || studentRegNo.trim().length > 80) {
      return res.status(400).json({ error: 'Student registration number is required and must be 80 characters or fewer.' })
    }

    // Validate registration number against registered_students table
    const { data: regRecord, error: regError } = await req.supabase
      .from('registered_students')
      .select('id, course_id, plan_id, payment_status, used_by, amount_paid, currency')
      .eq('reg_no', studentRegNo.trim())
      .maybeSingle()

    if (regError || !regRecord) {
      return res.status(400).json({ error: 'Invalid registration number. Please contact your instructor.' })
    }
    if (regRecord.payment_status !== 'paid') {
      return res.status(400).json({ error: 'This registration number has not been paid yet. Please complete payment first.' })
    }
    if (regRecord.used_by) {
      return res.status(400).json({ error: 'This registration number has already been used.' })
    }

    const appUrl = getAppUrl()
    const { data, error } = await req.supabase.auth.admin.generateLink({
      type: 'signup',
      email,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          username: username.trim(),
          student_reg_no: studentRegNo.trim(),
        },
        redirectTo: new URL('/login?verified=1', appUrl).toString(),
      },
    })

    if (error) {
      if (/already registered|already been registered|user already exists/i.test(error.message)) {
        return res.status(409).json({ error: 'An account with this email already exists.' })
      }
      if (/username|student_reg_no|duplicate key/i.test(error.message)) {
        return res.status(409).json({ error: 'That username or student registration number is already in use.' })
      }
      return next(error)
    }

    const actionLink = data?.properties?.action_link
    if (!data?.user?.id || !actionLink) {
      return res.status(502).json({ error: 'Could not create an email verification link.' })
    }

    try {
      await sendTemplateEmail({
        to: email,
        template: 'verify-email',
        data: { name: fullName.trim(), link: actionLink },
      })
    } catch (emailError) {
      const { error: cleanupError } = await req.supabase.auth.admin.deleteUser(data.user.id)
      if (cleanupError) {
        console.error('Could not remove a signup after verification email delivery failed.', {
          code: cleanupError.status || cleanupError.code,
        })
        return res.status(500).json({
          error: 'We could not deliver the verification email or safely clean up the new account. Contact support.',
        })
      }
      return res.status(emailError.status || 502).json({
        error: emailError.status === 503
          ? 'Email verification is not configured. Please contact the academy.'
          : 'We could not send your verification email. Please try again later.',
        ...(emailError.retryAfter ? { retry_after: emailError.retryAfter } : {}),
      })
    }

    // Mark registration number as used and create active enrollment
    try {
      await req.supabase
        .from('registered_students')
        .update({ used_by: data.user.id, used_at: new Date().toISOString() })
        .eq('id', regRecord.id)

      const planId = regRecord.plan_id
      const courseId = regRecord.course_id
      let durationMonths = 3
      if (planId) {
        const { data: plan } = await req.supabase
          .from('course_plans')
          .select('duration_months')
          .eq('id', planId)
          .single()
        if (plan?.duration_months) durationMonths = plan.duration_months
      }
      const startsAt = new Date()
      const expiresAt = new Date(startsAt)
      expiresAt.setMonth(expiresAt.getMonth() + durationMonths)

      await req.supabase.from('enrollments').insert({
        student_id: data.user.id,
        course_id: courseId,
        plan_id: planId,
        duration_months: durationMonths,
        price_paid_usd: regRecord.amount_paid || 0,
        status: 'active',
        starts_at: startsAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
    } catch (enrollmentError) {
      console.error('Could not create enrollment after signup:', enrollmentError)
    }

    return res.status(202).json({ message: 'Verification email sent. Check your inbox to activate your account.' })
  } catch (error) {
    return next(error)
  }
})

export default router
