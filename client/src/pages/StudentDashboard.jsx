import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'

const MAX_FILE_SIZE = 10 * 1024 * 1024

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function StudentDashboard() {
  const { user, profile } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dragOverId, setDragOverId] = useState(null)

  async function loadDashboard() {
    setLoading(true)
    try {
      const [list, submissionList] = await Promise.all([
        apiFetch('/assignments'),
        apiFetch('/submissions'),
      ])
      setAssignments(list)
      setSubmissions(submissionList)
    } catch (err) {
      setError(err.message || 'Unable to load dashboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      void Promise.resolve().then(loadDashboard)
    }
  }, [user])

  const assignmentMap = useMemo(() => {
    const map = new Map()
    submissions.forEach((submission) => {
      map.set(submission.assignment_id, submission)
    })
    return map
  }, [submissions])

  async function handleUpload(assignmentId, file) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf') || file.type !== 'application/pdf') {
      setError('Only PDF files are allowed.')
      setSuccess('')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('File must be 10 MB or smaller.')
      setSuccess('')
      return
    }

    const existingSubmission = assignmentMap.get(assignmentId)
    if (existingSubmission) {
      setError('This assignment has already been submitted.')
      setSuccess('')
      return
    }

    try {
      setUploadingId(assignmentId)
      setError('')
      setSuccess('')

      const formData = new FormData()
      formData.append('assignment_id', assignmentId)
      formData.append('file', file)

      await apiFetch('/submissions', {
        method: 'POST',
        body: formData,
      })

      setSuccess('Assignment submitted successfully.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Upload failed.')
    } finally {
      setUploadingId(null)
    }
  }

  async function openPdf(submissionId) {
    try {
      const data = await apiFetch(`/submissions/${submissionId}/file-url`)
      window.open(data.url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err.message || 'Could not open PDF.')
    }
  }

  const averageGrade = useMemo(() => {
    const graded = submissions.filter((submission) => submission.status === 'graded' && submission.grade !== null)
    if (!graded.length) return 0
    const total = graded.reduce((sum, submission) => sum + Number(submission.grade), 0)
    return Math.round((total / graded.length) * 10) / 10
  }, [submissions])

  const stats = useMemo(() => {
    const total = assignments.length
    const submitted = submissions.length
    const graded = submissions.filter((submission) => submission.status === 'graded').length
    return { total, submitted, graded, average: averageGrade }
  }, [assignments, submissions, averageGrade])

  if (loading) {
    return <div className="panel"><h2>Loading your dashboard…</h2></div>
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="heading-row">
          <div>
            <p className="eyebrow">Student portal</p>
            <h1>Welcome back, {profile?.full_name || 'student'}</h1>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span>Total assignments</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="stat-card">
            <span>Submitted</span>
            <strong>{stats.submitted}</strong>
          </div>
          <div className="stat-card">
            <span>Graded</span>
            <strong>{stats.graded}</strong>
          </div>
          <div className="stat-card">
            <span>Average grade</span>
            <strong>{stats.average || 0}%</strong>
          </div>
        </div>
      </section>

      {error && <div className="notice error">{error}</div>}
      {success && <div className="notice success">{success}</div>}

      <section className="panel">
        <h2>Assignments</h2>
        <div className="list-stack">
          {assignments.length === 0 ? (
            <p className="empty-state">No assignments published yet.</p>
          ) : (
            assignments.map((assignment) => {
              const submission = assignmentMap.get(assignment.id)
              const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date() && submission?.status !== 'graded'
              const status = !submission ? 'Not submitted' : submission.status === 'pending' ? 'Pending review' : 'Graded'

              return (
                <article className={`assignment-card ${isOverdue ? 'overdue' : ''}`} key={assignment.id}>
                  <div className="assignment-header">
                    <div>
                      <h3>{assignment.title}</h3>
                      <p>{assignment.description || 'No description provided.'}</p>
                    </div>
                    <span className={`status-badge ${submission?.status || 'not-submitted'}`}>
                      {status}
                    </span>
                  </div>

                  <div className="assignment-meta">
                    <span>Due: {formatDate(assignment.due_date)}</span>
                    {assignment.courses?.course_name && (
                      <span>{assignment.courses.course_code} · {assignment.courses.course_name}</span>
                    )}
                    {isOverdue && <span className="overdue-tag">Overdue</span>}
                  </div>

                  {submission?.status === 'graded' ? (
                    <div className="grade-box">
                      <div>
                        <strong>Grade:</strong> {submission.grade}/100
                      </div>
                      <div>
                        <strong>Feedback:</strong> {submission.feedback || 'No written feedback provided.'}
                      </div>
                      <div>
                        <strong>Graded:</strong> {formatDate(submission.graded_at)}
                      </div>
                      <button type="button" className="secondary-button" onClick={() => openPdf(submission.id)}>
                        View my PDF
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`upload-box drop-zone ${dragOverId === assignment.id ? 'drag-over' : ''}`}
                      onDragEnter={(event) => {
                        event.preventDefault()
                        setDragOverId(assignment.id)
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDragLeave={() => setDragOverId(null)}
                      onDrop={(event) => {
                        event.preventDefault()
                        setDragOverId(null)
                        handleUpload(assignment.id, event.dataTransfer.files?.[0])
                      }}
                    >
                      <label className="file-input">
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (file) handleUpload(assignment.id, file)
                            event.target.value = ''
                          }}
                          disabled={uploadingId === assignment.id || !!submission}
                        />
                        <span>
                          {uploadingId === assignment.id
                            ? 'Uploading…'
                            : submission
                              ? 'Submitted'
                              : 'Upload PDF'}
                        </span>
                      </label>
                      {submission && (
                        <button type="button" className="secondary-button" onClick={() => openPdf(submission.id)}>
                          View submission
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}
