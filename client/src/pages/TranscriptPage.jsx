import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { Badge, Button, EmptyState, Skeleton } from '../components/ui'
import LoadError from '../components/LoadError'

export default function TranscriptPage() {
  const [awards, setAwards] = useState({ badges: [], certificates: [], points: 0 })
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [awardsData, enrollmentsData] = await Promise.all([
        apiFetch('/academy/awards/mine'),
        apiFetch('/enrollments/mine'),
      ])
      setAwards(awardsData || { badges: [], certificates: [], points: 0 })
      setEnrollments(enrollmentsData || [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load your transcript.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const { badges = [], certificates = [], points = 0 } = awards

  const rows = useMemo(() => {
    const byCourse = {}
    enrollments.forEach((e) => {
      const course = e.courses || {}
      byCourse[course.id] = {
        courseCode: course.course_code || '—',
        courseName: course.course_name || 'Course',
        level: course.level || '—',
        started: e.starts_at ? new Date(e.starts_at).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—',
        status: e.status || 'pending_payment',
        grade: '—',
        badge: '—',
        certificate: '—',
      }
    })
    badges.forEach((b) => {
      const module = b.course_modules || {}
      const course = module.courses || {}
      if (!course.id) return
      if (!byCourse[course.id]) {
        byCourse[course.id] = {
          courseCode: course.course_code || '—',
          courseName: course.course_name || 'Course',
          level: '—',
          started: '—',
          status: '—',
          grade: '—',
          badge: '—',
          certificate: '—',
        }
      }
      byCourse[course.id].badge = module.title || 'Module badge'
    })
    certificates.forEach((c) => {
      const course = c.courses || {}
      if (!course.id) return
      if (!byCourse[course.id]) {
        byCourse[course.id] = {
          courseCode: course.course_code || '—',
          courseName: course.course_name || 'Course',
          level: '—',
          started: '—',
          status: '—',
          grade: '—',
          badge: '—',
          certificate: '—',
        }
      }
      byCourse[course.id].certificate = c.status === 'approved' ? 'Approved' : c.status
    })
    return Object.values(byCourse)
  }, [enrollments, badges, certificates])

  if (loading) {
    return (
      <section className="transcript-loading">
        <div className="transcript-loading-skeletons">
          <Skeleton style={{ width: 220, height: 24 }} />
          <Skeleton style={{ width: 320, height: 16 }} />
          {[1, 2, 3].map((i) => (
            <div key={i} className="transcript-skeleton-row" />
          ))}
        </div>
      </section>
    )
  }

  if (error) {
    return <LoadError title="Could not load your transcript" message={error} onRetry={() => { void refresh() }} />
  }

  return (
    <div className="transcript-page">
      <section className="transcript-header">
        <div className="transcript-summary">
          <div className="transcript-stat">
            <span className="transcript-stat-value">{rows.length}</span>
            <span className="transcript-stat-label">Courses</span>
          </div>
          <div className="transcript-stat">
            <span className="transcript-stat-value">{badges.length}</span>
            <span className="transcript-stat-label">Badges</span>
          </div>
          <div className="transcript-stat">
            <span className="transcript-stat-value">{certificates.filter((c) => c.status === 'approved').length}</span>
            <span className="transcript-stat-label">Certificates</span>
          </div>
          <div className="transcript-stat">
            <span className="transcript-stat-value">{points.toLocaleString()}</span>
            <span className="transcript-stat-label">Points</span>
          </div>
        </div>
        <p className="eyebrow">TalkCyber360 Academy · Transcript</p>
        <h1>Academic transcript</h1>
        <p>Courses, grades, badges and certificates with dates. Download a PDF copy for your records.</p>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      {rows.length === 0 && (
        <EmptyState
          icon="📜"
          title="No transcript yet"
          description="Complete courses to build your academic transcript."
        />
      )}

      {rows.length > 0 && (
        <>
          <div className="transcript-table-wrap">
            <table className="transcript-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Level</th>
                  <th>Started</th>
                  <th>Status</th>
                  <th>Badge</th>
                  <th>Certificate</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.courseCode}-${row.courseName}`} className="transcript-row">
                    <td className="transcript-course">
                      <span className="transcript-course-code">{row.courseCode}</span>
                      <span className="transcript-course-name">{row.courseName}</span>
                    </td>
                    <td className="transcript-level">{row.level}</td>
                    <td className="transcript-date">{row.started}</td>
                    <td className="transcript-status">
                      <Badge variant="neutral">{row.status}</Badge>
                    </td>
                    <td className="transcript-badge">{row.badge}</td>
                    <td className="transcript-certificate">{row.certificate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="transcript-actions">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                const html = `<html><body><h1>TalkCyber360 Academy Transcript</h1><p>Generated ${new Date().toLocaleDateString()}</p></body></html>`
                const blob = new Blob([html], { type: 'text/html' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = 'talkcyber360-transcript.html'
                document.body.appendChild(a)
                a.click()
                document.body.removeChild(a)
                URL.revokeObjectURL(url)
              }}
            >
              Download PDF
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
