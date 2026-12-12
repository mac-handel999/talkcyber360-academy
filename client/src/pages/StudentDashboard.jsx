import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { API_BASE, apiFetch } from '../lib/api'
import { useNavigate } from 'react-router-dom'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { supabase } from '../lib/supabase'
import {
  Button,
  Card,
  Badge,
  Avatar,
  ProgressBar,
  ProgressRing,
  EmptyState,
  Skeleton,
  StatTile,
  Modal,
  Drawer,
} from '../components/ui'
import { userAvatarColor, userInitials } from '../lib/avatar'
import { getPricing, getCoursePlans, formatPrice } from '../config/pricing'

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
  const [updatingLessonId, setUpdatingLessonId] = useState(null)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [submittingQuizId, setSubmittingQuizId] = useState(null)
  const [popupQuizId, setPopupQuizId] = useState(null)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizResults, setQuizResults] = useState({})
  const [studyDraft, setStudyDraft] = useState({ title: '', notes: '', ...defaultStudyTimes() })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [addStudyOpen, setAddStudyOpen] = useState(false)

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
      await refreshAwards()
    } catch (err) {
      setError(err.message || 'Unable to load dashboard')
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

  const assignmentMap = useMemo(() => {
    const map = new Map()
    submissions.forEach((submission) => {
      map.set(submission.assignment_id, submission)
    })
    return map
  }, [submissions])

  // Derived stats
  const totalLessons = lessons.length
  const completedLessons = lessons.filter((l) => l.completed_at).length
  const lessonProgress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

  const gradedSubmissions = submissions.filter((s) => s.status === 'graded' && s.grade !== null)
  const averageGrade = gradedSubmissions.length
    ? Math.round((gradedSubmissions.reduce((sum, s) => sum + Number(s.grade), 0) / gradedSubmissions.length) * 10) / 10
    : 0

  const inProgressCourses = courses.filter((course) => {
    const courseLessons = lessons.filter((l) => l.course_id === course.id)
    return courseLessons.length > 0 && courseLessons.some((l) => l.completed_at) && !courseLessons.every((l) => l.completed_at)
  })

  // Find last in-progress lesson for continue learning
  const continueLesson = useMemo(() => {
    const inProgress = lessons
      .filter((l) => !l.completed_at)
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    if (inProgress.length === 0) return null
    const lesson = inProgress[0]
    const course = courses.find((c) => c.id === lesson.course_id)
    return { lesson, course }
  }, [lessons, courses])

  const streak = awards.badges.length > 0 ? awards.badges.length : 0
  const rankText = 'Top 15%'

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
        body: JSON.stringify({
          assignment_id: assignmentId,
          filename: file.name,
        }),
      })

      const { error: uploadError } = await supabase.storage
        .from('assignments')
        .uploadToSignedUrl(upload.path, upload.token, file, {
          contentType: 'application/pdf',
        })
      if (uploadError) throw uploadError

      const submission = await apiFetch('/submissions/confirm', {
        method: 'POST',
        body: JSON.stringify({
          assignment_id: assignmentId,
          file_path: upload.path,
        }),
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

  async function toggleLessonProgress(lesson) {
    const completed = Boolean(lesson.completed_at)
    setUpdatingLessonId(lesson.id)
    setError('')
    try {
      const progress = await apiFetch(`/courses/lessons/${lesson.id}/progress`, {
        method: completed ? 'DELETE' : 'POST',
      })
      setLessons((current) => current.map((item) => item.id === lesson.id
        ? { ...item, completed_at: completed ? null : progress.completed_at }
        : item))
      if (!completed) {
        await refreshAwards()
        apiFetch('/academy/activity/heartbeat', { method: 'POST' }).catch((activityError) => {
          console.error('Could not record lesson activity.', activityError)
        })
      }
    } catch (err) {
      setError(err.message || 'Could not update lesson progress.')
    } finally {
      setUpdatingLessonId(null)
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

  async function resubmitCertificate(certificate) {
    try {
      await apiFetch(`/academy/certificates/${certificate.id}/resubmit`, { method: 'POST' })
      await refreshAwards()
      setSuccess('Certificate resubmitted for staff review.')
    } catch (requestError) {
      setError(requestError.message || 'Could not resubmit your certificate.')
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
      apiFetch('/academy/activity/heartbeat', { method: 'POST' }).catch((activityError) => {
        console.error('Could not record quiz activity.', activityError)
      })
    } catch (quizError) {
      setError(quizError.message || 'Could not submit the quiz.')
    } finally {
      setSubmittingQuizId(null)
    }
  }

  // 7-day activity bars (from lessons completed + submissions)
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

  if (loading) {
    return (
      <div className="dashboard-loading" style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar />
        <p style={{ color: 'var(--text-secondary)' }}>Loading your portal…</p>
      </div>
    )
  }

  const displayName = profile?.full_name || profile?.username || 'Learner'
  const firstName = displayName.split(' ')[0]
  const avatarColor = userAvatarColor(profile?.username || '')
  const initials = userInitials(profile?.username || '?')

  return (
    <div className="dashboard-page">
      {/* Welcome row */}
      <section className="welcome-row">
        <div className="welcome-greeting">
          <h1>Welcome back, {firstName}</h1>
          <p>Here's what's happening in your academy today.</p>
        </div>
        <div className="welcome-stats">
          <StatTile label="Streak" value={`${streak} days`} trend={{ dir: 'up', label: 'Keep it going!' }} icon="🔥" />
          <StatTile label="Total points" value={awards.points.toLocaleString()} trend={{ dir: 'up', label: 'vs last week' }} icon="✦" />
          <StatTile label="Rank" value={rankText} trend={{ dir: 'neutral', label: 'Global leaderboard' }} icon="★" />
        </div>
      </section>

      {/* Continue learning hero card */}
      <section className="hero-card-section">
        {continueLesson ? (
          <Card raised hoverable className="continue-card">
            <div className="continue-header">
              <div>
                <p className="eyebrow">Continue learning</p>
                <h3>{continueLesson.lesson.title}</h3>
                <p>{continueLesson.course?.course_name}</p>
              </div>
              <div className="continue-progress">
                <ProgressRing value={lessonProgress} size={56} thickness={6} label={lessonProgress} />
              </div>
            </div>
            <div className="continue-actions">
              <ProgressBar value={lessonProgress} label={`${lessonProgress}% complete`} />
              <Button variant="primary" size="sm" fullWidth onClick={() => toggleLessonProgress(continueLesson.lesson)}>
                Resume lesson
              </Button>
            </div>
          </Card>
        ) : (
          <Card hoverable className="continue-card empty-hero">
            <div className="empty-hero-body">
              <span style={{ fontSize: 2.5, opacity: 0.5 }}>◈</span>
              <h3>Start your first course</h3>
              <p>No in-progress lessons yet. Browse the course catalogue and begin your journey.</p>
              <Button variant="primary" size="sm">Browse courses</Button>
            </div>
          </Card>
        )}
      </section>

      {/* StatTiles row */}
      <section className="stat-row">
        <StatTile label="Courses in progress" value={inProgressCourses.length} trend={{ dir: 'neutral', label: `of ${courses.length}` }} icon="⌘" />
        <StatTile label="Lessons completed" value={`${completedLessons} / ${totalLessons}`} trend={{ dir: 'up', label: `${lessonProgress}%` }} icon="✓" />
        <StatTile label="Assignments" value={`${submissions.length} / ${assignments.length}`} trend={{ dir: 'neutral', label: 'submitted / total' }} icon="📄" />
        <StatTile label="Average grade" value={averageGrade > 0 ? `${averageGrade}%` : '—'} trend={{ dir: 'neutral', label: 'graded submissions' }} icon="📊" />
      </section>

      {/* Error / success notices */}
      {error && (
        <div className="notice error" role="alert">{error}</div>
      )}
      {success && (
        <div className="notice success" role="status">{success}</div>
      )}

      {/* Two-column grid */}
      <section className="dashboard-grid">
        <div className="grid-left">
          {/* My courses */}
          <Card hoverable className="courses-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">My courses</p>
                <h3>Your learning paths</h3>
              </div>
              <Button variant="ghost" size="sm">View all</Button>
            </div>
            <div className="course-list">
              {courses.slice(0, 3).map((course) => {
                const courseLessons = lessons.filter((l) => l.course_id === course.id)
                const completedCount = courseLessons.filter((l) => l.completed_at).length
                const pct = courseLessons.length ? Math.round((completedCount / courseLessons.length) * 100) : 0
                const enrollment = enrollments.find((e) => e.course_id === course.id)
                const pricing = getPricing(course.course_code)
                const isFree = Boolean(pricing.free)
                const plans = getCoursePlans(course.course_code)
                const daysLeft = enrollment?.expires_at
                  ? Math.max(0, Math.ceil((new Date(enrollment.expires_at) - new Date()) / (1000 * 60 * 60 * 24)))
                  : null
                const planLabel = isFree
                  ? 'Free'
                  : enrollment
                    ? `${enrollment.duration_months} months`
                    : plans.length > 0
                      ? `${plans[0].months} or ${plans[plans.length - 1].months} months`
                      : '—'

                return (
                  <div
                    key={course.id}
                    className="course-item"
                    onClick={() => navigate(`/courses/${course.id}`)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/courses/${course.id}`) }}
                  >
                    <div className="course-info">
                      <div className="course-code">{course.course_code}</div>
                      <div className="course-title">{course.course_name}</div>
                      <div className="course-meta">
                        <span>{course.level || 'Beginner'}</span>
                        <span>{course.estimated_hours || 4} hrs</span>
                        <Badge variant={isFree ? 'success' : 'info'}>{planLabel}</Badge>
                      </div>
                    </div>
                    <div className="course-progress">
                      <ProgressBar value={pct} label={`${pct}%`} />
                      {daysLeft !== null && (
                        <div className="course-days-left">{daysLeft} days left</div>
                      )}
                    </div>
                  </div>
                )
              })}
              {courses.length === 0 && (
                <EmptyState icon="◈" title="No courses yet" description="Courses will appear here when they are published." />
              )}
            </div>
          </Card>

          {/* Upcoming assignments */}
          <Card hoverable className="assignments-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Upcoming deadlines</p>
                <h3>Assignments</h3>
              </div>
            </div>
            <div className="assignment-deadline-list">
              {assignments.slice(0, 4).map((assignment) => {
                const submission = assignmentMap.get(assignment.id)
                const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date() && submission?.status !== 'graded'
                const status = !submission ? 'Not submitted' : submission.status === 'pending' ? 'Pending review' : 'Graded'
                return (
                  <div key={assignment.id} className="assignment-deadline-item">
                    <div>
                      <div className="assignment-title">{assignment.title}</div>
                      <div className="assignment-due">
                        Due {formatDate(assignment.due_date)}
                        {isOverdue && <span className="overdue-chip">Overdue</span>}
                      </div>
                    </div>
                    <Badge variant={isOverdue ? 'danger' : submission?.status === 'graded' ? 'success' : 'warning'}>
                      {status}
                    </Badge>
                  </div>
                )
              })}
              {assignments.length === 0 && (
                <EmptyState icon="📄" title="No assignments" description="Assignments will appear here when published." />
              )}
            </div>
          </Card>
        </div>

        <div className="grid-right">
          {/* Next live class */}
          <Card hoverable className="live-class-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Live sessions</p>
                <h3>Next class</h3>
              </div>
            </div>
            {classSessions.length > 0 ? (
              <div className="live-class-item">
                <div className="live-class-info">
                  <div className="live-class-title">{classSessions[0].title}</div>
                  <div className="live-class-time">
                    {new Date(classSessions[0].starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </div>
                </div>
                {classSessions[0].teams_url && (
                  <a href={classSessions[0].teams_url} target="_blank" rel="noreferrer" className="join-btn">Join in Teams ↗</a>
                )}
              </div>
            ) : (
              <EmptyState icon="⟳" title="No live classes" description="No sessions scheduled yet." />
            )}
          </Card>

          {/* Study planner - compact card with modal */}
          <Card hoverable className="study-planner-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Private planner</p>
                <h3>Study plan</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setAddStudyOpen(true)}>Add session</Button>
            </div>
            <div className="study-plan-list">
              {studySchedule.slice(0, 3).map((item) => (
                <div key={item.id} className="study-plan-item">
                  <div className="study-plan-info">
                    <div className="study-plan-title">{item.title}</div>
                    {item.notes && <div className="study-plan-notes">{item.notes}</div>}
                    <div className="study-plan-time">
                      {new Date(item.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteStudyPlan(item.id)}>Remove</Button>
                </div>
              ))}
              {studySchedule.length === 0 && (
                <EmptyState icon="📓" title="No study sessions" description="Add a private study session to plan your week." />
              )}
              {studySchedule.length > 3 && (
                <div style={{ textAlign: 'center', padding: 8 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{studySchedule.length - 3} more sessions</span>
                </div>
              )}
            </div>
          </Card>

          {/* Recent badges */}
          <Card hoverable className="recent-badges-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Achievements</p>
                <h3>Recent badges</h3>
              </div>
            </div>
            <div className="badge-row">
              {awards.badges.slice(0, 4).map((badge) => (
                <div key={badge.id} className="badge-item">
                  <div className="badge-avatar" style={{ background: avatarColor }}>
                    {initials}
                  </div>
                  <div className="badge-info">
                    <div className="badge-title">{badge.course_modules?.title || 'Module badge'}</div>
                    <div className="badge-course">{badge.course_modules?.courses?.course_code}</div>
                  </div>
                </div>
              ))}
              {awards.badges.length === 0 && (
                <EmptyState icon="✦" title="No badges yet" description="Complete a module and pass each quiz with 70%+ to earn your first badge." />
              )}
            </div>
          </Card>

          {/* Leaderboard snapshot */}
          <Card hoverable className="leaderboard-snapshot-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Leaderboard</p>
                <h3>Top learners</h3>
              </div>
            </div>
            <div className="snapshot-list">
              {awards.points > 0 ? (
                <div className="snapshot-you">
                  <span className="snapshot-rank">You</span>
                  <span className="snapshot-points">{awards.points.toLocaleString()} Pts</span>
                </div>
              ) : (
                <EmptyState icon="★" title="No points yet" description="Complete a lesson or pass a quiz to claim your first points." />
              )}
            </div>
          </Card>
        </div>
      </section>

      {/* Activity heatmap / 7-day bar */}
      <section className="activity-section">
        <div className="card-header">
          <div>
            <p className="eyebrow">Activity</p>
            <h3>Last 7 days</h3>
          </div>
        </div>
        <div className="activity-bars">
          {activityBars.map((day) => (
            <div key={day.day} className="activity-bar-item">
              <div className="activity-bar">
                <div
                  className="activity-bar-fill"
                  style={{
                    height: `${day.pct}%`,
                    background: day.value > 0 ? 'var(--accent)' : 'rgba(255,255,255,0.06)',
                  }}
                />
              </div>
              <span className="activity-label">{day.label}</span>
              <span className="activity-value">{day.value}</span>
            </div>
          ))}
        </div>
        <p className="activity-note">Each bar shows lessons completed + assignments submitted on that day.</p>
      </section>

      {/* Billing & enrollments */}
      <section className="billing-section">
        <div className="card-header">
          <div>
            <p className="eyebrow">Billing & enrollments</p>
            <h3>Your enrollments</h3>
          </div>
        </div>
        <div className="enrollment-list">
          {enrollments.length === 0 ? (
            <EmptyState icon="📄" title="No enrollments" description="Browse the course catalogue to enroll in a paid course." />
          ) : (
            enrollments.map((enrollment) => {
              const course = courses.find((c) => c.id === enrollment.course_id)
              const pricing = course ? getPricing(course.course_code) : { free: false }
              const isFree = Boolean(pricing.free)
              const daysLeft = enrollment.expires_at
                ? Math.max(0, Math.ceil((new Date(enrollment.expires_at) - new Date()) / (1000 * 60 * 60 * 24)))
                : null
              return (
                <div key={enrollment.id} className="enrollment-item">
                  <div className="enrollment-info">
                    <div className="enrollment-course">
                      {course ? course.course_code : 'Unknown course'}
                      <span className={`enrollment-status ${enrollment.status}`}>{enrollment.status}</span>
                    </div>
                    <div className="enrollment-plan">
                      {isFree ? 'Free' : `${enrollment.duration_months} months · ${formatPrice(enrollment.price_paid_usd)}`}
                    </div>
                  </div>
                  <div className="enrollment-meta">
                    <div>
                      <div className="enrollment-label">Starts</div>
                      <div className="enrollment-value">{enrollment.starts_at ? new Date(enrollment.starts_at).toLocaleDateString() : '—'}</div>
                    </div>
                    <div>
                      <div className="enrollment-label">Expires</div>
                      <div className="enrollment-value">{enrollment.expires_at ? new Date(enrollment.expires_at).toLocaleDateString() : '—'}</div>
                    </div>
                    {daysLeft !== null && (
                      <div>
                        <div className="enrollment-label">Days left</div>
                        <div className="enrollment-value">{daysLeft}</div>
                      </div>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/courses/${enrollment.course_id}`)}>
                    Open course
                  </Button>
                </div>
              )
            })
          )}
        </div>
        <p className="billing-note">Paid enrollments are activated manually by an instructor after payment. Pending enrollments show as awaiting activation.</p>
      </section>

      {/* Study plan add modal */}
      <Modal open={addStudyOpen} onOpenChange={setAddStudyOpen}>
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
            <Button variant="ghost" size="sm" onClick={() => setAddStudyOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={savingSchedule}>
              {savingSchedule ? 'Saving…' : 'Add session'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* All the existing lesson/quiz content below the grid, moved into a courses section */}
      <section className="courses-detail-section">
        <h2>All courses</h2>
        <div className="course-detail-grid">
          {courses.map((course) => {
            const courseLessons = lessons.filter((l) => l.course_id === course.id)
            const courseModules = modules.filter((m) => m.course_id === course.id)
            const completedCount = courseLessons.filter((l) => l.completed_at).length
            const progressPercent = courseLessons.length
              ? Math.round((completedCount / courseLessons.length) * 100)
              : 0

            const learningModules = [...courseModules]
            if (!courseModules.length || courseLessons.some((l) => !l.module_id)) {
              learningModules.push({ id: null, title: courseModules.length ? 'Additional course topics' : 'Course topics', description: '', sort_order: -1 })
            }

            return (
              <article key={course.id} className="course-detail-card">
                <div className="course-detail-header">
                  <div>
                    <p className="eyebrow">{course.course_code}</p>
                    <h3>{course.course_name}</h3>
                  </div>
                  <span>{completedCount}/{courseLessons.length} complete</span>
                </div>
                {course.description && <p className="course-description">{course.description}</p>}
                <div className="course-learning-meta">
                  <span>{course.level || 'Beginner'}</span>
                  <span>{course.estimated_hours || 4} guided hours</span>
                  <span>{courseModules.length} modules</span>
                </div>
                <ProgressBar value={progressPercent} label={`${progressPercent}% complete`} />
                <div className="module-list">
                  {learningModules.map((module) => {
                    const moduleLessons = courseLessons.filter((l) => l.module_id === module.id)
                    const moduleQuizzes = quizzes.filter((quiz) => quiz.module_id === module.id)
                    if (!moduleLessons.length && !moduleQuizzes.length && module.id) return null

                    return (
                      <section key={module.id || 'legacy'} className="learning-module">
                        <div className="learning-module-heading">
                          <div>
                            {module.id && <span className="eyebrow">Module {String(module.sort_order + 1).padStart(2, '0')}</span>}
                            <h4>{module.title}</h4>
                            {module.description && <p>{module.description}</p>}
                          </div>
                          <span>{moduleLessons.filter((l) => l.completed_at).length}/{moduleLessons.length} lessons</span>
                        </div>
                        <div className="lesson-list">
                          {moduleLessons.map((lesson, index) => (
                            <div key={lesson.id} className="lesson-card">
                              <div className="lesson-row">
                                <span className={`lesson-status ${lesson.completed_at ? 'is-complete' : ''}`}>
                                  {lesson.completed_at ? '✓' : String(index + 1).padStart(2, '0')}
                                </span>
                                <span className="lesson-title">{lesson.title}</span>
                                <span className="lesson-state">{lesson.completed_at ? 'Complete' : 'In your own time'}</span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={updatingLessonId === lesson.id}
                                  onClick={() => toggleLessonProgress(lesson)}
                                >
                                  {updatingLessonId === lesson.id ? 'Saving…' : lesson.completed_at ? 'Mark incomplete' : 'Mark complete'}
                                </Button>
                              </div>
                              <div className="lesson-content">
                                {lesson.image_url && (
                                  <img className="lesson-image" src={lesson.image_url} alt={lesson.image_alt || lesson.title} />
                                )}
                                {lesson.content && <p>{lesson.content}</p>}
                                {lesson.resource_url && (
                                  <a href={lesson.resource_url} target="_blank" rel="noreferrer">
                                    Open learning resource <span aria-hidden="true">↗</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                          {moduleQuizzes.map((quiz) => (
                            <QuizDisplay
                              key={quiz.id}
                              quiz={quiz}
                              result={quizResults[quiz.id]}
                              answers={quizAnswers[quiz.id] || {}}
                              isSubmitting={submittingQuizId === quiz.id}
                              isPopupOpen={popupQuizId === quiz.id}
                              onOpenPopup={() => setPopupQuizId(quiz.id)}
                              onClosePopup={() => setPopupQuizId(null)}
                              onAnswer={(questionId, choiceIndex) => setQuizAnswers((current) => ({
                                ...current,
                                [quiz.id]: { ...(current[quiz.id] || {}), [questionId]: choiceIndex },
                              }))}
                              onRetry={() => {
                                setQuizResults((current) => {
                                  const next = { ...current }
                                  delete next[quiz.id]
                                  return next
                                })
                                setQuizAnswers((current) => ({ ...current, [quiz.id]: {} }))
                              }}
                              onSubmit={() => submitQuiz(quiz)}
                            />
                          ))}
                        </div>
                        </section>
                      )
                    })}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

      {/* Assignments section */}
      <section className="assignments-section">
        <h2>Assignments</h2>
        <div className="assignment-list">
          {assignments.length === 0 ? (
            <EmptyState icon="📄" title="No assignments" description="Assignments will appear here when published." />
          ) : (
            assignments.map((assignment) => {
              const submission = assignmentMap.get(assignment.id)
              const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date() && submission?.status !== 'graded'
              const status = !submission ? 'Not submitted' : submission.status === 'pending' ? 'Pending review' : 'Graded'

              return (
                <article key={assignment.id} className={`assignment-card ${isOverdue ? 'overdue' : ''}`}>
                  <div className="assignment-header">
                    <div>
                      <h3>{assignment.title}</h3>
                      <p>{assignment.description || 'No description provided.'}</p>
                    </div>
                    <Badge variant={isOverdue ? 'danger' : submission?.status === 'graded' ? 'success' : 'warning'}>
                      {status}
                    </Badge>
                  </div>
                  <div className="assignment-meta">
                    <span>Due: {formatDate(assignment.due_date)}</span>
                    {assignment.courses?.course_name && (
                      <span>{assignment.courses.course_code} · {assignment.courses.course_name}</span>
                    )}
                    {isOverdue && <span className="overdue-chip">Overdue</span>}
                  </div>
                  {submission?.status === 'graded' ? (
                    <div className="grade-box">
                      <div><strong>Grade:</strong> {submission.grade}/100</div>
                      <div><strong>Feedback:</strong> {submission.feedback || 'No written feedback provided.'}</div>
                      <div><strong>Graded:</strong> {formatDate(submission.graded_at)}</div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => openPdf(submission.id)}>
                        View my PDF
                      </Button>
                    </div>
                  ) : (
                    <div className="upload-box drop-zone" onDrop={(event) => {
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
                        {uploadingId === assignment.id
                          ? 'Uploading…'
                          : submission
                            ? 'Submitted'
                            : 'Upload PDF'}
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
