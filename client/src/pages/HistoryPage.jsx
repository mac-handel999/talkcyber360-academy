import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { Badge, EmptyState, Skeleton } from '../components/ui'
import LoadError from '../components/LoadError'

const STATUS_LABEL = {
  active: 'Active',
  pending_payment: 'Pending payment',
  expired: 'Expired',
  cancelled: 'Cancelled',
}

const STATUS_VARIANT = {
  active: 'success',
  pending_payment: 'warning',
  expired: 'danger',
  cancelled: 'danger',
}

export default function HistoryPage() {
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch('/enrollments/mine')
      setEnrollments(data || [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load your learning history.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  if (loading) {
    return (
      <section className="history-loading">
        <div className="history-loading-skeletons">
          <Skeleton style={{ width: 220, height: 24 }} />
          <Skeleton style={{ width: 320, height: 16 }} />
          {[1, 2, 3].map((i) => (
            <div key={i} className="history-skeleton-row" />
          ))}
        </div>
      </section>
    )
  }

  if (error) {
    return <LoadError title="Could not load your history" message={error} onRetry={() => { void refresh() }} />
  }

  return (
    <div className="history-page">
      <section className="history-header">
        <p className="eyebrow">TalkCyber360 Academy · Learning History</p>
        <h1>Learning history</h1>
        <p>Courses you've started or completed, with enrolment dates, plans and status.</p>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      {enrollments.length === 0 && (
        <EmptyState
          icon="📖"
          title="No learning history yet"
          description="Enrol in a course to see your learning history here."
        />
      )}

      {enrollments.length > 0 && (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Started</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enrollment) => {
                const course = enrollment.courses || {}
                const plan = enrollment.course_plans || {}
                const status = enrollment.status || 'pending_payment'
                const started = enrollment.starts_at
                  ? new Date(enrollment.starts_at).toLocaleDateString(undefined, { dateStyle: 'medium' })
                  : '—'
                const expires = enrollment.expires_at
                  ? new Date(enrollment.expires_at).toLocaleDateString(undefined, { dateStyle: 'medium' })
                  : '—'
                const planLabel = plan.duration_months
                  ? `${plan.duration_months} month${plan.duration_months !== 1 ? 's' : ''} plan`
                  : 'Free access'
                return (
                  <tr key={enrollment.id} className="history-row">
                    <td className="history-course">
                      <div className="history-course-info">
                        <span className="history-course-code">{course.course_code || '—'}</span>
                        <span className="history-course-name">{course.course_name || 'Course'}</span>
                      </div>
                    </td>
                    <td className="history-date">{started}</td>
                    <td className="history-plan">{planLabel}</td>
                    <td className="history-status">
                      <Badge variant={STATUS_VARIANT[status] || 'neutral'}>{STATUS_LABEL[status] || status}</Badge>
                    </td>
                    <td className="history-progress">
                      {status === 'active' ? `Access until ${expires}` : `Status: ${STATUS_LABEL[status]}`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
