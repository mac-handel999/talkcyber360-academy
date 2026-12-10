import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'

const statusOptions = ['all', 'pending', 'graded']

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function InstructorDashboard() {
  const { profile } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [courses, setCourses] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [statusFilter, setStatusFilter] = useState('pending')
  const [assignmentFilter, setAssignmentFilter] = useState('all')

  const [draft, setDraft] = useState({ title: '', description: '', due_date: '', course_id: '' })
  const [courseDraft, setCourseDraft] = useState({ course_code: '', course_name: '' })
  const [creating, setCreating] = useState(false)
  const [creatingCourse, setCreatingCourse] = useState(false)

  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [gradeInput, setGradeInput] = useState('')
  const [feedbackInput, setFeedbackInput] = useState('')
  const [grading, setGrading] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')

  async function loadDashboard() {
    setLoading(true)
    try {
      const [assignmentList, submissionList] = await Promise.all([
        apiFetch('/assignments'),
        apiFetch('/submissions'),
      ])
      let courseList = []
      try {
        courseList = await apiFetch('/courses')
      } catch {
        courseList = []
      }
      const sortedSubmissions = submissionList.sort((a, b) => {
        if (a.status === b.status) return new Date(b.submitted_at) - new Date(a.submitted_at)
        return a.status === 'pending' ? -1 : 1
      })

      setAssignments(assignmentList)
      setCourses(courseList)
      setSubmissions(sortedSubmissions)
    } catch (err) {
      setError(err.message || 'Unable to load submissions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadDashboard)
  }, [])

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((submission) => {
      const matchesStatus = statusFilter === 'all' || submission.status === statusFilter
      const matchesAssignment = assignmentFilter === 'all' || submission.assignment_id === assignmentFilter
      return matchesStatus && matchesAssignment
    })
  }, [submissions, statusFilter, assignmentFilter])

  const summary = useMemo(() => {
    const gradedSubmissions = submissions.filter((submission) => submission.status === 'graded' && submission.grade !== null)
    const average = gradedSubmissions.length
      ? Math.round((gradedSubmissions.reduce((sum, submission) => sum + Number(submission.grade), 0) / gradedSubmissions.length) * 10) / 10
      : 0
    return {
      pending: submissions.filter((submission) => submission.status === 'pending').length,
      graded: submissions.filter((submission) => submission.status === 'graded').length,
      students: new Set(submissions.map((submission) => submission.student_id)).size,
      average,
    }
  }, [submissions])

  async function handleCreateCourse(event) {
    event.preventDefault()
    if (!courseDraft.course_code.trim() || !courseDraft.course_name.trim()) {
      setError('Course code and name are required.')
      return
    }
    try {
      setCreatingCourse(true)
      setError('')
      setSuccess('')
      await apiFetch('/courses', {
        method: 'POST',
        body: JSON.stringify(courseDraft),
      })
      setCourseDraft({ course_code: '', course_name: '' })
      setSuccess('Course created successfully.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to create course.')
    } finally {
      setCreatingCourse(false)
    }
  }

  async function handleCreateAssignment(event) {
    event.preventDefault()
    if (!draft.title.trim()) {
      setError('Assignment title is required.')
      return
    }

    try {
      setCreating(true)
      setError('')
      setSuccess('')
      await apiFetch('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          due_date: draft.due_date || null,
          course_id: draft.course_id || null,
        }),
      })

      setDraft({ title: '', description: '', due_date: '', course_id: '' })
      setSuccess('Assignment created successfully.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to create assignment.')
    } finally {
      setCreating(false)
    }
  }

  async function openPdf(submissionId) {
    try {
      const data = await apiFetch(`/submissions/${submissionId}/file-url`)
      window.open(data.url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err.message || 'Could not open the PDF.')
    }
  }

  async function openGradingPanel(submission) {
    setSelectedSubmission(submission)
    setGradeInput(submission.grade ?? '')
    setFeedbackInput(submission.feedback ?? '')
    setPdfUrl('')
    try {
      const data = await apiFetch(`/submissions/${submission.id}/file-url`)
      setPdfUrl(data.url)
    } catch (err) {
      setError(err.message || 'Could not load the PDF.')
    }
  }

  async function submitGrade(event) {
    event.preventDefault()
    if (!selectedSubmission) return

    const gradeValue = gradeInput === '' ? undefined : Number(gradeInput)
    if (gradeValue !== undefined && (Number.isNaN(gradeValue) || gradeValue < 0 || gradeValue > 100)) {
      setError('Grade must be a number between 0 and 100.')
      return
    }

    try {
      setGrading(true)
      setError('')
      setSuccess('')
      await apiFetch(`/submissions/${selectedSubmission.id}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          grade: gradeValue,
          feedback: feedbackInput,
        }),
      })

      setSelectedSubmission(null)
      setGradeInput('')
      setFeedbackInput('')
      setSuccess('Submission graded successfully.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to grade submission.')
    } finally {
      setGrading(false)
    }
  }

  if (loading) {
    return <div className="panel"><h2>Loading instructor dashboard…</h2></div>
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="heading-row">
          <div>
            <p className="eyebrow">Instructor portal</p>
            <h1>Welcome, {profile?.full_name || 'Instructor'}</h1>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span>Pending</span>
            <strong>{summary.pending}</strong>
          </div>
          <div className="stat-card">
            <span>Graded</span>
            <strong>{summary.graded}</strong>
          </div>
          <div className="stat-card">
            <span>Students</span>
            <strong>{summary.students}</strong>
          </div>
          <div className="stat-card">
            <span>Average grade</span>
            <strong>{summary.average || 0}%</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Create course</h2>
        <form className="form-grid" onSubmit={handleCreateCourse}>
          <label>
            Course code
            <input
              type="text"
              value={courseDraft.course_code}
              onChange={(event) => setCourseDraft({ ...courseDraft, course_code: event.target.value })}
              placeholder="TC360-101"
            />
          </label>
          <label>
            Course name
            <input
              type="text"
              value={courseDraft.course_name}
              onChange={(event) => setCourseDraft({ ...courseDraft, course_name: event.target.value })}
              placeholder="Cybersecurity Foundations"
            />
          </label>
          <button type="submit" className="primary-button" disabled={creatingCourse}>
            {creatingCourse ? 'Creating…' : 'Create course'}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Create assignment</h2>
        <form className="form-grid" onSubmit={handleCreateAssignment}>
          <label>
            Course
            <select
              value={draft.course_id}
              onChange={(event) => setDraft({ ...draft, course_id: event.target.value })}
            >
              <option value="">No course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.course_code} · {course.course_name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Title
            <input
              type="text"
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="Module 4 case study"
            />
          </label>

          <label>
            Due date
            <input
              type="date"
              value={draft.due_date}
              onChange={(event) => setDraft({ ...draft, due_date: event.target.value })}
            />
          </label>

          <label className="full-width">
            Description
            <textarea
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              rows={4}
              placeholder="Describe the assignment objective and requirements"
            />
          </label>

          <button type="submit" className="primary-button" disabled={creating}>
            {creating ? 'Creating…' : 'Create assignment'}
          </button>
        </form>
      </section>

      {error && <div className="notice error">{error}</div>}
      {success && <div className="notice success">{success}</div>}

      <section className="panel">
        <div className="heading-row compact-row">
          <h2>Submission queue</h2>
          <div className="filter-row">
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option === 'all' ? 'All statuses' : option}
                </option>
              ))}
            </select>

            <select
              value={assignmentFilter}
              onChange={(event) => setAssignmentFilter(event.target.value)}
            >
              <option value="all">All assignments</option>
              {assignments.map((assignment) => (
                <option key={assignment.id} value={assignment.id}>
                  {assignment.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Assignment</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Grade</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-state cell-empty">No submissions match this filter.</td>
                </tr>
              ) : (
                filteredSubmissions.map((submission) => {
                  const assignment = assignments.find((item) => item.id === submission.assignment_id)
                  return (
                    <tr key={submission.id}>
                      <td>
                        <div className="student-name">{submission.profiles?.full_name || 'Unknown student'}</div>
                        <small>{submission.profiles?.email || 'No email'}</small>
                      </td>
                      <td>{assignment?.title || 'Unknown assignment'}</td>
                      <td>{formatDate(submission.submitted_at)}</td>
                      <td>
                        <span className={`status-badge ${submission.status}`}>
                          {submission.status === 'pending' ? 'Pending' : 'Graded'}
                        </span>
                      </td>
                      <td>{submission.grade ?? '—'}</td>
                      <td className="action-cell">
                        <button type="button" className="secondary-button" onClick={() => openPdf(submission.id)}>
                          View PDF
                        </button>
                        <button type="button" className="primary-button" onClick={() => openGradingPanel(submission)}>
                          {submission.status === 'graded' ? 'Edit grade' : 'Grade'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedSubmission && (
        <div className="modal-overlay" onClick={() => setSelectedSubmission(null)}>
          <div className="modal-panel grading-modal" onClick={(event) => event.stopPropagation()}>
            <div className="heading-row compact-row">
              <h3>Grade submission</h3>
              <button type="button" className="ghost-button" onClick={() => setSelectedSubmission(null)}>
                Close
              </button>
            </div>

            <div className="grading-layout">
              <div className="pdf-preview">
                {pdfUrl ? (
                  <iframe
                    src={pdfUrl}
                    title="Submitted PDF"
                    loading="lazy"
                  />
                ) : (
                  <p className="empty-state">Loading PDF preview…</p>
                )}
              </div>

              <form className="form-grid modal-form" onSubmit={submitGrade}>
                <label className="full-width">
                  Grade (0-100)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={gradeInput}
                    onChange={(event) => setGradeInput(event.target.value)}
                  />
                </label>

                <label className="full-width">
                  Feedback
                  <textarea
                    rows={7}
                    value={feedbackInput}
                    onChange={(event) => setFeedbackInput(event.target.value)}
                    placeholder="Comment on the submission"
                  />
                </label>

                <div className="modal-actions">
                  <button type="button" className="secondary-button" onClick={() => openPdf(selectedSubmission.id)}>
                    Open PDF
                  </button>
                  <button type="submit" className="primary-button" disabled={grading}>
                    {grading ? 'Saving…' : 'Save grade'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
