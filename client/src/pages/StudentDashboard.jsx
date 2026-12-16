import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import { useNavigate } from 'react-router-dom'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { supabase } from '../lib/supabase'
import {
  Button,
  Card,
  Badge,
  ProgressBar,
  EmptyState,
  Skeleton,
  StatTile,
  Modal,
  Tabs,
  Tab,
} from '../components/ui'
import { userAvatarColor, userInitials } from '../lib/avatar'
import { profileDisplayName } from '../lib/displayName'
import LoadError from '../components/LoadError'
import SocialLinks from '../components/SocialLinks'
import { CONTACT } from '../config/contact'
import { isFreeCourse } from '../config/pricing'

const MAX_FILE_SIZE = 10 * 1024 * 1024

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

function defaultStudyTimes() {
  const start = new Date(Date.now() + 60 * 60 * 1000)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return { starts_at: localDateTimeValue(start), ends_at: localDateTimeValue(end) }
}

export default function StudentDashboard() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const [awards, setAwards] = useState({ badges: [], certificates: [], points: 0 })
  const [courses, setCourses] = useState([])
  const [modules, setModules] = useState([])
  const [lessons, setLessons] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [studySchedule, setStudySchedule] = useState([])
  const [classSessions, setClassSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState(null)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [submittingQuizId, setSubmittingQuizId] = useState(null)
  const [popupQuizId, setPopupQuizId] = useState(null)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizResults, setQuizResults] = useState({})
  const [studyDraft, setStudyDraft] = useState({ title: '', notes: '', ...defaultStudyTimes() })
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [success, setSuccess] = useState('')
  const [addStudyOpen, setAddStudyOpen] = useState(false)
  const [railStudyOpen, setRailStudyOpen] = useState(false)
  const [dismissedCompletion, setDismissedCompletion] = useState(false)
  const [viewMode, setViewMode] = useState('grid')
  const [activeTab, setActiveTab] = useState('in-progress')
  const [searchQuery, setSearchQuery] = useState('')
  const [trackFilter, setTrackFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [backToTopVisible, setBackToTopVisible] = useState(false)

  const refreshAwards = useCallback(async () => {
    try {
      await apiFetch('/academy/awards/evaluate', { method: 'POST' })
      setAwards(await apiFetch('/academy/awards/mine'))
    } catch (awardError) {
      console.error('Could not refresh course awards.', awardError)
      setError('Your learning was saved, but award status could not be refreshed.')
    }
  }, [])

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const [courseList, moduleList, lessonList, quizList, list, submissionList, studyPlan, sessions, enrollmentList] = await Promise.all([
        apiFetch('/courses'),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/assignments'),
        apiFetch('/submissions'),
        apiFetch('/academy/schedule/mine'),
        apiFetch('/academy/schedule/classes'),
        apiFetch('/enrollments/mine').catch(() => []),
      ])
      setCourses(courseList)
      setModules(moduleList)
      setLessons(lessonList)
      setQuizzes(quizList)
      setAssignments(list)
      setSubmissions(submissionList)
      setStudySchedule(studyPlan)
      setClassSessions(sessions)
      setEnrollments(enrollmentList || [])
      setLoadError('')
      await refreshAwards()
    } catch (err) {
      if (silent) {
        setError(err.message || 'Unable to refresh dashboard data.')
      } else {
        setLoadError(err.message || 'Unable to load dashboard')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [refreshAwards])

  useAcademyRealtime(() => loadDashboard({ silent: true }), {
    channelName: `student-dashboard-${user?.id || 'anonymous'}`,
    userId: user?.id,
    includePrivateSchedule: true,
  })

  useEffect(() => {
    if (user) {
      void Promise.resolve().then(loadDashboard)
      apiFetch('/academy/activity/heartbeat', { method: 'POST' }).catch((activityError) => {
        console.error('Could not record learning activity.', activityError)
      })
    }
  }, [user, loadDashboard])

  useEffect(() => {
    const onScroll = () => setBackToTopVisible(window.scrollY > 300)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const assignmentMap = useMemo(() => {
    const map = new Map()
    submissions.forEach((submission) => {
      map.set(submission.assignment_id, submission)
    })
    return map
  }, [submissions])

  // Derived stats

  const courseProgress = useCallback((courseId) => {
    const courseLessons = lessons.filter((l) => l.course_id === courseId)
    if (!courseLessons.length) return 0
    const done = courseLessons.filter((l) => l.completed_at).length
    return Math.round((done / courseLessons.length) * 100)
  }, [lessons])

  // Build learnable items (courses + modules + quizzes) so Type filter works
  const learnableItems = useMemo(() => {
    const items = []
    const enrollmentByCourse = new Map()
    enrollments.forEach((e) => enrollmentByCourse.set(e.course_id, e))

    courses.forEach((course) => {
      const pct = courseProgress(course.id)
      if (pct > 0 && pct < 100) {
        items.push({ kind: 'Course', item: course, progress: pct, enrollment: enrollmentByCourse.get(course.id) })
      }
    })
    modules.forEach((module) => {
      const moduleLessons = lessons.filter((l) => l.module_id === module.id)
      const done = moduleLessons.filter((l) => l.completed_at).length
      const pct = moduleLessons.length ? Math.round((done / moduleLessons.length) * 100) : 0
      if (pct > 0 && pct < 100) {
        items.push({ kind: 'Module', item: module, progress: pct, courseId: module.course_id })
      }
    })
    quizzes.forEach((quiz) => {
      const attemptsUsed = quiz.attempts ? quiz.attempts.length : 0
      const best = attemptsUsed > 0 ? Math.max(...quiz.attempts.map((a) => a.score || 0)) : 0
      if (attemptsUsed > 0 && best < 70) {
        items.push({ kind: 'Quiz', item: quiz, progress: best, courseId: quiz.course_id })
      }
    })
    return items
  }, [courses, modules, lessons, quizzes, enrollments, courseProgress])

  const filterOptions = useMemo(() => {
    const tracks = new Set()
    learnableItems.forEach((it) => {
      const c = it.kind === 'Course' ? it.item : courses.find((c) => c.id === it.courseId)
      if (c?.level) tracks.add(c.level)
    })
    return [...tracks]
  }, [learnableItems, courses])

  const filteredItems = useMemo(() => {
    return learnableItems.filter((it) => {
      const q = searchQuery.toLowerCase()
      const title = (it.item.title || it.item.course_name || '').toLowerCase()
      if (q && !title.includes(q)) return false
      if (trackFilter !== 'all') {
        const c = it.kind === 'Course' ? it.item : courses.find((c) => c.id === it.courseId)
        if (c?.level !== trackFilter) return false
      }
      if (typeFilter !== 'all' && it.kind !== typeFilter) return false
      return true
    })
  }, [learnableItems, searchQuery, trackFilter, typeFilter, courses])

  const completedCourses = useMemo(() => {
    return courses.filter((c) => courseProgress(c.id) === 100 && lessons.filter((l) => l.course_id === c.id).length > 0)
  }, [courses, lessons, courseProgress])

  // Profile completion
  const requiredFields = ['full_name', 'student_reg_no']
  const presentFields = requiredFields.filter((f) => profile?.[f])
  const completionPct = requiredFields.length ? Math.round((presentFields.length / requiredFields.length) * 100) : 100
  const showCompletionCard = completionPct < 100 && !dismissedCompletion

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
      const upload = await apiFetch('/submissions/upload-url', {
        method: 'POST',
        body: JSON.stringify({ assignment_id: assignmentId, filename: file.name }),
      })
      const { error: uploadError } = await supabase.storage
        .from('assignments')
        .uploadToSignedUrl(upload.path, upload.token, file, { contentType: 'application/pdf' })
      if (uploadError) throw uploadError
      const submission = await apiFetch('/submissions/confirm', {
        method: 'POST',
        body: JSON.stringify({ assignment_id: assignmentId, file_path: upload.path }),
      })
      setSuccess('Assignment submitted successfully.')
      if (submission.notification_warning) setError(submission.notification_warning)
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

  async function createStudyPlan(event) {
    event.preventDefault()
    setSavingSchedule(true)
    setError('')
    try {
      const item = await apiFetch('/academy/schedule/mine', {
        method: 'POST',
        body: JSON.stringify({
          title: studyDraft.title,
          notes: studyDraft.notes,
          starts_at: new Date(studyDraft.starts_at).toISOString(),
          ends_at: new Date(studyDraft.ends_at).toISOString(),
        }),
      })
      setStudySchedule((current) => [...current, item].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)))
      setStudyDraft({ title: '', notes: '', ...defaultStudyTimes() })
      setAddStudyOpen(false)
      setRailStudyOpen(false)
    } catch (scheduleError) {
      setError(scheduleError.message || 'Could not save your private study plan.')
    } finally {
      setSavingSchedule(false)
    }
  }

  async function deleteStudyPlan(id) {
    try {
      await apiFetch(`/academy/schedule/mine/${id}`, { method: 'DELETE' })
      setStudySchedule((current) => current.filter((item) => item.id !== id))
    } catch (scheduleError) {
      setError(scheduleError.message || 'Could not remove your study plan.')
    }
  }

  async function submitQuiz(quiz) {
    const answers = quizAnswers[quiz.id] || {}
    if (quiz.questions.some((question) => answers[question.id] === undefined)) {
      setError('Answer every question before submitting the quiz.')
      return
    }
    setSubmittingQuizId(quiz.id)
    setError('')
    try {
      const result = await apiFetch(`/courses/quizzes/${quiz.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({
          answers: quiz.questions.map((question) => ({
            question_id: question.id,
            choice_index: answers[question.id],
          })),
        }),
      })
      setQuizResults((current) => ({ ...current, [quiz.id]: result }))
      setQuizzes((current) => current.map((item) => item.id === quiz.id
        ? { ...item, attempts: [...item.attempts, result] }
        : item))
      await refreshAwards()
      apiFetch('/academy/activity/heartbeat', { method: 'POST' }).catch(() => {})
    } catch (quizError) {
      setError(quizError.message || 'Could not submit the quiz.')
    } finally {
      setSubmittingQuizId(null)
    }
  }

  async function handleUnenroll(enrollmentId) {
    if (!window.confirm('Unenroll from this course? Your progress will be retained but access will be removed.')) return
    try {
      await apiFetch(`/enrollments/${enrollmentId}/cancel`, { method: 'POST' })
      setEnrollments((current) => current.filter((e) => e.id !== enrollmentId))
      setSuccess('Unenrolled from the course.')
    } catch (err) {
      setError(err.message || 'Could not unenroll.')
    }
  }

  // 7-day activity bars
  const activityBars = useMemo(() => {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const day = new Date()
      day.setHours(0, 0, 0, 0)
      day.setDate(day.getDate() - i)
      const dayStr = day.toISOString().slice(0, 10)
      const lessonCount = lessons.filter(l => l.completed_at && l.completed_at.startsWith(dayStr)).length
      const subCount = submissions.filter(s => s.submitted_at && s.submitted_at.startsWith(dayStr)).length
      days.push({ day: dayStr, label: day.toLocaleDateString(undefined, { weekday: 'short' }), value: lessonCount + subCount })
    }
    const max = Math.max(...days.map(d => d.value), 1)
    return days.map(d => ({ day: d.day, label: d.label, value: d.value, pct: Math.round((d.value / max) * 100) }))
  }, [lessons, submissions])

  const upcomingSessions = useMemo(() => {
    return [...classSessions].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).slice(0, 4)
  }, [classSessions])

  const itemLabel = (it) => it.kind === 'Course' ? it.item.course_name : it.item.title
  const itemCourse = (it) => {
    if (it.kind === 'Course') return it.item
    return courses.find((c) => c.id === it.courseId)
  }
  const itemTypeLabel = (kind) => kind === 'Course' ? 'Course | Self-paced' : kind === 'Module' ? 'Module | Self-paced' : 'Quiz | Assessment'

  if (loading) {
    return (
      <div className="dashboard-loading" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '70vh', gap: 16 }}>
        <Skeleton circle avatar style={{ width: 48, height: 48 }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading your portal…</p>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <Skeleton text style={{ width: 200 }} />
          <Skeleton text style={{ width: 120 }} />
          <Skeleton text style={{ width: 160 }} />
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <LoadError title="Could not load your dashboard" message={loadError} onRetry={() => { void loadDashboard() }} />
    )
  }

  const displayName = profileDisplayName(profile)
  const firstName = displayName.split(' ')[0]
  const avatarColor = userAvatarColor(displayName)
  const initials = userInitials(displayName)

  return (
    <div className="dashboard-page" ref={scrollRef}>
      {/* Back-to-top */}
      {backToTopVisible && (
        <button
          type="button"
          className="back-to-top"
          onClick={scrollToTop}
          aria-label="Back to top"
        >
          ↑
        </button>
      )}

      {/* Welcome row */}
      <section className="welcome-row">
        <div className="welcome-greeting">
          <h1>Welcome back, {firstName}</h1>
          <p>Here's what's happening in your academy today.</p>
        </div>
        <div className="welcome-stats">
          <StatTile label="Streak" value={`${awards.badges.length} days`} trend={{ dir: 'up', label: 'Keep it going!' }} icon="🔥" />
          <StatTile label="Total points" value={awards.points.toLocaleString()} trend={{ dir: 'up', label: 'vs last week' }} icon="✦" />
        </div>
      </section>

      {/* Profile completion card */}
      {showCompletionCard && (
        <Card raised hoverable className="completion-card">
          <div className="completion-body">
            <div className="completion-header">
              <span className="completion-icon">✏️</span>
              <div>
                <p className="completion-eyebrow">Complete your profile</p>
                <h3>Finish setup to get the most out of your portal</h3>
              </div>
            </div>
            <ProgressBar value={completionPct} label={`${completionPct}% complete`} striped />
            <div className="completion-missing">
              {requiredFields.filter((f) => !profile?.[f]).map((f) => (
                <span key={f} className="missing-chip">{f.replace(/_/g, ' ')}</span>
              ))}
            </div>
            <div className="completion-actions">
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
                Update profile
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setDismissedCompletion(true)}>
                Dismiss for now
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Error / success notices */}
      {error && <div className="notice error" role="alert">{error}</div>}
      {success && <div className="notice success" role="status">{success}</div>}

      {/* Main two-column layout: learnable items + right rail */}
      <div className="my-learning-grid">
        <div className="ml-main">
          {/* In progress section */}
          <section className="ml-section">
            <div className="ml-section-header">
              <div>
                <p className="ml-eyebrow">In progress</p>
                <h2>Pick up where you left off</h2>
              </div>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="ml-tabs">
                <Tab value="in-progress">In progress</Tab>
                <Tab value="completed">Completed</Tab>
                <Tab value="saved">Saved</Tab>
              </Tabs>
            </div>

            <div className="ml-toolbar">
              <div className="ml-search">
                <input
                  type="search"
                  placeholder="Search courses, modules, quizzes…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ml-search-input"
                  spellCheck={false}
                />
              </div>
              <div className="ml-filters">
                <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} className="ml-filter-select" aria-label="Track filter">
                  <option value="all">Track</option>
                  {filterOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="ml-filter-select" aria-label="Type filter">
                  <option value="all">Type</option>
                  <option value="Course">Course</option>
                  <option value="Module">Module</option>
                  <option value="Quiz">Quiz</option>
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
                  aria-label={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
                >
                  {viewMode === 'grid' ? 'List' : 'Grid'}
                </Button>
              </div>
            </div>

            <div className={`ml-items ${viewMode === 'grid' ? 'ml-items-grid' : 'ml-items-list'}`}>
              {activeTab === 'in-progress' ? (
                filteredItems.length > 0 ? filteredItems.map((it) => {
                  const course = itemCourse(it)
                  const isFree = isFreeCourse(course.course_code)
                  const pct = it.progress
                  return (
                    <Card key={`${it.kind}-${it.item.id}`} hoverable className={`ml-item-card ml-item-${it.kind.toLowerCase()}`}>
                      <div className="ml-item-media">
                        {course?.thumbnail_url && (
                          <img src={course.thumbnail_url} alt={itemLabel(it)} className="ml-item-thumb" />
                        )}
                        <div className="ml-item-overlay">
                          <Button type="button" variant="primary" size="sm" onClick={() => {
                            if (it.kind === 'Quiz') setPopupQuizId(it.item.id)
                            else navigate(`/courses/${course.id}`)
                          }}>
                            {it.kind === 'Quiz' ? 'Open quiz' : 'Continue'}
                          </Button>
                        </div>
                        <div className="ml-item-badges">
                          <Badge variant="neutral">{itemTypeLabel(it.kind)}</Badge>
                          <Badge variant={isFree ? 'success' : 'info'}>{isFree ? 'Free' : 'Paid'}</Badge>
                          <Badge variant="neutral">TalkCyber360</Badge>
                        </div>
                        <div className="ml-item-level">{course?.level || 'Beginner'}</div>
                      </div>
                      <div className="ml-item-body">
                        <div className="ml-item-head">
                          <h4 className="ml-item-title">{itemLabel(it)}</h4>
                          <div className="ml-item-progress-pct">{pct}% complete</div>
                        </div>
                        <p className="ml-item-blurb">
                          {course?.description ? course.description.slice(0, 120) : `Continue your ${it.kind.toLowerCase()}.`}
                          {course?.description && course.description.length > 120 ? '…' : ''}
                        </p>
                        <div className="ml-item-progress">
                          <ProgressBar value={pct} label={`${pct}% complete`} />
                        </div>
                      </div>
                      <div className="ml-item-footer">
                        <Button variant="primary" size="sm" fullWidth onClick={() => {
                          if (it.kind === 'Quiz') setPopupQuizId(it.item.id)
                          else navigate(`/courses/${course.id}`)
                        }}>
                          Continue
                        </Button>
                        <div className="ml-kebab-wrap">
                          <button
                            type="button"
                            className="ml-kebab ml-kebab--active"
                            aria-label="More options"
                            onClick={(e) => { e.stopPropagation(); navigate(`/courses/${course.id}`) }}
                            title="View details"
                          >
                            ⋮
                          </button>
                          {it.enrollment?.id && (
                            <button
                              type="button"
                              className="ml-kebab ml-kebab--danger"
                              aria-label="Unenroll"
                              onClick={(e) => { e.stopPropagation(); void handleUnenroll(it.enrollment.id) }}
                              title="Unenroll from this course"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    </Card>
                  )
                }) : (
                  <EmptyState icon="◈" title="Nothing in progress" description="Start a course from the catalogue to continue your learning here." action={<SocialLinks variant="buttons" scope="academy" channels={['whatsappCommunity']} />} />
                )
              ) : activeTab === 'completed' ? (
                completedCourses.length > 0 ? (
                  <div className="ml-items-list">
                    {completedCourses.map((course) => (
                      <div key={course.id} className="ml-completed-item">
                        <div>
                          <h4>{course.course_name}</h4>
                          <p className="ml-completed-meta">{course.course_code} · 100% complete</p>
                        </div>
                        <Badge variant="success">Completed</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon="✦" title="No completed courses" description="Complete a course to see it here." />
                )
              ) : (
                <EmptyState icon="🔖" title="No saved courses" description="Saved courses will appear here." />
              )}
            </div>
          </section>

          {/* Assignments (existing feature) */}
          <section className="ml-section">
            <div className="ml-section-header">
              <div>
                <p className="ml-eyebrow">Assignments</p>
                <h2>Assignments & submissions</h2>
              </div>
            </div>
            <div className="ml-assignments">
              {assignments.length === 0 ? (
                <EmptyState icon="📄" title="No assignments" description="Assignments will appear here when published." />
              ) : (
                assignments.map((assignment) => {
                  const submission = assignmentMap.get(assignment.id)
                  const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date() && submission?.status !== 'graded'
                  const status = !submission ? 'Not submitted' : submission.status === 'pending' ? 'Pending review' : 'Graded'
                  return (
                    <article key={assignment.id} className={`ml-assignment-card ${isOverdue ? 'overdue' : ''}`}>
                      <div className="ml-assignment-header">
                        <div>
                          <h3>{assignment.title}</h3>
                          <p>{assignment.description || 'No description provided.'}</p>
                        </div>
                        <Badge variant={isOverdue ? 'danger' : submission?.status === 'graded' ? 'success' : 'warning'}>
                          {status}
                        </Badge>
                      </div>
                      <div className="ml-assignment-meta">
                        <span>Due: {formatDate(assignment.due_date)}</span>
                        {assignment.courses?.course_name && <span>{assignment.courses.course_code} · {assignment.courses.course_name}</span>}
                        {isOverdue && <span className="overdue-chip">Overdue</span>}
                      </div>
                      {submission?.status === 'graded' ? (
                        <div className="ml-grade-box">
                          <div><strong>Grade:</strong> {submission.grade}/100</div>
                          <div><strong>Feedback:</strong> {submission.feedback || 'No written feedback provided.'}</div>
                          <div><strong>Graded:</strong> {formatDate(submission.graded_at)}</div>
                          <Button type="button" variant="ghost" size="sm" onClick={() => openPdf(submission.id)}>
                            View my PDF
                          </Button>
                        </div>
                      ) : (
                        <div className="ml-upload-box drop-zone" onDrop={(event) => {
                          event.preventDefault()
                          handleUpload(assignment.id, event.dataTransfer.files?.[0])
                        }} onDragOver={(e) => e.preventDefault()}>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(event) => {
                              const file = event.target.files?.[0]
                              if (file) handleUpload(assignment.id, file)
                              event.target.value = ''
                            }}
                            disabled={uploadingId === assignment.id || !!submission}
                            className="visually-hidden-file-input"
                          />
                          <label className="file-input-label">
                            {uploadingId === assignment.id ? 'Uploading…' : submission ? 'Submitted' : 'Upload PDF'}
                          </label>
                          {submission && (
                            <Button type="button" variant="ghost" size="sm" onClick={() => openPdf(submission.id)}>
                              View submission
                            </Button>
                          )}
                        </div>
                      )}
                    </article>
                  )
                })
              )}
            </div>
          </section>

          {/* Activity heatmap */}
          <section className="ml-section activity-section">
            <div className="ml-section-header">
              <div>
                <p className="ml-eyebrow">Activity</p>
                <h2>Last 7 days</h2>
              </div>
            </div>
            <div className="activity-bars">
              {activityBars.map((day) => (
                <div key={day.day} className="activity-bar-item">
                  <div className="activity-bar">
                    <div className="activity-bar-fill" style={{ height: `${day.pct}%`, background: day.value > 0 ? 'var(--accent)' : 'rgba(255,255,255,0.06)' }} />
                  </div>
                  <span className="activity-label">{day.label}</span>
                  <span className="activity-value">{day.value}</span>
                </div>
              ))}
            </div>
            <p className="activity-note">Each bar shows lessons completed + assignments submitted on that day.</p>
          </section>
        </div>

        {/* Right rail */}
        <aside className="ml-rail">
          {/* Latest achievements */}
          <Card hoverable className="rail-card">
            <div className="rail-card-header">
              <div>
                <p className="rail-eyebrow">Latest achievements</p>
                <h3>Badges & certificates</h3>
              </div>
              <a href="/credentials" className="rail-show-all">Show all →</a>
            </div>
            <div className="rail-achievements">
              {awards.badges.slice(0, 3).map((badge) => (
                <div key={badge.id} className="rail-achievement">
                  <div className="rail-badge-art" style={{ background: avatarColor }}>{initials}</div>
                  <div className="rail-achievement-info">
                    <div className="rail-achievement-type">Course badge</div>
                    <div className="rail-achievement-title">{badge.course_modules?.title || 'Module badge'}</div>
                    <div className="rail-achievement-course">{badge.course_modules?.courses?.course_code}</div>
                  </div>
                </div>
              ))}
              {awards.badges.length === 0 && (
                <div className="rail-empty">No badges yet. Complete a module and pass each quiz with 70%+ to earn your first.</div>
              )}
            </div>
          </Card>

          {/* Upcoming assignments & classes */}
          <Card hoverable className="rail-card">
            <div className="rail-card-header">
              <div>
                <p className="rail-eyebrow">Upcoming</p>
                <h3>Assignments & classes</h3>
              </div>
            </div>
            <div className="rail-upcoming">
              {upcomingSessions.length > 0 ? (
                upcomingSessions.map((session) => (
                  <div key={session.id} className="rail-upcoming-item">
                    <div className="rail-upcoming-info">
                      <div className="rail-upcoming-title">{session.title}</div>
                      <div className="rail-upcoming-time">{new Date(session.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rail-upcoming-empty">
                  <span style={{ fontSize: 28, opacity: 0.5 }}>📅</span>
                  <p>No upcoming assignments for now.</p>
                </div>
              )}
              {assignments.slice(0, 2).map((assignment) => (
                <div key={assignment.id} className="rail-upcoming-item">
                  <div className="rail-upcoming-info">
                    <div className="rail-upcoming-title">{assignment.title}</div>
                    <div className="rail-upcoming-time">Due {formatDate(assignment.due_date)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Study planner */}
          <Card hoverable className="rail-card">
            <div className="rail-card-header">
              <div>
                <p className="rail-eyebrow">Private planner</p>
                <h3>Study planner</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setRailStudyOpen(true)}>Open planner</Button>
            </div>
            <div className="rail-study-list">
              {studySchedule.slice(0, 3).map((item) => (
                <div key={item.id} className="rail-study-item">
                  <div className="rail-study-info">
                    <div className="rail-study-title">{item.title}</div>
                    <div className="rail-study-time">{new Date(item.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteStudyPlan(item.id)}>Remove</Button>
                </div>
              ))}
              {studySchedule.length === 0 && (
                <div className="rail-empty">No study sessions yet. Add one to plan your week.</div>
              )}
              {studySchedule.length > 3 && (
                <div style={{ textAlign: 'center', padding: 6 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{studySchedule.length - 3} more sessions</span>
                </div>
              )}
            </div>
          </Card>

          {(CONTACT.academy.whatsappCommunity || CONTACT.academy.whatsapp) && (
            <Card hoverable className="rail-card">
              <div className="rail-card-header">
                <div>
                  <p className="rail-eyebrow">Community</p>
                  <h3>Join the community</h3>
                </div>
              </div>
              <p className="community-card-text">Join the community to meet other students, ask questions and share progress.</p>
              <SocialLinks variant="buttons" scope="academy" channels={['whatsappCommunity', 'whatsapp']} />
            </Card>
          )}
        </aside>
      </div>

      {/* Study plan add modal */}
      <Modal open={addStudyOpen || railStudyOpen} onOpenChange={(v) => { setAddStudyOpen(v); setRailStudyOpen(v) }}>
        <div className="modal-header">
          <h3>Add study session</h3>
        </div>
        <form className="study-plan-modal-form" onSubmit={createStudyPlan}>
          <label className="form-label">Study session</label>
          <input
            type="text"
            maxLength={200}
            required
            value={studyDraft.title}
            onChange={(e) => setStudyDraft({ ...studyDraft, title: e.target.value })}
            placeholder="Review module 2"
          />
          <label className="form-label">Notes (private)</label>
          <input
            type="text"
            maxLength={2000}
            value={studyDraft.notes}
            onChange={(e) => setStudyDraft({ ...studyDraft, notes: e.target.value })}
            placeholder="Optional reminder to yourself"
          />
          <div className="form-row">
            <label className="form-label">Starts</label>
            <input
              type="datetime-local"
              required
              value={studyDraft.starts_at}
              onChange={(e) => setStudyDraft({ ...studyDraft, starts_at: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label className="form-label">Ends</label>
            <input
              type="datetime-local"
              required
              value={studyDraft.ends_at}
              onChange={(e) => setStudyDraft({ ...studyDraft, ends_at: e.target.value })}
            />
          </div>
          <div className="modal-actions">
            <Button variant="ghost" size="sm" onClick={() => { setAddStudyOpen(false); setRailStudyOpen(false) }}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={savingSchedule}>
              {savingSchedule ? 'Saving…' : 'Add session'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pop-up quiz modal */}
      {popupQuizId && (
        <div className="quiz-modal-overlay" onClick={() => setPopupQuizId(null)}>
          <section className="quiz-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{quizzes.find((q) => q.id === popupQuizId)?.title || 'Quiz'}</h3>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPopupQuizId(null)}>Close</Button>
            </div>
            <QuizDisplay
              quiz={quizzes.find((q) => q.id === popupQuizId)}
              result={quizResults[popupQuizId]}
              answers={quizAnswers[popupQuizId] || {}}
              isSubmitting={submittingQuizId === popupQuizId}
              isPopupOpen={true}
              onOpenPopup={() => {}}
              onClosePopup={() => setPopupQuizId(null)}
              onAnswer={(questionId, choiceIndex) => setQuizAnswers((current) => ({
                ...current,
                [popupQuizId]: { ...(current[popupQuizId] || {}), [questionId]: choiceIndex },
              }))}
              onRetry={() => {
                setQuizResults((current) => { const next = { ...current }; delete next[popupQuizId]; return next })
                setQuizAnswers((current) => ({ ...current, [popupQuizId]: {} }))
              }}
              onSubmit={() => submitQuiz(quizzes.find((q) => q.id === popupQuizId))}
            />
          </section>
        </div>
      )}
    </div>
  )
}

function QuizDisplay({
  quiz,
  result,
  answers,
  isSubmitting,
  isPopupOpen,
  onOpenPopup,
  onClosePopup,
  onAnswer,
  onRetry,
  onSubmit,
}) {
  const attemptsUsed = quiz.attempts.length
  const quizContent = result ? (
    <div className="quiz-result" role="status">
      <strong>Score: {result.score}/{result.total_questions}</strong>
      {result.answers.map((answer) => (
        <p key={answer.question_id} className={answer.correct ? 'answer-correct' : 'answer-incorrect'}>
          {answer.correct ? 'Correct.' : 'Review this one.'} {answer.explanation || ''}
        </p>
      ))}
      {attemptsUsed < quiz.max_attempts && (
        <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
          Try again ({quiz.max_attempts - attemptsUsed} attempts left)
        </Button>
      )}
    </div>
  ) : attemptsUsed >= quiz.max_attempts ? (
    <p className="empty-state">
      You've used all attempts. Latest score: {quiz.attempts.at(-1)?.score}/{quiz.attempts.at(-1)?.total_questions}.
    </p>
  ) : (
    <form className="quiz-form" onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
      {quiz.questions.map((question, questionIndex) => (
        <fieldset key={question.id} className="quiz-question">
          <legend>{questionIndex + 1}. {question.prompt}</legend>
          {question.choices.map((choice, choiceIndex) => (
            <label key={`${question.id}-${choiceIndex}`}>
              <input
                type="radio"
                name={`${quiz.id}-${question.id}`}
                checked={answers[question.id] === choiceIndex}
                onChange={() => onAnswer(question.id, choiceIndex)}
                className="visually-hidden-radio"
              />
              <span className="radio-custom"></span>
              {choice}
            </label>
          ))}
        </fieldset>
      ))}
      <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting…' : 'Submit quiz'}
      </Button>
    </form>
  )

  const quizPanel = (
    <Card hoverable className="quiz-card">
      <div className="quiz-heading">
        <div>
          <span className="eyebrow">{quiz.is_pop_quiz ? 'Pop-up knowledge check' : 'Module quiz'}</span>
          <h4>{quiz.title}</h4>
          {quiz.description && <p>{quiz.description}</p>}
        </div>
        <span>{attemptsUsed}/{quiz.max_attempts} attempts</span>
      </div>
      {quizContent}
    </Card>
  )

  if (!quiz.is_pop_quiz) return quizPanel

  return (
    <>
      <Card hoverable className="quiz-card popup-quiz-launch">
        <div className="quiz-heading">
          <div>
            <span className="eyebrow">Quick challenge</span>
            <h4>{quiz.title}</h4>
          </div>
          <span>{attemptsUsed}/{quiz.max_attempts} attempts</span>
        </div>
        <Button type="button" variant="primary" size="sm" onClick={onOpenPopup}>
          Open pop-up quiz
        </Button>
      </Card>
      {isPopupOpen && (
        <div className="quiz-modal-overlay" onClick={onClosePopup}>
          <section className="quiz-modal" role="dialog" aria-modal="true" aria-label={quiz.title} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{quiz.title}</h3>
              <Button type="button" variant="ghost" size="sm" onClick={onClosePopup}>Close</Button>
            </div>
            {quizContent}
          </section>
        </div>
      )}
    </>
  )
}
