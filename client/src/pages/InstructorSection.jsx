import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

const SECTIONS = {
  courses: { title: 'Manage Courses', detail: 'Create, edit, and organize courses and modules.' },
  registrations: { title: 'Student Registrations', detail: 'Review and approve student registration numbers and payments.' },
  enrollments: { title: 'Enrollments', detail: 'View and manage student course enrollments.' },
  submissions: { title: 'Submissions & Grading', detail: 'Review assignment submissions and record grades.' },
  certificates: { title: 'Certificates', detail: 'Approve or return certificate requests.' },
  announcements: { title: 'Announcements', detail: 'Post academy-wide announcements to learners.' },
}

export default function InstructorSection() {
  const path = window.location.pathname
  const key = path.split('/').filter(Boolean).pop() || 'courses'
  const section = SECTIONS[key] || SECTIONS.courses

  return (
    <div className="instructor-section" style={{ minHeight: '100vh', background: 'var(--page-bg)' }}>
        <div style={{ maxWidth: 1200, marginInline: 'auto', padding: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
            <Link to="/instructor" style={{ textDecoration: 'none', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              Instructor portal
            </Link>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>&gt;</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{section.title}</span>
          </div>
          <div style={{ maxWidth: 600, padding: 40, border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', background: 'var(--surface)' }}>
            <h2 style={{ marginBottom: 12, color: 'var(--text-primary)', fontSize: 'var(--text-xl)' }}>{section.title}</h2>
            <p style={{ marginBottom: 24, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{section.detail}</p>
            <div style={{ display: 'flex', gap: 12 }}>
              <Button variant="outline" size="sm" asChild>
                <Link to="/instructor">Back to overview</Link>
              </Button>
            </div>
          </div>
        </div>
    </div>
  )
}
