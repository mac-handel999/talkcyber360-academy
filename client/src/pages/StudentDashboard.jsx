import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { API_BASE, apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { supabase } from '../lib/supabase'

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
  const [awards, setAwards] = useState({ badges: [], certificates: [], points: 0 })
  const [courses, setCourses] = useState([])
  const [modules, setModules] = useState([])
  const [lessons, setLessons] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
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
  const [dragOverId, setDragOverId] = useState(null)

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
      const [courseList, moduleList, lessonList, quizList, list, submissionList, studyPlan, sessions] = await Promise.all([
        apiFetch('/courses'),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/assignments'),
        apiFetch('/submissions'),
        apiFetch('/academy/schedule/mine'),
        apiFetch('/academy/schedule/classes'),
      ])
      setCourses(courseList)
      setModules(moduleList)
      setLessons(lessonList)
      setQuizzes(quizList)
      setAssignments(list)
      setSubmissions(submissionList)
      setStudySchedule(studyPlan)
      setClassSessions(sessions)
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

      <section className="panel" id="credentials">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Verified learning achievements</p>
            <h2>Your credentials</h2>
          </div>
          <span className="credential-points">{awards.points.toLocaleString()} Pts</span>
        </div>
        <div className="credential-section">
          <h3>Module badges and mini-certificates</h3>
          {awards.badges.length ? (
            <div className="credential-grid">
              {awards.badges.map((badge) => (
                <CredentialCard
                  key={badge.id}
                  title={badge.course_modules.title}
                  subtitle={`${badge.course_modules.courses.course_code} · ${badge.course_modules.courses.course_name}`}
                  date={badge.earned_at}
                  publicId={badge.public_id}
                  kind="badges"
                />
              ))}
            </div>
          ) : <p className="empty-state">Complete a module’s lessons and pass each quiz with at least 70% to earn its badge.</p>}
        </div>
        <div className="credential-section">
          <h3>Programme certificates</h3>
          {awards.certificates.length ? (
            <div className="credential-grid">
              {awards.certificates.map((certificate) => (
                <CredentialCard
                  key={certificate.id}
                  title={certificate.courses.course_name}
                  subtitle={certificate.status === 'approved'
                    ? 'Approved and ready to share'
                    : certificate.status === 'rejected'
                      ? `Review requested: ${certificate.rejection_reason}`
                      : 'Submitted for staff assessment'}
                  date={certificate.reviewed_at || certificate.created_at}
                  publicId={certificate.public_id}
                  kind="certificates"
                  status={certificate.status}
                  onResubmit={certificate.status === 'rejected' ? () => resubmitCertificate(certificate) : null}
                />
              ))}
            </div>
          ) : <p className="empty-state">Finish every module to submit your programme certificate for staff review.</p>}
        </div>
      </section>

      <section className="panel" id="class-schedule">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Live sessions</p>
            <h2>Class schedule</h2>
          </div>
          <span className="self-paced-note">Times shown in your local timezone.</span>
        </div>
        {classSessions.length === 0 ? (
          <p className="empty-state">No live classes have been scheduled yet.</p>
        ) : (
          <div className="schedule-list">
            {classSessions.map((session) => (
              <article className="schedule-item" key={session.id}>
                <div>
                  <h3>{session.title}</h3>
                  <p>{session.description || 'Live academy session'}</p>
                  <time dateTime={session.starts_at}>
                    {new Date(session.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    {' – '}
                    {new Date(session.ends_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
                {session.teams_url && (
                  <a className="secondary-button" href={session.teams_url} target="_blank" rel="noreferrer">
                    Join in Teams ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Private planner</p>
            <h2>Plan your study time</h2>
          </div>
          <span className="self-paced-note">Only you can see your personal study schedule.</span>
        </div>
        <form className="form-grid" onSubmit={createStudyPlan}>
          <label>
            Study session
            <input
              type="text"
              maxLength={200}
              required
              value={studyDraft.title}
              onChange={(event) => setStudyDraft({ ...studyDraft, title: event.target.value })}
              placeholder="Review module 2"
            />
          </label>
          <label>
            Notes (private)
            <input
              type="text"
              maxLength={2000}
              value={studyDraft.notes}
              onChange={(event) => setStudyDraft({ ...studyDraft, notes: event.target.value })}
              placeholder="Optional reminder to yourself"
            />
          </label>
          <label>
            Starts
            <input
              type="datetime-local"
              required
              value={studyDraft.starts_at}
              onChange={(event) => setStudyDraft({ ...studyDraft, starts_at: event.target.value })}
            />
          </label>
          <label>
            Ends
            <input
              type="datetime-local"
              required
              value={studyDraft.ends_at}
              onChange={(event) => setStudyDraft({ ...studyDraft, ends_at: event.target.value })}
            />
          </label>
          <button type="submit" className="primary-button" disabled={savingSchedule}>
            {savingSchedule ? 'Saving…' : 'Add to my plan'}
          </button>
        </form>
        <div className="schedule-list personal-schedule-list">
          {studySchedule.map((item) => (
            <article className="schedule-item" key={item.id}>
              <div>
                <h3>{item.title}</h3>
                {item.notes && <p>{item.notes}</p>}
                <time dateTime={item.starts_at}>
                  {new Date(item.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
              <button type="button" className="ghost-button" onClick={() => deleteStudyPlan(item.id)}>
                Remove
              </button>
            </article>
          ))}
          {studySchedule.length === 0 && <p className="empty-state">Add a private study session to plan your week.</p>}
        </div>
      </section>

      <section className="panel self-paced-panel">
        <div className="heading-row compact-row">
          <div>
            <p className="eyebrow">Self-paced learning</p>
            <h2>Learn at your pace</h2>
          </div>
          <span className="self-paced-note">Pick up where you left off, anytime.</span>
        </div>
        {courses.length === 0 ? (
          <p className="empty-state">Your learning paths will appear here when courses are published.</p>
        ) : (
          <div className="self-paced-courses">
            {courses.map((course) => {
              const courseLessons = lessons.filter((lesson) => lesson.course_id === course.id)
              const courseModules = modules.filter((module) => module.course_id === course.id)
              const courseQuizzes = quizzes.filter((quiz) =>
                courseModules.some((module) => module.id === quiz.module_id))
              const learningModules = [...courseModules]
              if (!courseModules.length || courseLessons.some((lesson) => !lesson.module_id)) {
                learningModules.push({ id: null, title: courseModules.length ? 'Additional course topics' : 'Course topics', description: '', sort_order: -1 })
              }
              const completedCount = courseLessons.filter((lesson) => lesson.completed_at).length
              const progressPercent = courseLessons.length
                ? Math.round((completedCount / courseLessons.length) * 100)
                : 0

              return (
                <article className="self-paced-course" key={course.id}>
                  <div className="self-paced-course-banner">
                    <div>
                      <div className="self-paced-course-heading">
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
                    </div>
                    {course.thumbnail_url && (
                      <img
                        className="course-cover-image"
                        src={course.thumbnail_url}
                        alt={`${course.course_name} course illustration`}
                        loading="lazy"
                      />
                    )}
                  </div>
                  <div
                    className="course-progress-track"
                    role="progressbar"
                    aria-label={`${course.course_name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent}
                  >
                    <span style={{ width: `${progressPercent}%` }} />
                  </div>
                  {courseLessons.length === 0 && courseQuizzes.length === 0 ? (
                    <p className="empty-state">Lessons will be added to this course soon.</p>
                  ) : (
                    <div className="module-list">
                      {learningModules.map((module) => {
                        const moduleLessons = courseLessons.filter((lesson) => lesson.module_id === module.id)
                        const moduleQuizzes = quizzes.filter((quiz) => quiz.module_id === module.id)
                        if (!moduleLessons.length && !moduleQuizzes.length && module.id) return null

                        return (
                          <section className="learning-module" key={module.id || 'legacy'}>
                            <div className="learning-module-heading">
                              <div>
                                {module.id && <span className="eyebrow">Module {String(module.sort_order + 1).padStart(2, '0')}</span>}
                                <h3>{module.title}</h3>
                                {module.description && <p>{module.description}</p>}
                              </div>
                              <span>{moduleLessons.filter((lesson) => lesson.completed_at).length}/{moduleLessons.length} lessons</span>
                            </div>
                            <div className="lesson-list">
                              {moduleLessons.map((lesson, index) => (
                                <details className="lesson-card" key={lesson.id}>
                                  <summary>
                                    <span className={`lesson-status ${lesson.completed_at ? 'is-complete' : ''}`}>
                                      {lesson.completed_at ? '✓' : String(index + 1).padStart(2, '0')}
                                    </span>
                                    <span className="lesson-title">{lesson.title}</span>
                                    <span className="lesson-state">{lesson.completed_at ? 'Complete' : 'In your own time'}</span>
                                  </summary>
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
                                    <button
                                      type="button"
                                      className="secondary-button"
                                      disabled={updatingLessonId === lesson.id}
                                      onClick={() => toggleLessonProgress(lesson)}
                                    >
                                      {updatingLessonId === lesson.id
                                        ? 'Saving…'
                                        : lesson.completed_at
                                          ? 'Mark as not complete'
                                          : 'Mark lesson complete'}
                                    </button>
                                  </div>
                                </details>
                              ))}
                            </div>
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
                          </section>
                        )
                      })}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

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
        <button type="button" className="secondary-button" onClick={onRetry}>
          Try again ({quiz.max_attempts - attemptsUsed} attempts left)
        </button>
      )}
    </div>
  ) : attemptsUsed >= quiz.max_attempts ? (
    <p className="empty-state">
      You’ve used all attempts. Latest score: {quiz.attempts.at(-1)?.score}/{quiz.attempts.at(-1)?.total_questions}.
    </p>
  ) : (
    <form className="quiz-form" onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
      {quiz.questions.map((question, questionIndex) => (
        <fieldset className="quiz-question" key={question.id}>
          <legend>{questionIndex + 1}. {question.prompt}</legend>
          {question.choices.map((choice, choiceIndex) => (
            <label key={`${question.id}-${choiceIndex}`}>
              <input
                type="radio"
                name={`${quiz.id}-${question.id}`}
                checked={answers[question.id] === choiceIndex}
                onChange={() => onAnswer(question.id, choiceIndex)}
              />
              {choice}
            </label>
          ))}
        </fieldset>
      ))}
      <button type="submit" className="primary-button" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting…' : 'Submit quiz'}
      </button>
    </form>
  )

  const quizPanel = (
    <section className="quiz-card">
      <div className="quiz-heading">
        <div>
          <span className="eyebrow">{quiz.is_pop_quiz ? 'Pop-up knowledge check' : 'Module quiz'}</span>
          <h4>{quiz.title}</h4>
          {quiz.description && <p>{quiz.description}</p>}
        </div>
        <span>{attemptsUsed}/{quiz.max_attempts} attempts</span>
      </div>
      {quizContent}
    </section>
  )

  if (!quiz.is_pop_quiz) return quizPanel

  return (
    <>
      <section className="quiz-card popup-quiz-launch">
        <div className="quiz-heading">
          <div>
            <span className="eyebrow">Quick challenge</span>
            <h4>{quiz.title}</h4>
          </div>
          <span>{attemptsUsed}/{quiz.max_attempts} attempts</span>
        </div>
        <button type="button" className="primary-button" onClick={onOpenPopup}>
          Open pop-up quiz
        </button>
      </section>
      {isPopupOpen && (
        <div className="modal-overlay quiz-modal-overlay" onClick={onClosePopup}>
          <section
            className="modal-panel quiz-modal"
            role="dialog"
            aria-modal="true"
            aria-label={quiz.title}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="heading-row compact-row">
              <h3>{quiz.title}</h3>
              <button type="button" className="ghost-button" onClick={onClosePopup}>Close</button>
            </div>
            {quizContent}
          </section>
        </div>
      )}
    </>
  )
}

function CredentialCard({ title, subtitle, date, publicId, kind, status = 'earned', onResubmit }) {
  const [message, setMessage] = useState('')

  async function shareCredential() {
    const url = `${window.location.origin}/certificates/${publicId}`
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} · TalkCyber360 Academy`, url })
      } else {
        await navigator.clipboard.writeText(url)
        setMessage('Verified link copied.')
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') {
        console.error('Could not share credential.', shareError)
        setMessage('Could not share this credential.')
      }
    }
  }

  async function downloadCredential() {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const response = await fetch(`${API_BASE}/academy/${kind}/${publicId}/download`, {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || 'Could not download credential.')
      }
      const blobUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `talkcyber360-${kind.slice(0, -1)}-${publicId}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000)
      setMessage('Credential downloaded.')
    } catch (downloadError) {
      console.error('Could not download credential.', downloadError)
      setMessage(downloadError.message || 'Could not download credential.')
    }
  }

  return (
    <article className={`credential-card credential-${status}`}>
      <span className="credential-emblem" aria-hidden="true">{kind === 'badges' ? '✦' : '▤'}</span>
      <div className="credential-details">
        <h4>{title}</h4>
        <p>{subtitle}</p>
        <time dateTime={date}>{new Date(date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
      </div>
      {(kind === 'badges' || status === 'approved' || onResubmit) && (
        <div className="credential-actions">
          {onResubmit && (
            <button type="button" className="secondary-button" onClick={onResubmit}>
              Resubmit for approval
            </button>
          )}
          {(kind === 'badges' || status === 'approved') && (
            <>
          <button type="button" className="secondary-button" onClick={downloadCredential}>Download PDF</button>
          <button type="button" className="ghost-button" onClick={shareCredential}>Share</button>
            </>
          )}
        </div>
      )}
      {message && <small className="credential-message" role="status">{message}</small>}
    </article>
  )
}
