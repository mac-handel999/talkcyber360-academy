import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { supabase } from '../lib/supabase'

const statusOptions = ['all', 'pending', 'graded']

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function localDateTimeValue(value) {
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function defaultClassTimes() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return { starts_at: localDateTimeValue(start), ends_at: localDateTimeValue(end) }
}

function emptyQuizQuestion() {
  return { prompt: '', choices: ['', ''], correct_index: 0, explanation: '' }
}

export default function InstructorDashboard() {
  const { profile } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [courses, setCourses] = useState([])
  const [modules, setModules] = useState([])
  const [lessons, setLessons] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [classSessions, setClassSessions] = useState([])
  const [certificateRequests, setCertificateRequests] = useState([])
  const [recipients, setRecipients] = useState([])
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
  const [savingLesson, setSavingLesson] = useState(false)
  const [editingLessonId, setEditingLessonId] = useState(null)
  const [lessonDraft, setLessonDraft] = useState({
    course_id: '',
    module_id: '',
    title: '',
    content: '',
    resource_url: '',
    image_path: '',
    image_alt: '',
    sort_order: '0',
  })
  const [lessonImageFile, setLessonImageFile] = useState(null)
  const [moduleDraft, setModuleDraft] = useState({ course_id: '', title: '', description: '', sort_order: '0' })
  const [editingModuleId, setEditingModuleId] = useState(null)
  const [quizDraft, setQuizDraft] = useState({
    module_id: '',
    title: '',
    description: '',
    is_pop_quiz: false,
    max_attempts: '3',
    questions: [emptyQuizQuestion()],
  })
  const [savingQuiz, setSavingQuiz] = useState(false)
  const [savingModule, setSavingModule] = useState(false)
  const [classDraft, setClassDraft] = useState({ title: '', description: '', teams_url: '', ...defaultClassTimes() })
  const [savingClass, setSavingClass] = useState(false)
  const [memoDraft, setMemoDraft] = useState({ title: '', body: '' })
  const [sendingMemo, setSendingMemo] = useState(false)
  const [selectedRecipients, setSelectedRecipients] = useState([])
  const [emailSubject, setEmailSubject] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)

  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [gradeInput, setGradeInput] = useState('')
  const [feedbackInput, setFeedbackInput] = useState('')
  const [grading, setGrading] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')

  async function loadDashboard({ silent = false } = {}) {
    if (!silent) setLoading(true)
    try {
      const [assignmentList, submissionList, courseList, moduleList, lessonList, quizList, sessionList, recipientList, certificateList] = await Promise.all([
        apiFetch('/assignments'),
        apiFetch('/submissions'),
        apiFetch('/courses'),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/academy/schedule/classes'),
        apiFetch('/emails/recipients'),
        apiFetch('/academy/certificates/review'),
      ])
      const sortedSubmissions = submissionList.sort((a, b) => {
        if (a.status === b.status) return new Date(b.submitted_at) - new Date(a.submitted_at)
        return a.status === 'pending' ? -1 : 1
      })

      setAssignments(assignmentList)
      setCourses(courseList)
      setModules(moduleList)
      setLessons(lessonList)
      setQuizzes(quizList)
      setClassSessions(sessionList)
      setRecipients(recipientList)
      setCertificateRequests(certificateList)
      setSubmissions(sortedSubmissions)
    } catch (err) {
      setError(err.message || 'Unable to load submissions')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useAcademyRealtime(() => loadDashboard({ silent: true }), {
    channelName: `instructor-dashboard-${profile?.id || 'staff'}`,
    userId: profile?.id,
  })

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

  function resetLessonDraft() {
    setEditingLessonId(null)
    setLessonDraft({
      course_id: '',
      module_id: '',
      title: '',
      content: '',
      resource_url: '',
      image_path: '',
      image_alt: '',
      sort_order: '0',
    })
    setLessonImageFile(null)
  }

  function editLesson(lesson) {
    setEditingLessonId(lesson.id)
    setLessonDraft({
      course_id: lesson.course_id,
      module_id: lesson.module_id || '',
      title: lesson.title,
      content: lesson.content || '',
      resource_url: lesson.resource_url || '',
      image_path: lesson.image_path || '',
      image_alt: lesson.image_alt || '',
      sort_order: String(lesson.sort_order),
    })
    setLessonImageFile(null)
  }

  async function handleSaveModule(event) {
    event.preventDefault()
    if (!moduleDraft.course_id || !moduleDraft.title.trim()) {
      setError('Choose a course and enter a module title.')
      return
    }

    try {
      setSavingModule(true)
      setError('')
      setSuccess('')
      const payload = {
        title: moduleDraft.title.trim(),
        description: moduleDraft.description.trim(),
        sort_order: Number(moduleDraft.sort_order),
      }
      if (editingModuleId) {
        await apiFetch(`/courses/modules/${editingModuleId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetch(`/courses/${moduleDraft.course_id}/modules`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }
      setModuleDraft({ course_id: '', title: '', description: '', sort_order: '0' })
      setEditingModuleId(null)
      setSuccess(editingModuleId ? 'Module updated.' : 'Module published.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not save module.')
    } finally {
      setSavingModule(false)
    }
  }

  function editModule(module) {
    setEditingModuleId(module.id)
    setModuleDraft({
      course_id: module.course_id,
      title: module.title,
      description: module.description || '',
      sort_order: String(module.sort_order),
    })
  }

  async function deleteModule(module) {
    if (!window.confirm(`Delete "${module.title}"? Its quizzes are deleted; lessons remain in the course.`)) return
    try {
      await apiFetch(`/courses/modules/${module.id}`, { method: 'DELETE' })
      if (editingModuleId === module.id) {
        setEditingModuleId(null)
        setModuleDraft({ course_id: '', title: '', description: '', sort_order: '0' })
      }
      setSuccess('Module deleted.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not delete module.')
    }
  }

  async function handleSaveLesson(event) {
    event.preventDefault()
    const module = modules.find((item) => item.id === lessonDraft.module_id)
    if (!module || !lessonDraft.title.trim()) {
      setError('Choose a module and enter a lesson title.')
      return
    }
    if (!lessonDraft.content.trim() && !lessonDraft.resource_url.trim()) {
      setError('Add lesson text or a learning resource link.')
      return
    }

    try {
      setSavingLesson(true)
      setError('')
      setSuccess('')
      let imagePath = lessonDraft.image_path || null
      if (lessonImageFile) {
        if (lessonImageFile.size > 5 * 1024 * 1024 ||
          !['image/png', 'image/jpeg', 'image/webp'].includes(lessonImageFile.type)) {
          throw new Error('Choose a PNG, JPEG, or WebP image up to 5 MB.')
        }
        const upload = await apiFetch('/courses/media-upload-url', {
          method: 'POST',
          body: JSON.stringify({ module_id: module.id, content_type: lessonImageFile.type }),
        })
        const { error: uploadError } = await supabase.storage
          .from('course-media')
          .uploadToSignedUrl(upload.path.slice('course-media/'.length), upload.token, lessonImageFile, {
            contentType: lessonImageFile.type,
          })
        if (uploadError) throw uploadError
        imagePath = upload.path
      }
      const payload = {
        title: lessonDraft.title.trim(),
        content: lessonDraft.content.trim(),
        resource_url: lessonDraft.resource_url.trim() || null,
        module_id: module.id,
        image_path: imagePath,
        image_alt: lessonDraft.image_alt.trim() || null,
        sort_order: Number(lessonDraft.sort_order),
      }
      let saveResult
      if (editingLessonId) {
        saveResult = await apiFetch(`/courses/lessons/${editingLessonId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        saveResult = await apiFetch(`/courses/${module.course_id}/lessons`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }
      resetLessonDraft()
      setSuccess(editingLessonId ? 'Lesson updated successfully.' : 'Lesson published successfully.')
      if (saveResult.cleanup_warning) setError(saveResult.cleanup_warning)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not save lesson.')
    } finally {
      setSavingLesson(false)
    }
  }

  async function handleDeleteLesson(lesson) {
    if (!window.confirm(`Delete "${lesson.title}" and its student progress?`)) return

    try {
      setError('')
      setSuccess('')
      const result = await apiFetch(`/courses/lessons/${lesson.id}`, { method: 'DELETE' })
      if (editingLessonId === lesson.id) resetLessonDraft()
      setSuccess('Lesson deleted.')
      if (result?.cleanup_warning) setError(result.cleanup_warning)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not delete lesson.')
    }
  }

  async function handleCreateQuiz(event) {
    event.preventDefault()
    const module = modules.find((item) => item.id === quizDraft.module_id)
    if (!module || !quizDraft.title.trim()) {
      setError('Choose a module and enter a quiz title.')
      return
    }
    const questions = quizDraft.questions.map((question) => ({
      ...question,
      choices: question.choices.map((choice) => choice.trim()),
      correct_index: Number(question.correct_index),
    }))
    if (questions.some((question) => question.choices.length < 2 || question.choices.length > 6 ||
      question.choices.some((choice) => !choice) ||
      question.correct_index < 0 || question.correct_index >= question.choices.length)) {
      setError('Each quiz question needs 2–6 completed choices and a valid correct answer.')
      return
    }
    try {
      setSavingQuiz(true)
      setError('')
      setSuccess('')
      await apiFetch(`/courses/modules/${module.id}/quizzes`, {
        method: 'POST',
        body: JSON.stringify({
          title: quizDraft.title.trim(),
          description: quizDraft.description.trim(),
          is_pop_quiz: quizDraft.is_pop_quiz,
          max_attempts: Number(quizDraft.max_attempts),
          questions,
        }),
      })
      setQuizDraft({
        module_id: '',
        title: '',
        description: '',
        is_pop_quiz: false,
        max_attempts: '3',
        questions: [emptyQuizQuestion()],
      })
      setSuccess('Quiz published.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not publish quiz.')
    } finally {
      setSavingQuiz(false)
    }
  }

  async function handleDeleteQuiz(quiz) {
    if (!window.confirm(`Delete "${quiz.title}" and its attempt history?`)) return
    try {
      await apiFetch(`/courses/quizzes/${quiz.id}`, { method: 'DELETE' })
      setSuccess('Quiz deleted.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not delete quiz.')
    }
  }

  async function reviewCertificate(certificate, decision) {
    let reason
    if (decision === 'reject') {
      reason = window.prompt('Please explain what the student needs to improve:')
      if (reason === null) return
      if (!reason.trim()) {
        setError('A reason is required when returning a certificate for review.')
        return
      }
    }
    try {
      const result = await apiFetch(`/academy/certificates/${certificate.id}/${decision}`, {
        method: 'POST',
        body: JSON.stringify(decision === 'reject' ? { reason } : {}),
      })
      setCertificateRequests((current) => current.filter((item) => item.id !== certificate.id))
      setSuccess(decision === 'approve' ? 'Certificate approved and issued.' : 'Certificate returned to the student for review.')
      setError(result.email_warning || result.notification_warning || '')
    } catch (reviewError) {
      setError(reviewError.message || 'Could not review certificate.')
    }
  }

  async function handleCreateClass(event) {
    event.preventDefault()
    try {
      setSavingClass(true)
      setError('')
      setSuccess('')
      const result = await apiFetch('/academy/schedule/classes', {
        method: 'POST',
        body: JSON.stringify({
          title: classDraft.title,
          description: classDraft.description,
          teams_url: classDraft.teams_url,
          starts_at: new Date(classDraft.starts_at).toISOString(),
          ends_at: new Date(classDraft.ends_at).toISOString(),
        }),
      })
      setClassDraft({ title: '', description: '', teams_url: '', ...defaultClassTimes() })
      setSuccess('Class scheduled. Students were notified in the academy inbox and by email.')
      if (result.notification_warning) setError(result.notification_warning)
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not schedule class.')
    } finally {
      setSavingClass(false)
    }
  }

  async function handleSendMemo(event) {
    event.preventDefault()
    try {
      setSendingMemo(true)
      setError('')
      setSuccess('')
      const result = await apiFetch('/academy/announcements', {
        method: 'POST',
        body: JSON.stringify(memoDraft),
      })
      setMemoDraft({ title: '', body: '' })
      setSuccess(`Memo sent to ${result.recipients} students.`)
      if (result.notification_warning) setError(result.notification_warning)
    } catch (requestError) {
      setError(requestError.message || 'Could not send memo.')
    } finally {
      setSendingMemo(false)
    }
  }

  async function handleSendAnnouncement(event) {
    event.preventDefault()
    if (!selectedRecipients.length || !emailSubject.trim() || !emailMessage.trim()) {
      setError('Select at least one recipient and complete the subject and message.')
      return
    }

    try {
      setSendingEmail(true)
      setError('')
      setSuccess('')
      const messageHtml = emailMessage
        .replace(/[&<>"']/g, (character) => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[character])
        .replace(/\n/g, '<br>')
      const result = await apiFetch('/emails/batch', {
        method: 'POST',
        body: JSON.stringify({
          user_ids: selectedRecipients,
          subject: emailSubject.trim(),
          text: emailMessage.trim(),
          html: `<p>{{name}},</p><p>${messageHtml}</p>`,
        }),
      })
      setEmailSubject('')
      setEmailMessage('')
      setSelectedRecipients([])
      setSuccess(`Email queued for ${result.total || selectedRecipients.length} recipients. Batch: ${result.batchId}`)
    } catch (err) {
      setError(err.message || 'Could not queue the email.')
    } finally {
      setSendingEmail(false)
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
      const gradeResult = await apiFetch(`/submissions/${selectedSubmission.id}/grade`, {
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
      setError(gradeResult.notification_warning || '')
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

      <section className="panel certificate-review-panel">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Academic verification</p>
            <h2>Certificate approvals</h2>
          </div>
          <span className="self-paced-note">{certificateRequests.length} awaiting review</span>
        </div>
        {certificateRequests.length ? (
          <div className="certificate-review-list">
            {certificateRequests.map((certificate) => (
              <article className="certificate-review-item" key={certificate.id}>
                <div>
                  <strong>@{certificate.profiles.username || certificate.profiles.full_name || 'learner'}</strong>
                  <span>{certificate.courses.course_code} · {certificate.courses.course_name}</span>
                  <span>
                    Completion evidence: {certificate.completion_evidence.length} of {certificate.total_modules} modules
                    {certificate.completion_evidence.length
                      ? ` — ${certificate.completion_evidence.join(', ')}`
                      : ''}
                  </span>
                  <time dateTime={certificate.created_at}>
                    Submitted {new Date(certificate.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                  </time>
                </div>
                <div className="credential-actions">
                  <button type="button" className="primary-button" onClick={() => reviewCertificate(certificate, 'approve')}>
                    Approve and issue
                  </button>
                  <button type="button" className="ghost-button" onClick={() => reviewCertificate(certificate, 'reject')}>
                    Return for review
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : <p className="empty-state">No completed programme certificates are waiting for approval.</p>}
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

      <section className="panel module-manager">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Self-paced learning</p>
            <h2>Build course modules</h2>
          </div>
          <span className="self-paced-note">Arrange each course into sequential modules.</span>
        </div>
        <form className="form-grid" onSubmit={handleSaveModule}>
          <label>
            Course
            <select
              value={moduleDraft.course_id}
              onChange={(event) => setModuleDraft({ ...moduleDraft, course_id: event.target.value })}
              disabled={Boolean(editingModuleId)}
              required
            >
              <option value="">Select a course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.course_code} · {course.course_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Module title
            <input
              type="text"
              maxLength={200}
              value={moduleDraft.title}
              onChange={(event) => setModuleDraft({ ...moduleDraft, title: event.target.value })}
              placeholder="Module 1: Security foundations"
              required
            />
          </label>
          <label>
            Module order
            <input
              type="number"
              min="0"
              max="10000"
              step="1"
              value={moduleDraft.sort_order}
              onChange={(event) => setModuleDraft({ ...moduleDraft, sort_order: event.target.value })}
            />
          </label>
          <label className="full-width">
            Module overview
            <textarea
              value={moduleDraft.description}
              onChange={(event) => setModuleDraft({ ...moduleDraft, description: event.target.value })}
              maxLength={2000}
              rows={3}
              placeholder="Introduce the topics and learning outcomes in this module."
            />
          </label>
          <div className="lesson-form-actions full-width">
            <button type="submit" className="primary-button" disabled={savingModule || courses.length === 0}>
              {savingModule ? 'Saving…' : editingModuleId ? 'Save module changes' : 'Publish module'}
            </button>
            {editingModuleId && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setEditingModuleId(null)
                  setModuleDraft({ course_id: '', title: '', description: '', sort_order: '0' })
                }}
              >
                Cancel edit
              </button>
            )}
            {courses.length === 0 && <span>Create a course before adding lessons.</span>}
          </div>
        </form>

        <div className="managed-lessons">
          {courses.map((course) => {
            const courseModules = modules.filter((module) => module.course_id === course.id)
            return (
              <section className="managed-course" key={course.id}>
                <h3>{course.course_code} · {course.course_name}</h3>
                {courseModules.length === 0 ? (
                  <p className="empty-state">No modules published yet.</p>
                ) : (
                  courseModules.map((module, index) => (
                    <article className="managed-lesson" key={module.id}>
                      <div>
                        <span className="lesson-status">{String(index + 1).padStart(2, '0')}</span>
                        <div>
                          <h4>{module.title}</h4>
                          <p>{module.description || 'No module overview yet.'}</p>
                          <small>
                            {lessons.filter((lesson) => lesson.module_id === module.id).length} topics ·{' '}
                            {quizzes.filter((quiz) => quiz.module_id === module.id).length} quizzes
                          </small>
                        </div>
                      </div>
                      <div className="managed-lesson-actions">
                        <button type="button" className="secondary-button" onClick={() => editModule(module)}>
                          Edit
                        </button>
                        <button type="button" className="ghost-button" onClick={() => deleteModule(module)}>
                          Delete
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </section>
            )
          })}
        </div>
      </section>

      <section className="panel lesson-manager">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Topics and study materials</p>
            <h2>{editingLessonId ? 'Edit lesson topic' : 'Publish a lesson topic'}</h2>
          </div>
          <span className="self-paced-note">Text, resource links, and private course images.</span>
        </div>
        <form className="form-grid" onSubmit={handleSaveLesson}>
          <label>
            Module
            <select
              value={lessonDraft.module_id}
              disabled={Boolean(editingLessonId && lessonDraft.module_id)}
              onChange={(event) => {
                const selectedModule = modules.find((item) => item.id === event.target.value)
                setLessonDraft({
                  ...lessonDraft,
                  module_id: event.target.value,
                  course_id: selectedModule?.course_id || '',
                  image_path: selectedModule?.id === lessonDraft.module_id ? lessonDraft.image_path : '',
                })
              }}
              required
            >
              <option value="">Select a module</option>
              {modules.filter((module) => !editingLessonId || module.course_id === lessonDraft.course_id).map((module) => {
                const course = courses.find((item) => item.id === module.course_id)
                return (
                  <option key={module.id} value={module.id}>
                    {course?.course_code || 'Course'} · {module.title}
                  </option>
                )
              })}
            </select>
          </label>
          <label>
            Topic title
            <input
              type="text"
              maxLength={200}
              value={lessonDraft.title}
              onChange={(event) => setLessonDraft({ ...lessonDraft, title: event.target.value })}
              placeholder="Introduction to threat modeling"
              required
            />
          </label>
          <label>
            Topic order
            <input
              type="number"
              min="0"
              max="10000"
              step="1"
              value={lessonDraft.sort_order}
              onChange={(event) => setLessonDraft({ ...lessonDraft, sort_order: event.target.value })}
            />
          </label>
          <label>
            Learning resource URL (optional)
            <input
              type="url"
              value={lessonDraft.resource_url}
              onChange={(event) => setLessonDraft({ ...lessonDraft, resource_url: event.target.value })}
              placeholder="https://..."
            />
          </label>
          <label className="full-width">
            Lesson content / transcript
            <textarea
              value={lessonDraft.content}
              onChange={(event) => setLessonDraft({ ...lessonDraft, content: event.target.value })}
              maxLength={50000}
              rows={6}
              placeholder="Write lecture notes, a transcript, or study material for this topic."
            />
          </label>
          <label>
            Topic image (PNG, JPEG, WebP; up to 5 MB)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setLessonImageFile(event.target.files?.[0] || null)}
            />
          </label>
          <label>
            Image description (accessibility)
            <input
              type="text"
              maxLength={200}
              value={lessonDraft.image_alt}
              onChange={(event) => setLessonDraft({ ...lessonDraft, image_alt: event.target.value })}
              placeholder="Describe the image"
            />
          </label>
          <div className="lesson-form-actions full-width">
            <button type="submit" className="primary-button" disabled={savingLesson || modules.length === 0}>
              {savingLesson ? 'Saving…' : editingLessonId ? 'Save topic changes' : 'Publish topic'}
            </button>
            {editingLessonId && (
              <button type="button" className="secondary-button" onClick={resetLessonDraft}>
                Cancel edit
              </button>
            )}
            {modules.length === 0 && <span>Publish a module before adding topics.</span>}
          </div>
        </form>
        <div className="managed-lessons">
          {modules.map((module) => {
            const moduleLessons = lessons.filter((lesson) => lesson.module_id === module.id)
            if (moduleLessons.length === 0) return null
            return (
              <section className="managed-course" key={module.id}>
                <h3>{module.title}</h3>
                {moduleLessons.map((lesson, index) => (
                  <article className="managed-lesson" key={lesson.id}>
                    <div>
                      <span className="lesson-status">{String(index + 1).padStart(2, '0')}</span>
                      <div>
                        <h4>{lesson.title}</h4>
                        <p>{lesson.content || lesson.resource_url}</p>
                      </div>
                    </div>
                    <div className="managed-lesson-actions">
                      <button type="button" className="secondary-button" onClick={() => editLesson(lesson)}>
                        Edit
                      </button>
                      <button type="button" className="ghost-button" onClick={() => handleDeleteLesson(lesson)}>
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )
          })}
        </div>
      </section>

      <section className="panel quiz-manager">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Knowledge checks</p>
            <h2>Create a quiz</h2>
          </div>
          <span className="self-paced-note">Correct answers are only revealed after submission.</span>
        </div>
        <form className="form-grid" onSubmit={handleCreateQuiz}>
          <label>
            Module
            <select
              required
              value={quizDraft.module_id}
              onChange={(event) => setQuizDraft({ ...quizDraft, module_id: event.target.value })}
            >
              <option value="">Select a module</option>
              {modules.map((module) => (
                <option key={module.id} value={module.id}>{module.title}</option>
              ))}
            </select>
          </label>
          <label>
            Quiz title
            <input
              required
              maxLength={200}
              value={quizDraft.title}
              onChange={(event) => setQuizDraft({ ...quizDraft, title: event.target.value })}
              placeholder="Module 1 knowledge check"
            />
          </label>
          <label>
            Maximum attempts (1–10)
            <input
              type="number"
              min="1"
              max="10"
              value={quizDraft.max_attempts}
              onChange={(event) => setQuizDraft({ ...quizDraft, max_attempts: event.target.value })}
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={quizDraft.is_pop_quiz}
              onChange={(event) => setQuizDraft({ ...quizDraft, is_pop_quiz: event.target.checked })}
            />
            Present as a pop-up quiz
          </label>
          <label className="full-width">
            Quiz instructions
            <textarea
              rows={2}
              maxLength={2000}
              value={quizDraft.description}
              onChange={(event) => setQuizDraft({ ...quizDraft, description: event.target.value })}
              placeholder="Optional instructions for students."
            />
          </label>
          <div className="quiz-question-builder full-width">
            {quizDraft.questions.map((question, questionIndex) => (
              <fieldset className="quiz-question" key={questionIndex}>
                <legend>Question {questionIndex + 1}</legend>
                <label>
                  Prompt
                  <textarea
                    required
                    rows={2}
                    maxLength={1000}
                    value={question.prompt}
                    onChange={(event) => setQuizDraft((current) => ({
                      ...current,
                      questions: current.questions.map((item, index) => index === questionIndex
                        ? { ...item, prompt: event.target.value }
                        : item),
                    }))}
                  />
                </label>
                <div className="quiz-choice-builder">
                  {question.choices.map((choice, choiceIndex) => (
                    <label key={choiceIndex}>
                      <span>Choice {choiceIndex + 1}</span>
                      <input
                        type="text"
                        maxLength={250}
                        value={choice}
                        onChange={(event) => setQuizDraft((current) => ({
                          ...current,
                          questions: current.questions.map((item, index) => index === questionIndex
                            ? { ...item, choices: item.choices.map((value, optionIndex) => optionIndex === choiceIndex ? event.target.value : value) }
                            : item),
                        }))}
                      />
                    </label>
                  ))}
                </div>
                <div className="lesson-form-actions">
                  <label>
                    Correct choice
                    <select
                      value={question.correct_index}
                      onChange={(event) => setQuizDraft((current) => ({
                        ...current,
                        questions: current.questions.map((item, index) => index === questionIndex
                          ? { ...item, correct_index: Number(event.target.value) }
                          : item),
                      }))}
                    >
                      {question.choices.map((_, choiceIndex) => (
                        <option key={choiceIndex} value={choiceIndex}>Choice {choiceIndex + 1}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={question.choices.length >= 6}
                    onClick={() => setQuizDraft((current) => ({
                      ...current,
                      questions: current.questions.map((item, index) => index === questionIndex
                        ? { ...item, choices: [...item.choices, ''] }
                        : item),
                    }))}
                  >
                    Add choice
                  </button>
                  {question.choices.length > 2 && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => setQuizDraft((current) => ({
                        ...current,
                        questions: current.questions.map((item, index) => index === questionIndex
                          ? { ...item, choices: item.choices.slice(0, -1), correct_index: Math.min(item.correct_index, item.choices.length - 2) }
                          : item),
                      }))}
                    >
                      Remove last choice
                    </button>
                  )}
                  {quizDraft.questions.length > 1 && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => setQuizDraft((current) => ({
                        ...current,
                        questions: current.questions.filter((_, index) => index !== questionIndex),
                      }))}
                    >
                      Remove question
                    </button>
                  )}
                </div>
                <label>
                  Feedback after submission (optional)
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={question.explanation}
                    onChange={(event) => setQuizDraft((current) => ({
                      ...current,
                      questions: current.questions.map((item, index) => index === questionIndex
                        ? { ...item, explanation: event.target.value }
                        : item),
                    }))}
                  />
                </label>
              </fieldset>
            ))}
            <div className="lesson-form-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={quizDraft.questions.length >= 20}
                onClick={() => setQuizDraft((current) => ({
                  ...current,
                  questions: [...current.questions, emptyQuizQuestion()],
                }))}
              >
                Add question
              </button>
              <button type="submit" className="primary-button" disabled={savingQuiz || modules.length === 0}>
                {savingQuiz ? 'Publishing…' : 'Publish quiz'}
              </button>
            </div>
          </div>
        </form>
        <div className="managed-lessons">
          {modules.map((module) => {
            const moduleQuizzes = quizzes.filter((quiz) => quiz.module_id === module.id)
            if (moduleQuizzes.length === 0) return null
            return (
              <section className="managed-course" key={module.id}>
                <h3>{module.title}</h3>
                {moduleQuizzes.map((quiz) => (
                  <article className="managed-lesson" key={quiz.id}>
                    <div>
                      <span className="lesson-status">?</span>
                      <div>
                        <h4>{quiz.is_pop_quiz ? 'Pop-up quiz · ' : ''}{quiz.title}</h4>
                        <p>{quiz.questions.length} questions · {quiz.max_attempts} attempts per student</p>
                      </div>
                    </div>
                    <button type="button" className="ghost-button" onClick={() => handleDeleteQuiz(quiz)}>
                      Delete
                    </button>
                  </article>
                ))}
              </section>
            )
          })}
        </div>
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

      <section className="panel class-scheduler">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Live classes and academy memos</p>
            <h2>Schedule a class</h2>
          </div>
          <span className="self-paced-note">Students get an inbox notice, browser pop-up, and email reminder.</span>
        </div>
        <form className="form-grid" onSubmit={handleCreateClass}>
          <label>
            Class or memo title
            <input
              type="text"
              maxLength={200}
              required
              value={classDraft.title}
              onChange={(event) => setClassDraft({ ...classDraft, title: event.target.value })}
              placeholder="Weekly live class: network defense"
            />
          </label>
          <label>
            Microsoft Teams meeting link (optional)
            <input
              type="url"
              value={classDraft.teams_url}
              onChange={(event) => setClassDraft({ ...classDraft, teams_url: event.target.value })}
              placeholder="https://teams.microsoft.com/..."
            />
          </label>
          <label>
            Starts (your local timezone)
            <input
              type="datetime-local"
              required
              value={classDraft.starts_at}
              onChange={(event) => setClassDraft({ ...classDraft, starts_at: event.target.value })}
            />
          </label>
          <label>
            Ends (your local timezone)
            <input
              type="datetime-local"
              required
              value={classDraft.ends_at}
              onChange={(event) => setClassDraft({ ...classDraft, ends_at: event.target.value })}
            />
          </label>
          <label className="full-width">
            Class details or memo
            <textarea
              rows={3}
              maxLength={2000}
              value={classDraft.description}
              onChange={(event) => setClassDraft({ ...classDraft, description: event.target.value })}
              placeholder="Add topics, preparation instructions, or an announcement."
            />
          </label>
          <button type="submit" className="primary-button" disabled={savingClass}>
            {savingClass ? 'Scheduling…' : 'Schedule and notify students'}
          </button>
        </form>
        <div className="memo-composer">
          <h3>Send a memo without a class time</h3>
          <form className="form-grid" onSubmit={handleSendMemo}>
            <label>
              Memo title
              <input
                type="text"
                required
                maxLength={200}
                value={memoDraft.title}
                onChange={(event) => setMemoDraft({ ...memoDraft, title: event.target.value })}
              />
            </label>
            <label className="full-width">
              Message for students
              <textarea
                rows={4}
                required
                maxLength={5000}
                value={memoDraft.body}
                onChange={(event) => setMemoDraft({ ...memoDraft, body: event.target.value })}
              />
            </label>
            <button type="submit" className="secondary-button" disabled={sendingMemo}>
              {sendingMemo ? 'Sending…' : 'Send memo to students'}
            </button>
          </form>
        </div>
        <div className="managed-lessons class-session-list">
          {classSessions.map((session) => (
            <article className="managed-lesson" key={session.id}>
              <div>
                <span className="lesson-status">◷</span>
                <div>
                  <h4>{session.title}</h4>
                  <p>{new Date(session.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
              </div>
              {session.teams_url && (
                <a className="secondary-button" href={session.teams_url} target="_blank" rel="noreferrer">Teams link ↗</a>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Academy communications</p>
            <h2>Send an email</h2>
          </div>
          <span className="email-plan-note">Sendliberty Pro batch delivery</span>
        </div>
        <form className="form-grid" onSubmit={handleSendAnnouncement}>
          <fieldset className="full-width recipient-list">
            <legend>Recipients</legend>
            <div className="recipient-options">
              {recipients.map((recipient) => (
                <label className="recipient-option" key={recipient.id}>
                  <input
                    type="checkbox"
                    checked={selectedRecipients.includes(recipient.id)}
                    onChange={(event) => setSelectedRecipients((current) => event.target.checked
                      ? [...current, recipient.id]
                      : current.filter((id) => id !== recipient.id))}
                  />
                  <span>
                    {recipient.full_name || recipient.username || recipient.email}
                    <small>{recipient.role} · {recipient.email}</small>
                  </span>
                </label>
              ))}
            </div>
            <small>Select registered students or staff to receive this message.</small>
          </fieldset>
          <label className="full-width">
            Subject
            <input
              type="text"
              maxLength={998}
              value={emailSubject}
              onChange={(event) => setEmailSubject(event.target.value)}
              placeholder="A note from TalkCyber360 Academy"
            />
          </label>
          <label className="full-width">
            Message
            <textarea
              rows={5}
              maxLength={15000}
              value={emailMessage}
              onChange={(event) => setEmailMessage(event.target.value)}
              placeholder="Write a short update for your selected recipients."
            />
          </label>
          <button type="submit" className="primary-button" disabled={sendingEmail}>
            {sendingEmail ? 'Queuing email…' : `Send email${selectedRecipients.length ? ` to ${selectedRecipients.length}` : ''}`}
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
