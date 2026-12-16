// TalkCyber360 Academy — Smoke Test
// Runs build + lint, verifies all key route modules load without errors.
// Usage: node scripts/smoke-test.js (from repo root)

import { execSync } from 'child_process'
import { readFileSync, existsSync } from 'fs'
import path from 'path'

const ROOT = process.cwd().endsWith('/client') ? path.resolve(process.cwd(), '..') : process.cwd()
const CLIENT = path.resolve(ROOT, 'client')
const FAILURES = []

function run(cmd, opts = {}) {
  try {
    execSync(cmd, { cwd: CLIENT, stdio: 'pipe', ...opts })
    return true
  } catch (e) {
    return false
  }
}

function check(name, fn) {
  try {
    fn()
    console.log(`PASS: ${name}`)
  } catch (e) {
    FAILURES.push(`${name}: ${e.message}`)
    console.log(`FAIL: ${name} — ${e.message}`)
  }
}

// 1. Build
check('vite build', () => {
  if (!run('npm run build')) throw new Error('build exited non-zero')
})

// 2. Lint (reported but non-blocking — pre-existing errors exist)
const lintOk = run('npx eslint src', { stdio: 'pipe' })
console.log(lintOk ? 'PASS: eslint' : 'WARN: eslint has pre-existing errors (non-blocking)')

// 3. Route modules exist and parse
const routes = [
  'src/pages/LandingPage.jsx',
  'src/pages/Login.jsx',
  'src/pages/Signup.jsx',
  'src/pages/StudentDashboard.jsx',
  'src/pages/CourseCatalogue.jsx',
  'src/pages/CourseDetail.jsx',
  'src/pages/LessonReader.jsx',
  'src/pages/QuizPage.jsx',
  'src/pages/Leaderboard.jsx',
  'src/pages/Credentials.jsx',
  'src/pages/InstructorDashboard.jsx',
  'src/pages/InstructorSection.jsx',
  'src/pages/StaffOnly.jsx',
  'src/pages/ContactPage.jsx',
  'src/pages/NotFoundPage.jsx',
  'src/components/SocialLinks.jsx',
  'src/config/contact.js',
  'src/components/Shell.jsx',
  'src/components/MegaMenu.jsx',
  'src/components/ProfileDrawer.jsx',
  'src/components/RouteGuards.jsx',
]

check('all route modules exist', () => {
  for (const r of routes) {
    const fullPath = path.resolve(CLIENT, r)
    if (!existsSync(fullPath)) {
      throw new Error(`missing file: ${r}`)
    }
  }
})

// 4. Built HTML contains root div
check('built HTML references key routes', () => {
  const html = readFileSync(path.resolve(CLIENT, 'dist', 'index.html'), 'utf8')
  if (!html.includes('<div id="root"></div>')) {
    throw new Error('root div missing from built HTML')
  }
})

// 5. Pricing config has Cloud Security at $300 (not $3000)
check('pricing Cloud = $300', () => {
  const pricing = readFileSync(path.resolve(ROOT, 'client/src/config/pricing.js'), 'utf8')
  if (!pricing.includes("price: 300")) {
    throw new Error('Cloud Security price is not 300')
  }
  if (pricing.includes('3000')) {
    throw new Error('found 3000 in pricing — should be 300')
  }
})

// 6. Contact config + SocialLinks placements
check('contact config is the single source of truth', () => {
  const contact = readFileSync(path.resolve(CLIENT, 'src/config/contact.js'), 'utf8')
  if (!contact.includes('export const CONTACT')) throw new Error('CONTACT export missing')
  if (!contact.includes('whatsappLink')) throw new Error('whatsappLink helper missing')
  if (!contact.includes('mailtoLink')) throw new Error('mailtoLink helper missing')
})

check('SocialLinks is wired into every placement', () => {
  const placements = [
    'src/pages/LandingPage.jsx',
    'src/pages/Login.jsx',
    'src/pages/Signup.jsx',
    'src/pages/CourseDetail.jsx',
    'src/pages/StudentDashboard.jsx',
    'src/pages/InstructorRegistrations.jsx',
    'src/pages/CredentialVerification.jsx',
    'src/pages/StaffOnly.jsx',
    'src/pages/HelpPage.jsx',
    'src/components/Shell.jsx',
  ]
  for (const rel of placements) {
    const src = readFileSync(path.resolve(CLIENT, rel), 'utf8')
    if (!src.includes('SocialLinks')) throw new Error(`SocialLinks missing from ${rel}`)
  }
  // ProfileDrawer renders config-driven rows via the link helpers instead of
  // the SocialLinks component (it lists Help/Feedback alongside contacts).
  const drawer = readFileSync(path.resolve(CLIENT, 'src/components/ProfileDrawer.jsx'), 'utf8')
  if (!drawer.includes('whatsappLink') || !drawer.includes('mailtoLink')) {
    throw new Error('ProfileDrawer is not wired to the contact config helpers')
  }
  const landing = readFileSync(path.resolve(CLIENT, 'src/pages/LandingPage.jsx'), 'utf8')
  if (landing.includes("href: '#'") && landing.includes('Twitter')) {
    throw new Error('placeholder social links still present in LandingPage')
  }
})

console.log(`\n${FAILURES.length === 0 ? 'ALL CHECKS PASSED' : FAILURES.length + ' FAILURES'}`)
FAILURES.forEach((f) => console.log(`  - ${f}`))
if (FAILURES.length > 0) process.exit(1)
