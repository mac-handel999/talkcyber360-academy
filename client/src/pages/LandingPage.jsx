/* ==========================================================================
   TalkCyber360 Academy — Public landing page
   ========================================================================== */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import {
  Button,
  Card,
  Badge,
  EmptyState,
  Skeleton,
  SvgIcon,
} from '../components/ui'
import { isFreeCourse, formatPrice, getCoursePlans } from '../config/pricing'

const TRACKS = [
  { title: 'Foundations', detail: 'Core security concepts and terminology.', icon: 'ShieldCheck' },
  { title: 'Network Security', detail: 'Defend networks and monitor traffic.', icon: 'GlobeLang' },
  { title: 'Endpoint Security', detail: 'Protect devices and workstations.', icon: 'ShieldCheck' },
  { title: 'Identity & Access', detail: 'Manage users, auth, and permissions.', icon: 'User' },
  { title: 'Threat Detection', detail: 'Spot anomalies and intrusions early.', icon: 'PlayCircle' },
  { title: 'Incident Response', detail: 'Contain and recover from incidents.', icon: 'Award' },
  { title: 'Cloud Security', detail: 'Secure modern cloud environments.', icon: 'Compass' },
  { title: 'DevSecOps', detail: 'Build security into delivery pipelines.', icon: 'PlayCircle' },
  { title: 'Governance & Compliance', detail: 'Policy, risk, and compliance basics.', icon: 'ShieldCheck' },
  { title: 'Security Operations', detail: 'Day-to-day defensive operations.', icon: 'Compass' },
]

const HOW_IT_WORKS = [
  { title: 'Learn', detail: 'Self-paced lessons, quizzes, and hands-on labs at your own speed.', icon: 'PlayCircle' },
  { title: 'Practice', detail: 'Complete practical labs and assignments with instructor feedback.', icon: 'ShieldCheck' },
  { title: 'Get certified', detail: 'Earn verifiable badges and certificates for every course.', icon: 'Award' },
]

const FAQS = [
  {
    q: 'Is TalkCyber360 Academy free to start?',
    a: 'Yes. TC360-101 and TC360-102 are free with instant enrollment. Paid courses offer 3- or 6-month access plans.',
  },
  {
    q: 'Do I get a certificate?',
    a: 'Complete a course with 70%+ to earn a verifiable badge and certificate you can share with employers.',
  },
  {
    q: 'Can I learn at my own pace?',
    a: 'All courses are self-paced. Start, pause, and resume whenever fits your schedule.',
  },
  {
    q: 'How do I track my progress?',
    a: 'Your dashboard shows completion percentage, streaks, points, and upcoming assignments.',
  },
]

export default function LandingPage() {
  const { user, profile } = useAuth()
  const [stats, setStats] = useState(null)
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [carouselIndex, setCarouselIndex] = useState(0)
  const [touchStart, setTouchStart] = useState(null)
  const [touchCurrent, setTouchCurrent] = useState(null)
  const [faqOpen, setFaqOpen] = useState(-1)
  const carouselRef = useRef(null)

  const dashboardPath = (profile?.role === 'instructor_admin' || profile?.role === 'instructor' || profile?.role === 'admin')
    ? '/instructor'
    : '/dashboard'

  const loadStats = useCallback(async () => {
    try {
      setStats(await apiFetch('/academy/stats'))
    } catch {
      setStats({ learners: 0, tracks: 0, courses: 0, badges: 0 })
    }
  }, [])

  const loadCourses = useCallback(async () => {
    try {
      setCourses(await apiFetch('/courses'))
    } catch {
      setCourses([])
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      await Promise.all([loadStats(), loadCourses()])
      if (active) setLoading(false)
    })()
    return () => { active = false }
  }, [loadStats, loadCourses])

  const freeCourses = useMemo(() => courses.filter((c) => isFreeCourse(c.course_code)), [courses])

  const perSlide = useMemo(() => {
    if (window.innerWidth < 640) return 1
    if (window.innerWidth < 1024) return 2
    return 4
  }, [])

  const slideCount = Math.max(1, Math.ceil(freeCourses.length / perSlide) || 1)

  const nextSlide = () => setCarouselIndex((i) => (i + 1) % slideCount)
  const prevSlide = () => setCarouselIndex((i) => (i === 0 ? slideCount - 1 : i - 1))

  const visibleCourses = useMemo(() => {
    const start = carouselIndex * perSlide
    return freeCourses.slice(start, start + perSlide)
  }, [freeCourses, carouselIndex, perSlide])

  const cardPrice = (course) => {
    if (isFreeCourse(course.course_code)) return { label: 'Free', free: true }
    const plans = getCoursePlans(course.course_code)
    return plans.length > 0
      ? { label: formatPrice(plans[0].price), free: false }
      : { label: '—', free: false }
  }

  if (loading) {
    return (
      <div className="landing-loading" style={{ display: 'grid', placeItems: 'center', height: '80vh', gap: 12 }}>
        <Skeleton circle avatar style={{ width: 40, height: 40 }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading the academy…</p>
      </div>
    )
  }

  return (
    <div className="landing-page">
      {/* Hero */}
      <section className="hero-section">
        <div className="hero-container">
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
                <Link to={user ? dashboardPath : '/signup'}>Start learning</Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/courses">Explore tracks</Link>
              </Button>
            </div>
            <div className="hero-proof">
              <span><b>01</b> Learn at your pace</span>
              <span><b>02</b> Practice with purpose</span>
              <span><b>03</b> Get instructor feedback</span>
            </div>
          </div>
          <div className="hero-art-wrap">
            <div className="hero-shape shape-one" aria-hidden="true" />
            <div className="hero-shape shape-two" aria-hidden="true" />
            <img
              src="/assets/hero.png"
              className="hero-art"
              alt="Cybersecurity learner exploring a protected digital world"
              loading="lazy"
            />
            <div className="hero-terminal" aria-hidden="true">
              <span><i /> secure-lab / ready</span>
              <code>$ skills = skills + practice</code>
            </div>
            <div className="hero-float-tag"><span>◈</span> Learn. Practice. Defend.</div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="stats-section">
        <div className="stats-card">
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-value">{stats ? stats.learners : '--'}</span>
              <span className="stat-label">Learners enrolled</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{stats ? stats.tracks : '--'}</span>
              <span className="stat-label">Learning tracks</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{stats ? stats.courses : '--'}</span>
              <span className="stat-label">Courses</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{stats ? stats.badges : '--'}</span>
              <span className="stat-label">Badges issued</span>
            </div>
          </div>
        </div>
      </section>

      {/* Popular free courses carousel */}
      <section className="carousel-section" id="popular-courses">
        <div className="carousel-header">
          <div>
            <p className="section-kicker">Popular free courses</p>
            <h2>Start learning today</h2>
          </div>
          {freeCourses.length > perSlide && (
            <div className="carousel-nav">
              <button type="button" onClick={prevSlide} disabled={slideCount <= 1}>
                <SvgIcon name="ChevronLeft" size={20} stroke={2} />
              </button>
              <button type="button" onClick={nextSlide} disabled={slideCount <= 1}>
                <SvgIcon name="ChevronRight" size={20} stroke={2} />
              </button>
            </div>
          )}
          <a href="/courses" className="view-all">View all free courses →</a>
        </div>
        <div
          ref={carouselRef}
          className="carousel-track"
          onTouchStart={(e) => setTouchStart(e.touches[0].clientX)}
          onTouchMove={(e) => setTouchCurrent(e.touches[0].clientX)}
          onTouchEnd={() => {
            if (!touchStart || !touchCurrent) return
            const diff = touchStart - touchCurrent
            if (diff > 30) nextSlide()
            else if (diff < -30) prevSlide()
            setTouchStart(null)
            setTouchCurrent(null)
          }}
        >
          {visibleCourses.map((course) => {
            const price = cardPrice(course)
            return (
              <Card key={course.id} hoverable className="course-card">
                <div className="course-cover-wrap">
                  {course.thumbnail_url ? (
                    <img src={course.thumbnail_url} alt={course.course_name} className="course-cover" />
                  ) : (
                    <div className="course-cover course-cover--placeholder" />
                  )}
                  <div className="course-card-badges">
                    <Badge variant="neutral">{course.level || 'Beginner'}</Badge>
                    <Badge variant="neutral">v1</Badge>
                    <Badge variant={price.free ? 'success' : 'info'}>{price.free ? 'Free' : price.label}</Badge>
                  </div>
                </div>
                <div className="course-card-body">
                  <span className="course-type">Course | Self-paced</span>
                  <h3 className="course-title">{course.course_name}</h3>
                  <p className="course-blurb">{course.description ? course.description.slice(0, 110) : 'Build practical security skills.'}{course.description && course.description.length > 110 ? '…' : ''}</p>
                  <div className="course-meta">
                    <span><SvgIcon name="Clock" size={14} stroke={2} /> {course.estimated_hours || 4} hrs</span>
                    <span><SvgIcon name="Lock" size={14} stroke={2} /> {price.free ? 'Free' : price.label}</span>
                  </div>
                  <div className="course-card-footer">
                    <Button variant="ghost" size="sm" onClick={() => window.navigator.share ? window.navigator.share({ title: course.course_name, url: window.location.href }) : null} title="Share">
                      <SvgIcon name="Share2" size={16} stroke={2} />
                    </Button>
                    <Button variant="primary" size="sm" asChild>
                      <Link to={`/courses/${course.id}`}>Start</Link>
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
          {visibleCourses.length === 0 && (
            <EmptyState icon="◈" title="No free courses yet" description="Check back soon for new free courses." />
          )}
        </div>
        {slideCount > 1 && (
          <div className="carousel-pagination">
            {[...Array(slideCount)].map((_, i) => (
              <button
                key={i}
                type="button"
                className={`carousel-dot ${i === carouselIndex ? 'carousel-dot--active' : ''}`}
                onClick={() => setCarouselIndex(i)}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Tracks grid */}
      <section className="tracks-section" id="tracks">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Learning tracks</p>
            <h2>Choose your track<span>.</span></h2>
          </div>
          <p>Follow a curated path from foundations to job-ready skills.</p>
        </div>
        <div className="tracks-grid">
          {TRACKS.map((track) => (
            <Card key={track.title} hoverable className="track-card">
              <div className="track-icon">
                <SvgIcon name={track.icon} size={22} stroke={2} />
              </div>
              <h3>{track.title}</h3>
              <p>{track.detail}</p>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/courses">Explore track <span>→</span></Link>
              </Button>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <div>
            <p className="section-kicker">How it works</p>
            <h2>Learn, practice, get certified<span>.</span></h2>
          </div>
        </div>
        <div className="how-grid">
          {HOW_IT_WORKS.map((step, i) => (
            <Card key={step.title} hoverable className="how-card">
              <div className="how-step">{String(i + 1)}</div>
              <div className="how-icon">
                <SvgIcon name={step.icon} size={20} stroke={2} />
              </div>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ accordion */}
      <section className="faq-section" id="faq">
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
                aria-expanded={faqOpen === i}
              >
                {faq.q}
                <SvgIcon name={faqOpen === i ? 'ChevronRight' : 'ChevronRight'} size={16} stroke={2} style={{ transform: `rotate(${faqOpen === i ? 180 : 0}deg)` }} />
              </button>
              {faqOpen === i && <div className="faq-answer">{faq.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="academy-footer">
        <div className="footer-container">
          <div className="footer-brand">
            <img src="/talkcyber360-academy-logo.png" alt="TalkCyber360 Academy" className="footer-logo" loading="lazy" />
            <span>TalkCyber360 Academy</span>
          </div>
          <div className="footer-links">
            <div className="footer-link-group">
              <p className="footer-group-title">Learn</p>
              <a href="/courses">Course catalogue</a>
              <a href="/courses">Free courses</a>
              <a href="/leaderboard">Leaderboard</a>
            </div>
            <div className="footer-link-group">
              <p className="footer-group-title">Credentials</p>
              <a href="/credentials">Badges &amp; certificates</a>
              <a href="/credentials">Verify a certificate</a>
            </div>
            <div className="footer-link-group">
              <p className="footer-group-title">Platform</p>
              <a href="/dashboard">Student dashboard</a>
              <a href="/instructor">Instructor portal</a>
              <a href="/dashboard">Help</a>
            </div>
          </div>
          <div className="footer-legal">
            <span>© {new Date().getFullYear()} TalkCyber360 Academy</span>
            <span>Learn responsibly. Defend confidently.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
