/* ==========================================================================
   TalkCyber360 Academy — Public landing page
   ========================================================================== */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import {
  Button,
  Card,
  Badge,
  EmptyState,
  SvgIcon,
  Spinner,
} from '../components/ui'
import { isFreeCourse, formatPrice, getCoursePlans } from '../config/pricing'
import SocialLinks from '../components/SocialLinks'

const TRACKS = [
  { title: 'TC360-101', code: 'TC360-101', group: 'Foundations', free: true, hours: 4, level: 'Beginner' },
  { title: 'TC360-102', code: 'TC360-102', group: 'Foundations', free: true, hours: 6, level: 'Beginner' },
  { title: 'Ethical Hacking', code: 'TC360-201', group: 'Offensive security', free: false, hours: 40, level: 'Intermediate' },
  { title: 'Penetration Testing', code: 'TC360-202', group: 'Offensive security', free: false, hours: 40, level: 'Intermediate' },
  { title: 'Network Security', code: 'TC360-203', group: 'Defensive security', free: false, hours: 40, level: 'Intermediate' },
  { title: 'Cybersecurity Analyst', code: 'TC360-204', group: 'Defensive security', free: false, hours: 40, level: 'Intermediate' },
  { title: 'Web and Mobile App Security', code: 'TC360-205', group: 'Defensive security', free: false, hours: 40, level: 'Intermediate' },
  { title: 'CTF', code: 'TC360-206', group: 'Offensive security', free: false, hours: 24, level: 'Advanced' },
  { title: 'GRC', code: 'TC360-207', group: 'Governance', free: false, hours: 32, level: 'Intermediate' },
  { title: 'Cloud Security Foundations', code: 'TC360-208', group: 'Cloud', free: false, hours: 60, level: 'Advanced' },
]

const HOW_IT_WORKS = [
  { number: '01', title: 'Choose a course', detail: 'Start with a free foundations course or pick a paid track that fits your goal.' },
  { number: '02', title: 'Learn at your pace', detail: 'Self-paced lessons, hands-on labs, and quizzes with instructor feedback.' },
  { number: '03', title: 'Practice & certify', detail: 'Complete practical labs, pass the final quiz at 70%+, and earn a verifiable badge.' },
  { number: '04', title: 'Grow your career', detail: 'Add certificates to your profile and climb the leaderboard as you learn.' },
]

const FAQS = [
  {
    q: 'Is TalkCyber360 Academy free to start?',
    a: 'Yes. TC360-101 and TC360-102 are free with instant enrollment. Paid courses offer 3- or 6-month access plans.',
  },
  {
    q: 'What is a registration number?',
    a: 'Paid courses require a registration number. Contact an instructor, complete your payment, then sign up with the registration number they give you.',
  },
  {
    q: 'How do I pay for a paid course?',
    a: 'Payment is manual: bank transfer or mobile money to the academy account. Use your registration number as the reference. An instructor activates your access once payment is confirmed.',
  },
  {
    q: 'Do I get a certificate?',
    a: 'Complete a course with 70%+ on the final quiz to earn a verifiable badge and certificate you can share with employers.',
  },
  {
    q: 'Can I learn at my own pace?',
    a: 'All courses are self-paced. Start, pause, and resume whenever fits your schedule.',
  },
  {
    q: 'How long is course access?',
    a: 'Paid plans give 3 or 6 months of access (6 months for Cloud Security, which includes the AWS exam). Free courses do not expire.',
  },
  {
    q: 'What languages are supported?',
    a: 'The platform supports English, French, Spanish, Hausa, Yoruba, Igbo, Nigerian Pidgin, and Arabic. Switch languages from the header or footer.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Contact support within 7 days of enrollment. Refunds are reviewed case by case by the academy team.',
  },
]

const FOOTER_LINKS = [
  {
    group: 'Courses',
    items: [
      { label: 'Course catalogue', href: '/courses' },
      { label: 'Free courses', href: '/courses' },
      { label: 'Leaderboard', href: '/leaderboard' },
    ],
  },
  {
    group: 'Credentials',
    items: [
      { label: 'Badges & certificates', href: '/credentials' },
      { label: 'Verify a certificate', href: '/credentials' },
    ],
  },
  {
    group: 'Company',
    items: [
      { label: 'About us', href: '#' },
      { label: 'Contact', href: '/contact' },
      { label: 'Instructor portal', href: '/instructor' },
    ],
  },
  {
    group: 'Legal',
    items: [
      { label: 'Privacy policy', href: '#' },
      { label: 'Terms of service', href: '#' },
      { label: 'Refund policy', href: '#' },
    ],
  },
]

function courseCardPrice(courseCode) {
  if (isFreeCourse(courseCode)) return { free: true, label: 'Free' }
  const plans = getCoursePlans(courseCode)
  if (plans.length === 0) return { free: false, label: '—' }
  return { free: false, plans }
}

export default function LandingPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('academy-theme') || 'dark' } catch { return 'dark' }
  })
  const [faqOpen, setFaqOpen] = useState(-1)

  const loadCourses = useCallback(async () => {
    try {
      setCourses(await apiFetch('/academy/courses'))
    } catch {
      setCourses([])
    }
  }, [])

  const loadStats = useCallback(async () => {
    try {
      setStats(await apiFetch('/academy/stats'))
    } catch {
      setStats({ learners: 0, tracks: 0, courses: 0, badges: 0 })
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      await Promise.all([loadCourses(), loadStats()])
      if (active) setLoading(false)
    })()
    return () => { active = false }
  }, [loadCourses, loadStats])

  const filteredCourses = useMemo(() => {
    if (filter === 'all') return courses
    if (filter === 'free') return courses.filter((c) => isFreeCourse(c.course_code))
    return courses.filter((c) => !isFreeCourse(c.course_code))
  }, [courses, filter])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('academy-theme', next) } catch { /* ignore */ }
    setTheme(next)
  }

  const scrollTo = (id) => {
    setMenuOpen(false)
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  const isDark = theme === 'dark'
  const signedIn = Boolean(user)

  if (loading) {
    return (
      <div className="landing-page" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <Spinner size="lg" />
          <p style={{ color: 'var(--text-secondary)' }}>Loading the academy…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="landing-page">
      {/* ===== Header (sticky) ===== */}
      <header className="landing-header">
        <div className="landing-container">
          <div className="landing-header-inner">
            <Link to="/" className="landing-brand" aria-label="TalkCyber360 Academy home">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <SvgIcon name="ShieldCheck" size={24} stroke={2} style={{ color: 'var(--accent)' }} />
                <span className="brand-text">TalkCyber360<span className="brand-accent">Academy</span></span>
              </span>
            </Link>

            <nav className="landing-nav" aria-label="Main navigation">
              <a href="#courses" className="nav-link" onClick={() => scrollTo('courses')}>Courses</a>
              <a href="#pricing" className="nav-link" onClick={() => scrollTo('pricing')}>Pricing</a>
              <a href="#how-it-works" className="nav-link" onClick={() => scrollTo('how-it-works')}>How it works</a>
              <a href="#faq" className="nav-link" onClick={() => scrollTo('faq')}>FAQ</a>
            </nav>

            <div className="landing-header-controls">
              <select
                className="landing-select"
                value={/* language handled by Shell i18n; keep simple select */ ''}
                onChange={() => {}}
                aria-label="Language"
                style={{ display: 'none' }}
              >
                <option value="en">English</option>
              </select>
              <Button type="button" variant="ghost" size="sm" onClick={toggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
                {isDark ? '☀️' : '🌙'}
              </Button>
              {!signedIn ? (
                <>
                  <Button type="button" variant="outline" size="sm" asChild>
                    <Link to="/login">Sign in</Link>
                  </Button>
                  <Button type="button" variant="primary" size="sm" asChild>
                    <Link to="/signup">Enroll now</Link>
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link to="/dashboard">Dashboard</Link>
                </Button>
              )}
              <button
                type="button"
                className="landing-menu-toggle"
                aria-label="Open menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <SvgIcon name="Menu" size={24} stroke={2} />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {menuOpen && (
          <>
            <div className="landing-mobile-overlay" onClick={() => setMenuOpen(false)} />
            <div className="landing-mobile-drawer">
            <div className="landing-mobile-drawer-header">
              <Link to="/" className="landing-brand" aria-label="TalkCyber360 Academy home">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <SvgIcon name="ShieldCheck" size={24} stroke={2} style={{ color: 'var(--accent)' }} />
                  <span className="brand-text">TalkCyber360<span className="brand-accent">Academy</span></span>
                </span>
              </Link>
              <button type="button" className="landing-mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <SvgIcon name="X" size={24} stroke={2} />
              </button>
            </div>
            <nav className="landing-mobile-nav" aria-label="Mobile navigation">
              <a href="#courses" className="nav-link mobile" onClick={() => scrollTo('courses')}>Courses</a>
              <a href="#pricing" className="nav-link mobile" onClick={() => scrollTo('pricing')}>Pricing</a>
              <a href="#how-it-works" className="nav-link mobile" onClick={() => scrollTo('how-it-works')}>How it works</a>
              <a href="#faq" className="nav-link mobile" onClick={() => scrollTo('faq')}>FAQ</a>
              {signedIn ? (
                <a href="/dashboard" className="nav-link mobile" asChild>
                  <Link to="/dashboard">Dashboard</Link>
                </a>
              ) : (
                <>
                  <a href="/login" className="nav-link mobile" asChild>
                    <Link to="/login">Sign in</Link>
                  </a>
                  <a href="/signup" className="nav-link mobile primary mobile" asChild>
                    <Link to="/signup">Enroll now</Link>
                  </a>
                </>
              )}
            </nav>
          </div>
        </>
      )}
      </header>

      {/* ===== Hero ===== */}
      <section className="hero-section" id="hero">
        <div className="landing-container">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="hero-kicker">TalkCyber360 Academy</div>
              <h1 className="hero-headline">
                Learn to defend.<br />
                Build a safer digital world.
              </h1>
              <p className="hero-description">
                Practical cybersecurity learning for the next generation of defenders.
                Self-paced lessons, hands-on labs, and instructor feedback.
              </p>
              <div className="hero-actions">
                <Button variant="primary" size="lg" asChild>
                  <Link to={signedIn ? '/dashboard' : '/signup'}>Start learning free</Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="#courses">View courses &amp; prices</Link>
                </Button>
              </div>
            </div>
            <div className="hero-art">
              <svg className="hero-svg" viewBox="0 0 640 440" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Cybersecurity illustration" role="img">
                <defs>
                  <linearGradient id="heroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#00e5ee" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                  <filter id="heroGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="12" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>
                {/* Shield */}
                <path d="M320 60 C200 60 140 140 140 220 C140 280 200 340 260 380 L320 420 L380 380 C440 340 500 280 500 220 C500 140 440 60 320 60 Z" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" strokeWidth="2" />
                <path d="M320 80 L320 360 M200 220 L440 220" stroke="rgba(255,255,255,0.10)" strokeWidth="1" />
                {/* Circuit lines */}
                <path d="M180 160 L260 160 L260 200 M380 160 L460 160 L460 200 M260 280 L340 280 L340 320" stroke="url(#heroGrad)" strokeWidth="3" strokeLinecap="round" />
                <circle cx="260" cy="160" r="4" fill="url(#heroGrad)" />
                <circle cx="460" cy="160" r="4" fill="url(#heroGrad)" />
                <circle cx="340" cy="280" r="4" fill="url(#heroGrad)" />
                {/* Globe */}
                <g filter="url(#heroGlow)">
                  <circle cx="520" cy="120" r="34" fill="none" stroke="url(#heroGrad)" strokeWidth="2" />
                  <circle cx="520" cy="120" r="14" fill="none" stroke="url(#heroGrad)" strokeWidth="1.5" strokeDasharray="4 4" />
                  <path d="M490 120 Q520 90 550 120" fill="none" stroke="url(#heroGrad)" strokeWidth="1.5" />
                  <path d="M490 120 Q520 150 550 120" fill="none" stroke="url(#heroGrad)" strokeWidth="1.5" />
                </g>
                {/* Terminal card */}
                <rect x="140" y="300" width="200" height="80" rx="8" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                <rect x="150" y="312" width="12" height="12" rx="2" fill="rgba(255,255,255,0.20)" />
                <rect x="168" y="312" width="12" height="12" rx="2" fill="rgba(255,255,255,0.20)" />
                <rect x="186" y="312" width="12" height="12" rx="2" fill="rgba(255,255,255,0.20)" />
                <text x="150" y="344" fontFamily="monospace" fontSize="12" fill="#00e5ee" opacity="0.9">$ skills = skills + practice</text>
                <text x="150" y="362" fontFamily="monospace" fontSize="12" fill="#94a3b8" opacity="0.8">secure-lab / ready</text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Stats strip ===== */}
      <section className="stats-section" id="stats">
        <div className="landing-container">
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-value">{stats ? stats.courses : '--'}</span>
              <span className="stat-label">Courses</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats ? stats.tracks : '--'}</span>
              <span className="stat-label">Learning tracks</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats ? stats.learners : '--'}</span>
              <span className="stat-label">Learners enrolled</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats ? stats.badges : '--'}</span>
              <span className="stat-label">Badges issued</span>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Courses ===== */}
      <section className="courses-section" id="courses">
        <div className="landing-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Course catalogue</p>
              <h2>All courses<span>.</span></h2>
            </div>
            <div className="filter-chips">
              <button
                type="button"
                className={`chip ${filter === 'all' ? 'chip--active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`chip ${filter === 'free' ? 'chip--active' : ''}`}
                onClick={() => setFilter('free')}
              >
                Free
              </button>
              <button
                type="button"
                className={`chip ${filter === 'paid' ? 'chip--active' : ''}`}
                onClick={() => setFilter('paid')}
              >
                Paid
              </button>
            </div>
          </div>
          <div className="courses-grid">
            {!Array.isArray(filteredCourses) || filteredCourses.length === 0 ? (
              <EmptyState icon="◈" title="No courses found" description="Try adjusting the filter or check back soon." />
            ) : (
              filteredCourses.map((course) => {
                const price = courseCardPrice(course.course_code)
                const plans = price.plans
                return (
                  <Card key={course.id} hoverable className="course-card">
                    <div className="course-cover-wrap">
                      {course.thumbnail_url ? (
                        <img
                          src={course.thumbnail_url}
                          alt={course.course_name}
                          className="course-cover"
                          width="400"
                          height="220"
                          loading="lazy"
                          onError={(e) => { e.target.style.display = 'none' }}
                        />
                      ) : (
                        <div className="course-cover course-cover--placeholder" />
                      )}
                      <div className="course-card-badges">
                        <Badge variant="neutral">{course.level}</Badge>
                        {price.free ? (
                          <Badge variant="success">Free</Badge>
                        ) : (
                          <Badge variant="info">Paid</Badge>
                        )}
                      </div>
                    </div>
                    <div className="course-card-body">
                      <span className="course-type">Course | Self-paced</span>
                      <h3 className="course-title">{course.course_name}</h3>
                      <p className="course-blurb">
                        {course.description || 'Build practical security skills with hands-on labs and instructor feedback.'}
                      </p>
                      <div className="course-meta">
                        <span><SvgIcon name="Clock" size={14} stroke={2} /> {course.estimated_hours || 0} hrs</span>
                        <span><SvgIcon name="Lock" size={14} stroke={2} /> {price.free ? 'Free' : 'Paid access'}</span>
                      </div>
                      <div className="course-price">
                        {price.free ? (
                          <span className="price-free">Free — enroll instantly</span>
                        ) : plans && plans.length > 0 ? (
                          <>
                            {plans.map((plan) => (
                              <span key={plan.months} className="price-plan">
                                {plan.months} months {formatPrice(plan.price)}
                              </span>
                            ))}
                          </>
                        ) : (
                          <span className="price-free">Contact instructor</span>
                        )}
                      </div>
                      <div className="course-card-footer">
                        {price.free ? (
                          <Button variant="primary" size="sm" asChild>
                            <Link to={`/courses/${course.id}`}>Start free</Link>
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" asChild>
                            <Link to="/signup">Get registration number</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })
            )}
          </div>
        </div>
      </section>

      {/* ===== Tracks (real 10-course pathway) ===== */}
      <section className="tracks-section" id="tracks">
        <div className="landing-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Learning pathway</p>
              <h2>Your path to job-ready<span>.</span></h2>
            </div>
          </div>
          <div className="tracks-grid">
            {[
              { group: 'Foundations', color: '#00e5ee', courses: TRACKS.filter((t) => t.group === 'Foundations') },
              { group: 'Offensive security', color: '#f472b6', courses: TRACKS.filter((t) => t.group === 'Offensive security') },
              { group: 'Defensive security', color: '#34d399', courses: TRACKS.filter((t) => t.group === 'Defensive security') },
              { group: 'Governance &amp; Cloud', color: '#60a5fa', courses: TRACKS.filter((t) => t.group === 'Governance' || t.group === 'Cloud') },
            ].map((section) => (
              <div key={section.group} className="track-group">
                <h3 className="track-group-title" style={{ color: section.color }}>{section.group}</h3>
                <div className="track-cards">
                  {section.courses.map((c) => (
                    <Card key={c.code} hoverable className="track-card">
                      <div className="track-header">
                        <span className="track-code">{c.code}</span>
                        <Badge variant={c.free ? 'success' : 'info'}>{c.free ? 'Free' : 'Paid'}</Badge>
                      </div>
                      <h4>{c.title}</h4>
                      <p className="track-detail">{c.level} • {c.hours} hrs</p>
                      <div className="track-footer">
                        {c.free ? (
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/courses/${c.code}`}>Start</Link>
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" asChild>
                            <Link to="/signup">Register</Link>
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Pricing ===== */}
      <section className="pricing-section" id="pricing">
        <div className="landing-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Simple, transparent pricing</p>
              <h2>Choose your plan<span>.</span></h2>
            </div>
          </div>
          <div className="pricing-grid">
            <div className="pricing-card">
              <h3>Free courses</h3>
              <div className="pricing-price">$0</div>
              <p className="pricing-note">TC360-101 &amp; TC360-102 — instant enrollment, no expiry.</p>
              <ul className="pricing-list">
                <li>✔ Self-paced lessons</li>
                <li>✔ Hands-on labs</li>
                <li>✔ Verifiable badge on completion</li>
                <li>✔ No registration number needed</li>
              </ul>
              <Button variant="primary" size="md" asChild>
                <Link to={signedIn ? '/dashboard' : '/signup'}>Start free</Link>
              </Button>
            </div>
            <div className="pricing-card pricing-card--featured">
              <div className="pricing-badge">Most popular</div>
              <h3>Paid courses</h3>
              <div className="pricing-price">$60 / 3 months</div>
              <p className="pricing-note">Standard courses: 3 or 6 months of access.</p>
              <ul className="pricing-list">
                <li>✔ 3 or 6 month access plans</li>
                <li>✔ Instructor feedback &amp; grading</li>
                <li>✔ Verifiable certificate</li>
                <li>✔ Leaderboard points</li>
              </ul>
              <Button variant="outline" size="md" asChild>
                <Link to="/signup">Get registration number</Link>
              </Button>
              <p className="pricing-foot">Cloud Security: 6 months $300, includes AWS exam.</p>
            </div>
          </div>
          <div className="enroll-steps">
            <h3>How to enroll in a paid course</h3>
            <ol className="enroll-list">
              <li>Contact an instructor and complete your payment.</li>
              <li>Receive your registration number.</li>
              <li>Sign up with your registration number.</li>
              <li>Start learning immediately.</li>
            </ol>
            <div className="enroll-contact">
              <SocialLinks
                variant="buttons"
                scope="academy"
                channels={['whatsapp', 'email']}
                message="Hello, I want to enroll in a TalkCyber360 Academy course. Please share the registration and payment details."
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== How it works ===== */}
      <section className="how-section" id="how-it-works">
        <div className="landing-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">How it works</p>
              <h2>Learn, practice, get certified<span>.</span></h2>
            </div>
          </div>
          <div className="how-grid">
            {HOW_IT_WORKS.map((step) => (
              <Card key={step.number} hoverable className="how-card">
                <div className="how-step">{step.number}</div>
                <div className="how-icon">
                  <SvgIcon name="PlayCircle" size={20} stroke={2} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="faq-section" id="faq">
        <div className="landing-container">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Frequently asked questions</p>
              <h2>Questions? Answers.<span>.</span></h2>
            </div>
          </div>
          <div className="faq-list">
            {FAQS.map((faq, i) => (
              <div key={faq.q} className="faq-item">
                <button
                  type="button"
                  className={`faq-question ${faqOpen === i ? 'faq-question--open' : ''}`}
                  onClick={() => setFaqOpen(faqOpen === i ? -1 : i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setFaqOpen(faqOpen === i ? -1 : i)
                    }
                  }}
                  aria-expanded={faqOpen === i}
                  role="button"
                >
                  {faq.q}
                  <SvgIcon name={faqOpen === i ? 'ChevronUp' : 'ChevronDown'} size={16} stroke={2} />
                </button>
                {faqOpen === i && <div className="faq-answer">{faq.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="cta-section">
        <div className="landing-container">
          <div className="cta-card">
            <h2>Ready to start?</h2>
            <p>Join hundreds of defenders building practical cybersecurity skills.</p>
            <div className="cta-actions">
              <Button variant="primary" size="lg" asChild>
                <Link to={signedIn ? '/dashboard' : '/signup'}>Start with a free course</Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/contact">Talk to an instructor</Link>
              </Button>
            </div>
            <div className="cta-contact">
              <SocialLinks
                variant="buttons"
                scope="academy"
                size="lg"
                channels={['whatsapp', 'email', 'whatsappCommunity']}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="footer-grid">
            <div className="footer-brand-col">
              <Link to="/" className="landing-brand" aria-label="TalkCyber360 Academy home">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <SvgIcon name="ShieldCheck" size={24} stroke={2} style={{ color: 'var(--accent)' }} />
                  <span className="brand-text">TalkCyber360<span className="brand-accent">Academy</span></span>
                </span>
              </Link>
              <p className="footer-tagline">Practical cybersecurity learning for the next generation of defenders.</p>
              <SocialLinks variant="icons" scope="academy" size="md" />
            </div>
            {FOOTER_LINKS.map((group) => (
              <div key={group.group} className="footer-link-col">
                <p className="footer-group-title">{group.group}</p>
                {group.items.map((item) => (
                  <a key={item.label} href={item.href} className="footer-link" onClick={() => item.href.startsWith('#') && scrollTo(item.href.slice(1))}>
                    {item.label}
                  </a>
                ))}
                {group.group === 'Company' && (
                  <div className="footer-company-socials">
                    <SocialLinks variant="icons" scope="company" size="sm" />
                  </div>
                )}
              </div>
            ))}
            <div className="footer-language-col">
              <p className="footer-group-title">Language</p>
              <select className="landing-select" aria-label="Site language" defaultValue="en" onChange={() => {}}>
                <option value="en">English</option>
                <option value="fr">French</option>
                <option value="es">Spanish</option>
                <option value="ha">Hausa</option>
                <option value="yo">Yoruba</option>
                <option value="ig">Igbo</option>
                <option value="pcm">Nigerian Pidgin</option>
                <option value="ar">Arabic</option>
              </select>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} TalkCyber360 Academy</span>
            <span>Learn responsibly. Defend confidently.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
