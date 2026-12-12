// TalkCyber360 Academy — Server-side pricing configuration (source of truth, USD)
// Mirror of client/src/config/pricing.js. The server is the authority: it
// validates the chosen plan and price against this config and never trusts a
// price sent from the client.

const PRICING = {
  'TC360-101': { free: true },
  'TC360-102': { free: true },
  'TC360-208': {
    plans: [
      { months: 6, price: 300, includesExam: 'AWS Cloud certification exam' },
    ],
  },
  default: {
    plans: [
      { months: 3, price: 60 },
      { months: 6, price: 120 },
    ],
  },
}

// Manual payment instructions shown on the "Complete payment" screen.
const PAYMENT_INSTRUCTIONS = {
  title: 'Complete your payment',
  body: 'To finalize your enrollment, make a manual bank transfer or mobile-money payment '
    + 'to the academy account below, then notify an instructor. Once a staff member marks '
    + 'your enrollment as paid, your course access will be activated immediately.',
  bankName: 'TalkCyber360 Academy Collections',
  accountNumber: '0123-4567-8901',
  reference: 'Use your student registration number as the payment reference.',
  note: 'Access is granted only after an administrator activates your enrollment.',
}

// Resolve the pricing config for a given course code.
function getPricing(courseCode) {
  return PRICING[courseCode] || PRICING.default
}

// Return true when the course is free (instant enrollment, no plan).
function isFreeCourse(courseCode) {
  return Boolean(getPricing(courseCode).free)
}

// Return the available plans for a course (empty for free courses).
function getCoursePlans(courseCode) {
  return getPricing(courseCode).plans || []
}

// Validate that a plan (months + price) matches the server config for a course.
// Returns { valid, plan, error }.
function validatePlan(courseCode, months, price) {
  const plans = getCoursePlans(courseCode)
  if (plans.length === 0) {
    return { valid: false, plan: null, error: 'This course is free and does not require a plan.' }
  }
  const plan = plans.find((p) => p.months === months)
  if (!plan) {
    return { valid: false, plan: null, error: 'Invalid plan duration for this course.' }
  }
  if (Number(price) !== plan.price) {
    return { valid: false, plan: null, error: 'Price does not match the configured plan.' }
  }
  return { valid: true, plan, error: null }
}

export { PRICING, PAYMENT_INSTRUCTIONS, getPricing, isFreeCourse, getCoursePlans, getPlan, validatePlan }

// Return a single plan by course code and duration in months.
function getPlan(courseCode, months) {
  return getCoursePlans(courseCode).find((plan) => plan.months === months)
}

function computeExpiry(startsAt, durationMonths) {
  const start = new Date(startsAt)
  const expiry = new Date(start)
  expiry.setMonth(start.getMonth() + durationMonths)
  return expiry.toISOString()
}

export { computeExpiry }
