import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { supabase } from '../lib/supabase'
import {
  Button,
  Card,
  Badge,
  Avatar,
  StatTile,
  EmptyState,
  Skeleton,
  Modal,
  Drawer,
  Tabs,
  Tab,
  TabPanel,
  Dropdown,
  DropdownItem,
} from '../components/ui'
import { profileDisplayName } from '../lib/displayName'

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
  const [coursePlans, setCoursePlans] = useState([])
  const [planDraft, setPlanDraft] = useState({ course_id: '', duration_months: '3', price_usd: '', includes_exam: false, exam_label: '' })
  const [editingPlanId, setEditingPlanId] = useState(null)
  const [savingPlan, setSavingPlan] = useState(false)
  const [approvalDraft, setApprovalDraft] = useState({ certificate: null, mode: null, reason: '' })
  const [approving, setApproving] = new Map()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [statusFilter, setStatusFilter] = useState('pending')
  const [assignmentFilter, setAssignmentFilter] = useState('all')
  const [lessonImageFile, setLessonImageFile] = useState(null)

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
      const [assignmentList, submissionList, courseList, moduleList, lessonList, quizList, planList, sessionList, recipientList, certificateList] = await Promise.all([
        apiFetch('/assignments'),
        apiFetch('/submissions'),
        apiFetch('/courses'),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/courses/plans').then(data => data || []).catch(() => []),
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
      setCoursePlans(planList)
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

  function resetPlanDraft() {
    setEditingPlanId(null)
    setPlanDraft({ course_id: '', duration_months: '3', price_usd: '', includes_exam: false, exam_label: '' })
  }

  function editPlan(plan) {
    setEditingPlanId(plan.id)
    setPlanDraft({
      course_id: plan.course_id,
      duration_months: String(plan.duration_months),
      price_usd: String(plan.price_usd),
      includes_exam: Boolean(plan.includes_exam),
      exam_label: plan.exam_label || '',
    })
  }

  async function handleSavePlan(event) {
    event.preventDefault()
    if (!planDraft.course_id || !planDraft.duration_months || !planDraft.price_usd) {
      setError('Choose a course, duration, and price.')
      return
    }
    try {
      setSavingPlan(true)
      setError('')
      setSuccess('')
      const payload = {
        duration_months: Number(planDraft.duration_months),
        price_usd: Number(planDraft.price_usd),
        includes_exam: planDraft.includes_exam,
        exam_label: planDraft.exam_label.trim() || null,
      }
      if (editingPlanId) {
        await apiFetch(`/courses/plans/${editingPlanId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetch(`/courses/${planDraft.course_id}/plans`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }
      resetPlanDraft()
      setSuccess(editingPlanId ? 'Plan updated.' : 'Plan created.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not save plan.')
    } finally {
      setSavingPlan(false)
    }
  }

  async function handleDeletePlan(plan) {
    if (!window.confirm(`Delete the ${plan.duration_months}-month plan for this course?`)) return
    try {
      await apiFetch(`/courses/plans/${plan.id}`, { method: 'DELETE' })
      if (editingPlanId === plan.id) resetPlanDraft()
      setSuccess('Plan deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not delete plan.')
    }
  }

  async function handleApproveCertificate(certificate) {
    setApproving((prev) => new Map(prev).set(certificate.id, true))
    setError('')
    try {
      await apiFetch(`/academy/certificates/${certificate.id}/approve`, { method: 'POST' })
      setSuccess('Certificate approved.')
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not approve certificate.')
    } finally {
      setApproving((prev) => {
        const next = new Map(prev)
        next.delete(certificate.id)
        return next
      })
    }
  }

  async function handleReturnCertificate(certificate, reason) {
    setApproving((prev) => new Map(prev).set(certificate.id, true))
    setError('')
    try {
      await apiFetch(`/academy/certificates/${certificate.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
      setSuccess('Certificate returned to student.')
      setApprovalDraft({ certificate: null, mode: null, reason: '' })
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not return certificate.')
    } finally {
      setApproving((prev) => {
        const next = new Map(prev)
        next.delete(certificate.id)
        return next
      })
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
      const result = await apiFetch('/academy/memos', {
        method: 'POST',
        body: JSON.stringify({
          title: memoDraft.title,
          body: memoDraft.body,
        }),
      })
      setMemoDraft({ title: '', body: '' })
      setSuccess('Memo sent to students.')
      setError(result.email_warning || result.notification_warning || '')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not send memo.')
    } finally {
      setSendingMemo(false)
    }
  }

  async function handleSendAnnouncement(event) {
    event.preventDefault()
    try {
      setSendingEmail(true)
      setError('')
      setSuccess('')
      await apiFetch('/emails/announce', {
        method: 'POST',
        body: JSON.stringify({
          recipient_ids: selectedRecipients,
          subject: emailSubject,
          message: emailMessage,
        }),
      })
      setSelectedRecipients([])
      setEmailSubject('')
      setEmailMessage('')
      setSuccess(`Email queued for ${selectedRecipients.length} recipients.`)
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.message || 'Could not send announcement.')
    } finally {
      setSendingEmail(false)
    }
  }

  async function handleCreateAssignment(event) {
    event.preventDefault()
    if (!draft.course_id || !draft.title.trim()) {
      setError('Choose a course and enter an assignment title.')
      return
    }
    try {
      setCreating(true)
      setError('')
      setSuccess('')
      await apiFetch('/assignments', {
        method: 'POST',
        body: JSON.stringify(draft),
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
      setError(err.message || 'Could not open PDF.')
    }
  }

  async function openGradingPanel(submission) {
    setSelectedSubmission(submission)
    setGradeInput(String(submission.grade ?? ''))
    setFeedbackInput(submission.feedback || '')
    setPdfUrl('')
    const { data } = await apiFetch(`/submissions/${submission.id}/file-url`)
    setPdfUrl(data.url)
  }

  async function submitGrade(event) {
    event.preventDefault()
    if (!selectedSubmission) return
    try {
      setGrading(true)
      setError('')
      await apiFetch(`/submissions/${selectedSubmission.id}/grade`, {
        method: 'POST',
        body: JSON.stringify({ grade: Number(gradeInput), feedback: feedbackInput }),
      })
      setSuccess('Grade saved.')
      setSelectedSubmission(null)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Could not save grade.')
    } finally {
      setGrading(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar />
        <p style={{ color: 'var(--text-secondary)' }}>Loading instructor portal…</p>
      </div>
    )
  }

  return (
    <div className="instructor-dashboard">
      {/* StatTiles row */}
      <section className="stat-row">
        <StatTile label="Pending submissions" value={summary.pending} trend={{ dir: 'neutral', label: 'awaiting review' }} icon="⏳" />
        <StatTile label="Graded" value={summary.graded} trend={{ dir: 'up', label: 'submissions graded' }} icon="✓" />
        <StatTile label="Students" value={summary.students} trend={{ dir: 'neutral', label: 'with submissions' }} icon="👥" />
        <StatTile label="Average grade" value={summary.average > 0 ? `${summary.average}%` : '—'} trend={{ dir: 'neutral', label: 'across submissions' }} icon="📊" />
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}
      {success && <div className="notice success" role="status">{success}</div>}

      <Tabs defaultValue="courses">
        <Tab value="courses">Courses & Modules</Tab>
        <Tab value="lessons">Lessons</Tab>
        <Tab value="quizzes">Quizzes</Tab>
        <Tab value="classes">Classes & Memos</Tab>
        <Tab value="announcements">Announcements</Tab>
        <Tab value="submissions">Submission Queue</Tab>
        <Tab value="approvals">Certificate Approvals</Tab>

        <TabPanel value="courses">
          <section className="content-grid">
            <Card hoverable className="create-course-card">
              <div className="card-header">
                <div>
                  <p className="eyebrow">Course catalog</p>
                  <h3>Create a course</h3>
                </div>
              </div>
              <form className="form-grid" onSubmit={handleCreateCourse}>
                <label>
                  Course code
                  <input
                    type="text"
                    maxLength={40}
                    required
                    value={courseDraft.course_code}
                    onChange={(e) => setCourseDraft({ ...courseDraft, course_code: e.target.value })}
                    placeholder="TC360-301"
                  />
                </label>
                <label>
                  Course name
                  <input
                    type="text"
                    maxLength={200}
                    required
                    value={courseDraft.course_name}
                    onChange={(e) => setCourseDraft({ ...courseDraft, course_name: e.target.value })}
                    placeholder="Advanced Network Security"
                  />
                </label>
                <button type="submit" className="primary-button" disabled={creatingCourse}>
                  {creatingCourse ? 'Creating…' : 'Create course'}
                </button>
              </form>
            </Card>

            <Card hoverable className="create-module-card">
              <div className="card-header">
                <div>
                  <p className="eyebrow">Course modules</p>
                  <h3>Add a module</h3>
                </div>
              </div>
              <form className="form-grid" onSubmit={handleSaveModule}>
                <label>
                  Course
                  <select
                    value={moduleDraft.course_id}
                    onChange={(e) => setModuleDraft({ ...moduleDraft, course_id: e.target.value })}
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
                  Title
                  <input
                    type="text"
                    required
                    value={moduleDraft.title}
                    onChange={(e) => setModuleDraft({ ...moduleDraft, title: e.target.value })}
                    placeholder="Network foundations"
                  />
                </label>
                <label>
                  Description
                  <input
                    type="text"
                    value={moduleDraft.description}
                    onChange={(e) => setModuleDraft({ ...moduleDraft, description: e.target.value })}
                    placeholder="Module description"
                  />
                </label>
                <label>
                  Sort order
                  <input
                    type="number"
                    value={moduleDraft.sort_order}
                    onChange={(e) => setModuleDraft({ ...moduleDraft, sort_order: e.target.value })}
                    placeholder="0"
                  />
                </label>
                <div className="lesson-form-actions">
                  {editingModuleId ? (
                    <>
                      <Button type="button" variant="ghost" size="sm" onClick={() => { setEditingModuleId(null); setModuleDraft({ course_id: '', title: '', description: '', sort_order: '0' }) }}>
                        Cancel
                      </Button>
                      <button type="submit" className="primary-button" disabled={savingModule}>
                        {savingModule ? 'Saving…' : 'Update module'}
                      </button>
                    </>
                  ) : (
                    <button type="submit" className="primary-button" disabled={savingModule}>
                      {savingModule ? 'Publishing…' : 'Publish module'}
                    </button>
                  )}
                </div>
              </form>
              <div className="managed-modules">
                {modules.map((module) => (
                  <div key={module.id} className="managed-module-item">
                    <div className="managed-module-info">
                      <div className="managed-module-title">{module.title}</div>
                      <div className="managed-module-desc">{module.description || 'No description'}</div>
                    </div>
                    <div className="managed-module-actions">
                      <Button type="button" variant="ghost" size="sm" onClick={() => editModule(module)}>
                        Edit
                      </Button>
                      <Button type="button" variant="danger" size="sm" onClick={() => deleteModule(module)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
                {modules.length === 0 && (
                  <EmptyState icon="⌘" title="No modules yet" description="Create your first module above." />
                )}
              </div>
            </Card>

            <Card hoverable className="create-course-plans-card">
              <div className="card-header">
                <div>
                  <p className="eyebrow">Pricing plans</p>
                  <h3>Manage course pricing plans</h3>
                </div>
              </div>
              <form className="form-grid" onSubmit={handleSavePlan}>
                <label>
                  Course
                  <select
                    value={planDraft.course_id}
                    onChange={(e) => setPlanDraft({ ...planDraft, course_id: e.target.value })}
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
                  Duration (months)
                  <input
                    type="number"
                    min="1"
                    required
                    value={planDraft.duration_months}
                    onChange={(e) => setPlanDraft({ ...planDraft, duration_months: e.target.value })}
                    placeholder="3"
                  />
                </label>
                <label>
                  Price (USD)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={planDraft.price_usd}
                    onChange={(e) => setPlanDraft({ ...planDraft, price_usd: e.target.value })}
                    placeholder="60"
                  />
                </label>
                <label>
                  Includes exam
                  <input
                    type="checkbox"
                    checked={planDraft.includes_exam}
                    onChange={(e) => setPlanDraft({ ...planDraft, includes_exam: e.target.checked })}
                  />
                </label>
                <label>
                  Exam label
                  <input
                    type="text"
                    value={planDraft.exam_label}
                    onChange={(e) => setPlanDraft({ ...planDraft, exam_label: e.target.value })}
                    placeholder="AWS Certified"
                  />
                </label>
                <div className="lesson-form-actions">
                  {editingPlanId ? (
                    <>
                      <Button type="button" variant="ghost" size="sm" onClick={resetPlanDraft}>
                        Cancel
                      </Button>
                      <button type="submit" className="primary-button" disabled={savingPlan}>
                        {savingPlan ? 'Saving…' : 'Update plan'}
                      </button>
                    </>
                  ) : (
                    <button type="submit" className="primary-button" disabled={savingPlan}>
                      {savingPlan ? 'Saving…' : 'Add plan'}
                    </button>
                  )}
                </div>
              </form>
              <div className="managed-modules">
                {coursePlans.map((plan) => {
                  const course = courses.find((c) => c.id === plan.course_id)
                  return (
                    <div key={plan.id} className="managed-module-item">
                      <div className="managed-module-info">
                        <div className="managed-module-title">
                          {course ? `${course.course_code} · ${course.course_name}` : plan.course_id}
                        </div>
                        <div className="managed-module-desc">
                          {plan.duration_months} months · ${Number(plan.price_usd).toLocaleString()} {plan.includes_exam ? '· Includes exam' : ''}
                        </div>
                      </div>
                      <div className="managed-module-actions">
                        <Button type="button" variant="ghost" size="sm" onClick={() => editPlan(plan)}>
                          Edit
                        </Button>
                        <Button type="button" variant="danger" size="sm" onClick={() => handleDeletePlan(plan)}>
                          Delete
                        </Button>
                      </div>
                    </div>
                  )
                })}
                {coursePlans.length === 0 && (
                  <EmptyState icon="💳" title="No pricing plans yet" description="Add a plan for each course above." />
                )}
              </div>
            </Card>
          </section>
        </TabPanel>

        <TabPanel value="lessons">
          <section className="content-grid">
            <Card hoverable className="create-lesson-card">
              <div className="card-header">
                <div>
                  <p className="eyebrow">Author content</p>
                  <h3>Create or edit a lesson</h3>
                </div>
              </div>
              <form className="lesson-form" onSubmit={handleSaveLesson}>
                <label>
                  Course
                  <select
                    value={lessonDraft.course_id}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, course_id: e.target.value })}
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
                  Module
                  <select
                    value={lessonDraft.module_id}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, module_id: e.target.value })}
                  >
                    <option value="">Select a module</option>
                    {modules.filter((m) => m.course_id === lessonDraft.course_id).map((module) => (
                      <option key={module.id} value={module.id}>
                        {module.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="full-width">
                  Title
                  <input
                    type="text"
                    required
                    value={lessonDraft.title}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
                    placeholder="Lesson title"
                  />
                </label>
                <label className="full-width">
                  Content
                  <textarea
                    rows={6}
                    value={lessonDraft.content}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, content: e.target.value })}
                    placeholder="Write lesson content here…"
                  />
                </label>
                <label className="full-width">
                  Resource URL (optional)
                  <input
                    type="url"
                    value={lessonDraft.resource_url}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, resource_url: e.target.value })}
                    placeholder="https://example.com/reference"
                  />
                </label>
                <label>
                  Image alt text
                  <input
                    type="text"
                    value={lessonDraft.image_alt}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, image_alt: e.target.value })}
                    placeholder="Image description"
                  />
                </label>
                <label>
                  Sort order
                  <input
                    type="number"
                    value={lessonDraft.sort_order}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, sort_order: e.target.value })}
                    placeholder="0"
                  />
                </label>
                <div className="lesson-form-actions">
                  {editingLessonId ? (
                    <>
                      <Button type="button" variant="ghost" size="sm" onClick={resetLessonDraft}>
                        Cancel
                      </Button>
                      <button type="submit" className="primary-button" disabled={savingLesson}>
                        {savingLesson ? 'Saving…' : 'Update lesson'}
                      </button>
                    </>
                  ) : (
                    <button type="submit" className="primary-button" disabled={savingLesson}>
                      {savingLesson ? 'Publishing…' : 'Publish lesson'}
                    </button>
                  )}
                </div>
              </form>
            </Card>
          </section>
        </TabPanel>

        <TabPanel value="quizzes">
          <section className="content-grid">
            <Card hoverable className="create-quiz-card">
              <div className="card-header">
                <div>
                  <p className="eyebrow">Assessment authoring</p>
                  <h3>Create a quiz</h3>
                </div>
              </div>
              <form className="quiz-form" onSubmit={handleCreateQuiz}>
                <label>
                  Module
                  <select
                    value={quizDraft.module_id}
                    onChange={(e) => setQuizDraft({ ...quizDraft, module_id: e.target.value })}
                  >
                    <option value="">Select a module</option>
                    {modules.map((module) => (
                      <option key={module.id} value={module.id}>
                        {module.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="full-width">
                  Title
                  <input
                    type="text"
                    required
                    value={quizDraft.title}
                    onChange={(e) => setQuizDraft({ ...quizDraft, title: e.target.value })}
                    placeholder="Module 1 checkpoint"
                  />
                </label>
                <label className="full-width">
                  Description
                  <input
                    type="text"
                    value={quizDraft.description}
                    onChange={(e) => setQuizDraft({ ...quizDraft, description: e.target.value })}
                    placeholder="Quiz description"
                  />
                </label>
                <label>
                  Max attempts
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={quizDraft.max_attempts}
                    onChange={(e) => setQuizDraft({ ...quizDraft, max_attempts: e.target.value })}
                    placeholder="3"
                  />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={quizDraft.is_pop_quiz}
                    onChange={(e) => setQuizDraft({ ...quizDraft, is_pop_quiz: e.target.checked })}
                  />
                  <span>Pop-up quiz</span>
                </label>
                <div className="quiz-questions">
                  <h4>Questions</h4>
                  {quizDraft.questions.map((question, questionIndex) => (
                    <fieldset key={question.id || questionIndex} className="quiz-question">
                      <legend>{questionIndex + 1}. Question</legend>
                      <label className="full-width">
                        Prompt
                        <input
                          type="text"
                          required
                          maxLength={1000}
                          value={question.prompt}
                          onChange={(e) => setQuizDraft((current) => ({
                            ...current,
                            questions: current.questions.map((item, index) => index === questionIndex
                              ? { ...item, prompt: e.target.value }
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
                            <option key={choiceIndex} value={choiceIndex}>
                              Choice {choiceIndex + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="lesson-form-actions">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={question.choices.length >= 6}
                          onClick={() => setQuizDraft((current) => ({
                            ...current,
                            questions: current.questions.map((item, index) => index === questionIndex
                              ? { ...item, choices: [...item.choices, ''] }
                              : item),
                          }))}
                        >
                          Add choice
                        </Button>
                        {question.choices.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setQuizDraft((current) => ({
                              ...current,
                              questions: current.questions.map((item, index) => index === questionIndex
                                ? { ...item, choices: item.choices.slice(0, -1), correct_index: Math.min(item.correct_index, item.choices.length - 2) }
                                : item),
                            }))}
                          >
                            Remove last choice
                          </Button>
                        )}
                        {quizDraft.questions.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setQuizDraft((current) => ({
                              ...current,
                              questions: current.questions.filter((_, index) => index !== questionIndex),
                            }))}
                          >
                            Remove question
                          </Button>
                        )}
                      </div>
                      <label className="full-width">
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
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={quizDraft.questions.length >= 20}
                      onClick={() => setQuizDraft((current) => ({
                        ...current,
                        questions: [...current.questions, emptyQuizQuestion()],
                      }))}
                    >
                      Add question
                    </Button>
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
                    <section key={module.id} className="managed-course">
                      <h3>{module.title}</h3>
                      {moduleQuizzes.map((quiz) => (
                        <article key={quiz.id} className="managed-lesson">
                          <div>
                            <span className="lesson-status">?</span>
                            <div>
                              <h4>{quiz.is_pop_quiz ? 'Pop-up quiz · ' : ''}{quiz.title}</h4>
                              <p>{quiz.questions.length} questions · {quiz.max_attempts} attempts per student</p>
                            </div>
                          </div>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDeleteQuiz(quiz)}>
                            Delete
                          </Button>
                        </article>
                      ))}
                    </section>
                  )
                })}
              </div>
            </Card>
          </section>
        </TabPanel>

        <TabPanel value="classes">
          <Card hoverable className="class-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Live classes</p>
                <h3>Schedule a class</h3>
              </div>
            </div>
            <form className="form-grid" onSubmit={handleCreateClass}>
              <label>
                Class or memo title
                <input
                  type="text"
                  maxLength={200}
                  required
                  value={classDraft.title}
                  onChange={(e) => setClassDraft({ ...classDraft, title: e.target.value })}
                  placeholder="Weekly live class: network defense"
                />
              </label>
              <label>
                Microsoft Teams meeting link (optional)
                <input
                  type="url"
                  value={classDraft.teams_url}
                  onChange={(e) => setClassDraft({ ...classDraft, teams_url: e.target.value })}
                  placeholder="https://teams.microsoft.com/..."
                />
              </label>
              <label>
                Starts (your local timezone)
                <input
                  type="datetime-local"
                  required
                  value={classDraft.starts_at}
                  onChange={(e) => setClassDraft({ ...classDraft, starts_at: e.target.value })}
                />
              </label>
              <label>
                Ends (your local timezone)
                <input
                  type="datetime-local"
                  required
                  value={classDraft.ends_at}
                  onChange={(e) => setClassDraft({ ...classDraft, ends_at: e.target.value })}
                />
              </label>
              <label className="full-width">
                Class details or memo
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={classDraft.description}
                  onChange={(e) => setClassDraft({ ...classDraft, description: e.target.value })}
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
                    onChange={(e) => setMemoDraft({ ...memoDraft, title: e.target.value })}
                  />
                </label>
                <label className="full-width">
                  Message for students
                  <textarea
                    rows={4}
                    required
                    maxLength={5000}
                    value={memoDraft.body}
                    onChange={(e) => setMemoDraft({ ...memoDraft, body: e.target.value })}
                  />
                </label>
                <button type="submit" className="secondary-button" disabled={sendingMemo}>
                  {sendingMemo ? 'Sending…' : 'Send memo to students'}
                </button>
              </form>
            </div>
            <div className="managed-lessons class-session-list">
              {classSessions.map((session) => (
                <article key={session.id} className="managed-lesson">
                  <div>
                    <span className="lesson-status">◷</span>
                    <div>
                      <h4>{session.title}</h4>
                      <p>{new Date(session.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
                    </div>
                  </div>
                  {session.teams_url && (
                    <a href={session.teams_url} target="_blank" rel="noreferrer" className="join-btn">Teams link ↗</a>
                  )}
                </article>
              ))}
            </div>
          </Card>
        </TabPanel>

        <TabPanel value="announcements">
          <Card hoverable className="announcement-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Academy communications</p>
                <h3>Send an email</h3>
              </div>
              <span className="email-plan-note">Sendliberty Pro batch delivery</span>
            </div>
            <form className="form-grid" onSubmit={handleSendAnnouncement}>
              <fieldset className="full-width recipient-list">
                <legend>Recipients</legend>
                <div className="recipient-options">
                  {recipients.map((recipient) => (
                    <label key={recipient.id} className="recipient-option">
                      <input
                        type="checkbox"
                        checked={selectedRecipients.includes(recipient.id)}
                        onChange={(event) => setSelectedRecipients((current) => event.target.checked
                          ? [...current, recipient.id]
                          : current.filter((id) => id !== recipient.id))}
                      />
                      <span>
                        <strong>{profileDisplayName(recipient, `Learner #${recipient.id.slice(0, 6)}`)}</strong>
                        <small>{recipient.role}</small>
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
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="A note from TalkCyber360 Academy"
                />
              </label>
              <label className="full-width">
                Message
                <textarea
                  rows={5}
                  maxLength={15000}
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  placeholder="Write a short update for your selected recipients."
                />
              </label>
              <button type="submit" className="primary-button" disabled={sendingEmail}>
                {sendingEmail ? 'Queuing email…' : `Send email${selectedRecipients.length ? ` to ${selectedRecipients.length}` : ''}`}
              </button>
            </form>
          </Card>
        </TabPanel>

        <TabPanel value="submissions">
          <Card hoverable className="submission-queue-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Submissions awaiting review</p>
                <h3>Submission queue</h3>
              </div>
              <div className="filter-row">
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  {statusOptions.map((option) => (
                    <option key={option} value={option}>
                      {option === 'all' ? 'All statuses' : option}
                    </option>
                  ))}
                </select>
                <select
                  value={assignmentFilter}
                  onChange={(e) => setAssignmentFilter(e.target.value)}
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
                            <div className="student-name">{profileDisplayName(submission.profiles, `Learner #${submission.student_id.slice(0, 6)}`)}</div>
                          </td>
                          <td>{assignment?.title || 'Unknown assignment'}</td>
                          <td>{formatDate(submission.submitted_at)}</td>
                          <td>
                            <Badge variant={submission.status === 'pending' ? 'warning' : 'success'}>
                              {submission.status === 'pending' ? 'Pending' : 'Graded'}
                            </Badge>
                          </td>
                          <td>{submission.grade ?? '—'}</td>
                          <td className="action-cell">
                            <Button type="button" variant="ghost" size="sm" onClick={() => openPdf(submission.id)}>
                              View PDF
                            </Button>
                            <Button type="button" variant="primary" size="sm" onClick={() => openGradingPanel(submission)}>
                              {submission.status === 'graded' ? 'Edit grade' : 'Grade'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabPanel>

        <TabPanel value="approvals">
          <Card hoverable className="certificate-approvals-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Certificate approvals</p>
                <h3>Pending certificate review</h3>
              </div>
              <p>{certificateRequests.length} certificate request{certificateRequests.length !== 1 ? 's' : ''} awaiting staff approval.</p>
            </div>
            {certificateRequests.length === 0 ? (
              <EmptyState icon="📜" title="No pending approvals" description="All certificate requests have been reviewed." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Course</th>
                      <th>Modules completed</th>
                      <th>Requested</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificateRequests.map((request) => {
                      const student = request.profiles || {}
                      const course = request.courses || {}
                      const isBusy = approving.has(request.id)
                      const returning = approvalDraft.mode === 'reject' && approvalDraft.certificate?.id === request.id
                      return (
                        <tr key={request.id}>
                          <td>
                            <div className="student-name">{profileDisplayName(student, `Learner #${request.student_id.slice(0, 6)}`)}</div>
                            <div className="student-meta">{student.full_name || ''}</div>
                          </td>
                          <td>{course.course_code} · {course.course_name}</td>
                          <td>
                            {request.completion_evidence?.length || 0} of {request.total_modules || 0}
                          </td>
                          <td>{formatDate(request.created_at)}</td>
                          <td className="action-cell">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => handleApproveCertificate(request)}
                              disabled={isBusy}
                            >
                              {isBusy ? 'Approving…' : 'Approve'}
                            </Button>
                            {returning ? (
                              <>
                                <textarea
                                  className="return-reason"
                                  value={approvalDraft.reason}
                                  onChange={(e) => setApprovalDraft({ ...approvalDraft, reason: e.target.value })}
                                  placeholder="Reason for return…"
                                  rows={2}
                                />
                                <div className="return-actions">
                                  <Button type="button" variant="ghost" size="sm" onClick={() => setApprovalDraft({ certificate: null, mode: null, reason: '' })}>
                                    Cancel
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() => approvalDraft.reason.trim() ? handleReturnCertificate(request, approvalDraft.reason.trim()) : null}
                                    disabled={isBusy || !approvalDraft.reason.trim()}
                                  >
                                    Return
                                  </Button>
                                </div>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setApprovalDraft({ certificate: request, mode: 'reject', reason: '' })}
                                disabled={isBusy}
                              >
                                Return with reason
                              </Button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </TabPanel>
      </Tabs>

      {selectedSubmission && (
        <Modal open={true} onOpenChange={(open) => { if (!open) setSelectedSubmission(null) }}>
          <div className="modal-header">
            <h3>Grade submission</h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedSubmission(null)}>
              Close
            </Button>
          </div>
          <div className="grading-layout">
            <div className="pdf-preview">
              {pdfUrl ? (
                <iframe src={pdfUrl} title="Submitted PDF" loading="lazy" />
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
                  onChange={(e) => setGradeInput(e.target.value)}
                />
              </label>
              <label className="full-width">
                Feedback
                <textarea
                  rows={7}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder="Comment on the submission"
                />
              </label>
              <div className="modal-actions">
                <Button type="button" variant="ghost" size="sm" onClick={() => openPdf(selectedSubmission.id)}>
                  Open PDF
                </Button>
                <button type="submit" className="primary-button" disabled={grading}>
                  {grading ? 'Saving…' : 'Save grade'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  )
}
