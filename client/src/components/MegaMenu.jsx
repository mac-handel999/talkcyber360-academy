/* ==========================================================================
   TalkCyber360 Academy — MegaMenu
   Explore dropdown: goals, subject areas, featured courses (real data),
   recent announcements, useful links. Keyboard accessible.
   ========================================================================== */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { SvgIcon } from './ui/icons'

const GOALS = [
  { label: 'Take a free course', desc: 'Start with TC360-101 / TC360-102 at no cost.', href: '/courses', icon: 'PlayCircle' },
  { label: 'Get certified', desc: 'Earn verifiable badges and certificates.', href: '/credentials', icon: 'Award' },
  { label: 'Learn with a track', desc: 'Follow a curated 10-course learning path.', href: '/courses', icon: 'Compass' },
  { label: 'Get job ready', desc: 'Build portfolio-ready labs and projects.', href: '/leaderboard', icon: 'TrendingUp' },
]

const SUBJECTS = [
  'Foundations', 'Network Security', 'Endpoint Security', 'Identity & Access',
  'Threat Detection', 'Incident Response', 'Cloud Security', 'DevSecOps',
  'Governance & Compliance', 'Security Operations',
]

const LINKS = [
  { label: 'Course catalogue', href: '/courses', icon: 'BookOpen' },
  { label: 'Leaderboard', href: '/leaderboard', icon: 'TrendingUp' },
  { label: 'Badges & Certificates', href: '/credentials', icon: 'Award' },
  { label: 'Help', href: '/dashboard', icon: 'Share2' },
]

export default function MegaMenu({ open, onOpenChange }) {
  const [panel, setPanel] = useState('goals')
  const [featured, setFeatured] = useState([])
  const location = useLocation()
  const containerRef = useRef(null)

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight' && panel === 'goals') setPanel('subjects')
      if (e.key === 'ArrowLeft' && panel === 'subjects') setPanel('goals')
    }
    if (open) {
      containerRef.current?.focus()
      window.addEventListener('keydown', handleKey)
    }
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, panel, close])

  // Fetch real featured courses and announcements when menu opens
  useEffect(() => {
    if (!open) return
    let active = true
    ;(async () => {
      try {
        const [courses] = await Promise.all([
          apiFetch('/courses').then((data) => (data || []).slice(0, 3)),
        ])
        if (active) setFeatured(courses)
      } catch {
        if (active) setFeatured([])
      }
    })()
    return () => { active = false }
  }, [open])

  if (!open) return null

  const active = (path) => location.pathname === path || location.pathname.startsWith(path + '/')

  return (
    <>
      <div
        className="ui-megamenu-overlay"
        onClick={close}
        onKeyDown={(e) => { if (e.key === 'Escape') close() }}
        role="presentation"
        tabIndex={-1}
      />
      <div
        ref={containerRef}
        className="ui-megamenu"
        role="dialog"
        aria-modal="true"
        aria-label="Explore menu"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-megamenu__header">
          <button type="button" className="ui-megamenu__close" onClick={close} aria-label="Close menu">
            <SvgIcon name="X" size={20} stroke={2} />
          </button>
          <h2 className="ui-megamenu__title">Explore</h2>
          <p className="ui-megamenu__subtitle">Pick a goal or browse subject areas.</p>
        </div>

        <div className="ui-megamenu__body">
          {/* Left panel — switchable Goals / Subject areas */}
          <aside className="ui-megamenu__left">
            <div className="ui-megamenu__tabs">
              <button
                type="button"
                className={`ui-megamenu__tab ${panel === 'goals' ? 'ui-megamenu__tab--active' : ''}`}
                onClick={() => setPanel('goals')}
                aria-pressed={panel === 'goals'}
              >
                <SvgIcon name="Target" size={16} stroke={2} /> Goals
              </button>
              <button
                type="button"
                className={`ui-megamenu__tab ${panel === 'subjects' ? 'ui-megamenu__tab--active' : ''}`}
                onClick={() => setPanel('subjects')}
                aria-pressed={panel === 'subjects'}
              >
                <SvgIcon name="Compass" size={16} stroke={2} /> Subject areas
              </button>
            </div>
            <div className="ui-megamenu__panel">
              {panel === 'goals' ? (
                <>
                  <p className="ui-megamenu__panel-title">What would you like to do?</p>
                  <ul className="ui-megamenu__goals">
                    {GOALS.map((g) => (
                      <li key={g.label} className="ui-megamenu__goal">
                        <SvgIcon name={g.icon} size={16} stroke={2} />
                        <span>{g.label}</span>
                        <span className="ui-megamenu__goal-desc">{g.desc}</span>
                        <Link to={g.href} className="ui-megamenu__goal-link" onClick={close} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="ui-megamenu__panel-title">Subject areas</p>
                  <div className="ui-megamenu__subjects">
                    {SUBJECTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="ui-megamenu__subject"
                        onClick={() => { close() }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </aside>

          {/* Middle — featured courses (real data) */}
          <div className="ui-megamenu__middle">
            <p className="ui-megamenu__panel-title">Featured courses</p>
            <div className="ui-megamenu__cards">
              {featured.length > 0 ? (
                featured.map((c) => (
                  <Link key={c.id} to={`/courses/${c.id}`} className="ui-megamenu__card" onClick={close}>
                    <div className="ui-megamenu__card-icon">
                      <SvgIcon name="Shield" size={22} stroke={2} />
                    </div>
                    <h4 className="ui-megamenu__card-title">{c.course_name}</h4>
                    <div className="ui-megamenu__card-meta">
                      <span>{c.level}</span>
                      <span>· {c.estimated_hours || 0} hrs</span>
                    </div>
                  </Link>
                ))
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)', textAlign: 'center', padding: 'var(--space-4)' }}>
                  Loading courses…
                </p>
              )}
            </div>
          </div>

          {/* Right — useful links */}
          <aside className="ui-megamenu__right">
            <section className="ui-megamenu__section">
              <p className="ui-megamenu__panel-title">Useful links</p>
              <ul className="ui-megamenu__list">
                {LINKS.map((l) => (
                  <li key={l.label} className="ui-megamenu__list-item">
                    <Link
                      to={l.href}
                      className={`ui-megamenu__link ${active(l.href) ? 'ui-megamenu__link--active' : ''}`}
                      onClick={close}
                    >
                      <SvgIcon name={l.icon} size={16} stroke={2} />
                      <span>{l.label}</span>
                      {active(l.href) && <span className="ui-megamenu__list-note">current</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>

        <div className="ui-megamenu__footer">
          <p className="ui-megamenu__footer-note">Press Esc to close · Arrow keys switch panels</p>
        </div>
      </div>
    </>
  )
}
