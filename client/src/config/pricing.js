// TalkCyber360 Academy — Pricing configuration (source of truth, USD)
// Never hard-code prices inside components; always read from this config.
//
// Pricing rules:
// - Free courses: TC360-101, TC360-102 (instant enrollment, no plan selection)
// - TC360-208 Cloud Security Foundations: single 6-month plan at $300,
//   includes AWS Cloud certification exam. No duration choice.
// - Every other course: two plans the student chooses between:
//   3 months at $60 and 6 months at $120.

export const PRICING = {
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
// Config-driven so it can be updated without touching components.
export const PAYMENT_INSTRUCTIONS = {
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
export function getPricing(courseCode) {
  return PRICING[courseCode] || PRICING.default
}

// Return true when the course is free (instant enrollment, no plan).
export function isFreeCourse(courseCode) {
  const pricing = getPricing(courseCode)
  return Boolean(pricing.free)
}

// Return the available plans for a course (empty for free courses).
export function getCoursePlans(courseCode) {
  const pricing = getPricing(courseCode)
  if (pricing.free) return []
  return pricing.plans || []
}

// Return a single plan by course code and duration in months.
export function getPlan(courseCode, months) {
  return getCoursePlans(courseCode).find((plan) => plan.months === months)
}

// Compute the expiry date (starts_at + duration_months) for a plan.
export function computeExpiry(startsAt, durationMonths) {
  const start = new Date(startsAt)
  const expiry = new Date(start)
  expiry.setMonth(start.getMonth() + durationMonths)
  return expiry.toISOString()
}

// Format a currency amount in USD.
export function formatPrice(price) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price)
}
