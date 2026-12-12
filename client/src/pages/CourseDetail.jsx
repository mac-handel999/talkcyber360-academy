import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import {
  Button,
  Badge,
  EmptyState,
  Skeleton,
  ProgressBar,
  ProgressRing,
  Tabs,
  Tab,
  TabPanel,
  Modal,
  QuizPlayer,
} from '../components/ui'
import LessonBody from '../components/LessonBody'
import LoadError from '../components/LoadError'
import { getPricing, getCoursePlans, computeExpiry, formatPrice } from '../config/pricing'

const lessonStatusIcon = (status) => {
  switch (status) {
    case 'complete': return '✓'
    case 'in_progress': return '◐'
    case 'locked': return '🔒'
    default: return '○'
  }
}

export default function CourseDetail() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [lessons, setLessons] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [access, setAccess] = useState(null)
  const [enrollment, setEnrollment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [enrolling, setEnrolling] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [openModuleId, setOpenModuleId] = useState(null)
  const [selectedLessonId, setSelectedLessonId] = useState(null)
  const [quizPlayerOpen, setQuizPlayerOpen] = useState(false)
  const [selectedQuiz, setSelectedQuiz] = useState(null)

  const loadCourse = useCallback(async () => {
    if (!courseId) return
    setLoading(true)
    setError('')
    try {
      const [courseData, accessData, moduleList, lessonList, quizList, enrollmentList] = await Promise.all([
        apiFetch(`/courses/${courseId}`),
        apiFetch(`/enrollments/access?course_id=${courseId}`),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/enrollments/mine').catch(() => []),
      ])
      setCourse(courseData)
      setAccess(accessData)
      setEnrollment(enrollmentList && enrollmentList.length > 0
        ? enrollmentList.find((e) => e.course_id === courseId) : null)
      const courseModules = moduleList.filter((m) => m.course_id === courseId)
      setModules(courseModules)
      setLessons(lessonList.filter((l) => l.course_id === courseId))
      setQuizzes(quizList.filter((q) => {
        const module = courseModules.find((m) => m.id === q.module_id)
        return Boolean(module)
      }))
      if (accessData && accessData.free && !enrollmentList.some((e) => e.course_id === courseId && e.status === 'active')) {
        // Free courses: instant active enrollment (no server row needed)
      }
      setLoadError('')
    } catch (err) {
      setLoadError(err.message || 'Unable to load course.')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  async function handleEnroll(months, price) {
    if (enrolling) return
    setEnrolling(true)
    setError('')
    try {
      await apiFetch('/enrollments', {
        method: 'POST',
        body: JSON.stringify({ course_id: courseId, months, price }),
      })
      setEnrolling(false)
      await loadCourse()
    } catch (err) {
      setEnrolling(false)
      setError(err.message || 'Enrollment failed.')
    }
  }

  async function handleQuizComplete() {
    await loadCourse()
  }

  useEffect(() => {
    void loadCourse()
  }, [loadCourse])

  if (loading) {
    return (
      <div className="course-detail-loading" style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar />
        <p style={{ color: 'var(--text-secondary)' }}>Loading course…</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <LoadError title="Could not load this course" message={loadError} onRetry={() => { void loadCourse() }} />
        <Button variant="ghost" size="sm" onClick={() => navigate('/courses')}>Back to catalogue</Button>
      </div>
    )
  }

  if (!course) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <p style={{ color: 'var(--text-secondary)' }}>Course not found.</p>
        <Button variant="ghost" size="sm" onClick={() => navigate('/courses')}>Back to catalogue</Button>
      </div>
    )
  }

  const pricing = getPricing(course.course_code)
  const isFree = Boolean(pricing.free)
  const plans = getCoursePlans(course.course_code)
  const canAccess = access ? access.canAccess : isFree
  const activeEnrollment = enrollment && enrollment.status === 'active'
  const pendingEnrollment = enrollment && enrollment.status === 'pending_payment'
  const expiredEnrollment = enrollment && enrollment.status === 'expired'

  const courseLessons = lessons
  const courseModules = modules
  const courseQuizzes = quizzes

  // Lesson progress map
  const lessonProgressById = new Map()
  courseLessons.forEach((l) => {
    if (l.completed_at) lessonProgressById.set(l.id, 'complete')
  })

  // Module progress
  const moduleProgress = new Map()
  courseModules.forEach((module) => {
    const moduleLessons = courseLessons.filter((l) => l.module_id === module.id)
    if (moduleLessons.length === 0) {
      moduleProgress.set(module.id, 0)
      return
    }
    const completed = moduleLessons.filter((l) => lessonProgressById.get(l.id) === 'complete').length
    moduleProgress.set(module.id, Math.round((completed / moduleLessons.length) * 100))
  })

  // Days remaining
  const daysLeft = enrollment?.expires_at
    ? Math.max(0, Math.ceil((new Date(enrollment.expires_at) - new Date()) / (1000 * 60 * 60 * 24)))
    : null

  // First lesson for free preview
  const firstLesson = courseLessons.length > 0 ? courseLessons[0] : null
  const isFirstLessonFreePreview = !isFree && firstLesson && courseLessons.indexOf(firstLesson) === 0

  // Lesson selected for reading view
  const selectedLesson = courseLessons.find((l) => l.id === selectedLessonId)

  // Determine if a lesson is locked
  const isLessonLocked = (lesson) => {
    if (isFree || activeEnrollment) return false
    if (isFirstLessonFreePreview && lesson.id === firstLesson.id) return false
    if (pendingEnrollment || expiredEnrollment) return true
    return !canAccess
  }

  return (
    <div className="course-detail-page">
      <div className="course-detail-nav">
        <Button variant="ghost" size="sm" onClick={() => navigate('/courses')}>
          ← Back to catalogue
        </Button>
      </div>

      {error && <div className="notice error" role="alert">{error}</div>}

      {/* Hero */}
      <section className="course-hero">
        <div className="course-hero__cover">
          {course.thumbnail_url ? (
            <img src={course.thumbnail_url} alt={`${course.course_name} cover`} className="course-cover-img" />
          ) : (
            <div className="course-cover-placeholder">◈</div>
          )}
        </div>
        <div className="course-hero__content">
          <div className="course-hero__badges">
            <Badge variant="default">{course.level || 'Beginner'}</Badge>
            {isFree && <Badge variant="success">FREE</Badge>}
            {!isFree && plans.length === 1 && plans[0].includesExam && (
              <Badge variant="info">Includes {plans[0].includesExam}</Badge>
            )}
          </div>
          <h1>{course.course_name}</h1>
          <div className="course-hero__meta">
            <span>{course.course_code}</span>
            <span>{courseModules.length} modules</span>
            <span>{courseLessons.length} lessons</span>
            <span>{course.estimated_hours || 4} guided hours</span>
          </div>
          {course.description && <p className="course-hero__desc">{course.description}</p>}
          {activeEnrollment && daysLeft !== null && (
            <div className="course-hero__progress">
              <ProgressRing value={moduleProgress.get(courseModules[0]?.id || 0) || 0} size={56} thickness={6} />
              <span className="progress-text">Access expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </section>

      {/* Enroll card (sticky on desktop) */}
      <aside className="course-enroll-card">
        <h3>Enrollment</h3>
        {isFree ? (
          <div className="enroll-free">
            <p>Start learning, free — no payment required.</p>
            <Button variant="primary" size="sm" fullWidth onClick={() => {
              setSelectedLessonId(firstLesson?.id || null)
            }}>
              Start learning
            </Button>
          </div>
        ) : activeEnrollment ? (
          <div className="enroll-active">
            <p>Plan: {formatPrice(enrollment.price_paid_usd)} · {enrollment.duration_months} months</p>
            {daysLeft !== null && daysLeft <= 14 ? (
              <Button variant="primary" size="sm" fullWidth onClick={() => {}}>
                Renew / Extend
              </Button>
            ) : (
              <Button variant="primary" size="sm" fullWidth onClick={() => {
                setSelectedLessonId(firstLesson?.id || null)
              }}>
                Continue learning
              </Button>
            )}
            <p className="enroll-days">Access expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}</p>
          </div>
        ) : pendingEnrollment ? (
          <div className="enroll-pending">
            <p>Payment pending — awaiting activation.</p>
            <Button variant="ghost" size="sm" fullWidth disabled>
              Awaiting payment
            </Button>
          </div>
        ) : expiredEnrollment ? (
          <div className="enroll-expired">
            <p>Enrollment expired.</p>
            <Button variant="primary" size="sm" fullWidth onClick={() => {
              setSelectedLessonId(null)
            }}>
              Renew / Extend
            </Button>
          </div>
        ) : (
          <div className="enroll-plans">
            <p>Choose a plan to enroll:</p>
            {plans.map((plan) => {
              const expiry = computeExpiry(new Date().toISOString(), plan.months)
              const expiryDate = new Date(expiry).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric', year: 'numeric',
              })
              return (
                <div key={plan.months} className={`plan-option ${plan.months === 6 ? 'best-value' : ''}`}>
                    <button
                      type="button"
                      className="plan-card"
                      disabled={enrolling}
                      onClick={() => handleEnroll(plan.months, plan.price)}
                    >
                    <div className="plan-header">
                      <span className="plan-duration">{plan.months} months</span>
                      {plan.months === 6 && <span className="plan-best-value">Best value</span>}
                    </div>
                    <div className="plan-price">{formatPrice(plan.price)}</div>
                    <div className="plan-expiry">Access until {expiryDate}</div>
                    {plan.includesExam && (
                      <div className="plan-exam">Includes {plan.includesExam}</div>
                    )}
                  </button>
                </div>
              )
            })}
            <p className="enroll-note">Payments are processed manually. An instructor will activate your access.</p>
          </div>
        )}
      </aside>

      <main className="course-detail-main">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <Tab value="overview">Overview</Tab>
          <Tab value="curriculum">Curriculum</Tab>
          <Tab value="quizzes">Quizzes</Tab>
          <Tab value="resources">Resources</Tab>

          <TabPanel value="overview">
            <section className="tab-section">
              <h2>Overview</h2>
              <p>{course.description || 'No description available.'}</p>
              <div className="overview-meta">
                <span><strong>Course code:</strong> {course.course_code}</span>
                <span><strong>Level:</strong> {course.level || 'Beginner'}</span>
                <span><strong>Modules:</strong> {courseModules.length}</span>
                <span><strong>Lessons:</strong> {courseLessons.length}</span>
                <span><strong>Guided hours:</strong> {course.estimated_hours || 4}</span>
                {course.certificate_title && <span><strong>Certificate:</strong> {course.certificate_title}</span>}
              </div>
              {!isFree && (
                <div className="overview-access">
                  <h3>Access</h3>
                  <p>Paid course. Enroll to unlock all lessons and quizzes.</p>
                  {canAccess ? (
                    <p>You have an active enrollment. Start learning below.</p>
                  ) : (
                    <p>Select a plan above to enroll.</p>
                  )}
                </div>
              )}
            </section>
          </TabPanel>

          <TabPanel value="curriculum">
            <section className="tab-section">
              <h2>Curriculum</h2>
              {courseModules.length === 0 ? (
                <EmptyState icon="◈" title="No modules yet" description="This course has no published modules." />
              ) : (
                <div className="curriculum-accordion">
                  {courseModules.map((module, moduleIndex) => {
                    const moduleLessons = courseLessons.filter((l) => l.module_id === module.id)
                    const moduleQuizzes = courseQuizzes.filter((q) => q.module_id === module.id)
                    const isOpen = openModuleId === module.id
                    const progress = moduleProgress.get(module.id) || 0

                    return (
                      <div key={module.id} className="curriculum-module">
                        <button
                          type="button"
                          className={`curriculum-module-header ${isOpen ? 'open' : ''}`}
                          onClick={() => setOpenModuleId(isOpen ? null : module.id)}
                          aria-expanded={isOpen}
                        >
                          <div className="curriculum-module-title">
                            <span className="curriculum-module-badge">Module {String(moduleIndex + 1).padStart(2, '0')}</span>
                            <h4>{module.title}</h4>
                            {module.badge_name && (
                              <span className="curriculum-badge-chip" title={module.badge_description || undefined}>
                                {module.badge_name} · {module.badge_points ?? 100} pts
                              </span>
                            )}
                          </div>
                          <div className="curriculum-module-progress">
                            <span>{progress}%</span>
                            <ProgressBar value={progress} />
                          </div>
                        </button>
                        {isOpen && (
                          <div className="curriculum-module-body">
                            <div className="lesson-list">
                              {moduleLessons.map((lesson) => {
                                const locked = isLessonLocked(lesson)
                                const status = lessonProgressById.get(lesson.id) || (locked ? 'locked' : 'not_started')
                                const isFirstFreePreview = isFirstLessonFreePreview && lesson.id === firstLesson.id
                                return (
                                  <div
                                    key={lesson.id}
                                    className={`lesson-item ${locked ? 'locked' : ''} ${status === 'complete' ? 'complete' : ''}`}
                                  >
                                    <button
                                      type="button"
                                      className="lesson-link"
                                      onClick={() => {
                                        if (locked && !isFirstFreePreview) return
                                        setSelectedLessonId(lesson.id)
                                        setActiveTab('overview')
                                      }}
                                      disabled={locked && !isFirstFreePreview}
                                    >
                                      <span className="lesson-status">{lessonStatusIcon(status)}</span>
                                      <span className="lesson-title">{lesson.title}</span>
                                      {locked && !isFirstFreePreview && <span className="lesson-lock">Enroll to unlock</span>}
                                      {isFirstFreePreview && <span className="lesson-free">Free preview</span>}
                                    </button>
                                  </div>
                                )
                              })}
                              {moduleQuizzes.map((quiz) => {
                                const locked = isLessonLocked(firstLesson) && !isFirstLessonFreePreview
                                return (
                                  <div key={quiz.id} className="lesson-item quiz-item">
                                    <button type="button" className="lesson-link" disabled={locked}>
                                      <span className="lesson-status">⟁</span>
                                      <span className="lesson-title">{quiz.title}</span>
                                      {locked && <span className="lesson-lock">Enroll to unlock</span>}
                                    </button>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </TabPanel>

          <TabPanel value="quizzes">
            <section className="tab-section">
              <h2>Quizzes</h2>
              {courseQuizzes.length === 0 ? (
                <EmptyState icon="⟁" title="No quizzes" description="This course has no published quizzes." />
              ) : (
                <div className="quiz-list">
                  {courseQuizzes.map((quiz) => {
                    const attemptsUsed = quiz.attempts?.length || 0
                    const passed = quiz.attempts?.some((a) => a.score * 100 >= quiz.total_questions * 70)
                    const status = passed ? 'passed' : attemptsUsed > 0 ? 'in_progress' : 'not_started'
                    const locked = isLessonLocked(firstLesson) && !isFirstLessonFreePreview
                    return (
                      <div
                        key={quiz.id}
                        className={`quiz-item ${status} ${locked ? 'locked' : 'clickable'}`}
                        onClick={!locked && canAccess ? () => { setSelectedQuiz(quiz); setQuizPlayerOpen(true) } : undefined}
                      >
                        <div className="quiz-info">
                          <h4>{quiz.is_pop_quiz ? 'Pop-up · ' : ''}{quiz.title}</h4>
                          <p>{quiz.questions?.length || 0} questions · {quiz.pass_percent ? `${quiz.pass_percent}% to pass · ` : ''}{quiz.max_attempts} max attempts</p>
                        </div>
                        <div className="quiz-status">
                          {locked ? (
                            <Badge variant="neutral">Locked</Badge>
                          ) : passed ? (
                            <Badge variant="success">Passed</Badge>
                          ) : attemptsUsed > 0 ? (
                            <Badge variant="warning">{attemptsUsed}/{quiz.max_attempts} attempts</Badge>
                          ) : (
                            <Badge variant="neutral">Not started</Badge>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </TabPanel>

          <TabPanel value="resources">
            <section className="tab-section">
              <h2>Resources</h2>
              <h3>Further reading</h3>
              {(course.reference_links?.length
                ? course.reference_links
                : [...new Map(courseLessons.filter((lesson) => lesson.resource_url).map((lesson) => [lesson.resource_url, { label: lesson.title, url: lesson.resource_url }])).values()]
              ).length ? (
                <ul className="further-reading-list">
                  {(course.reference_links?.length
                    ? course.reference_links
                    : [...new Map(courseLessons.filter((lesson) => lesson.resource_url).map((lesson) => [lesson.resource_url, { label: lesson.title, url: lesson.resource_url }])).values()]
                  ).map((link) => (
                    <li key={link.url}>
                      <a href={link.url} target="_blank" rel="noreferrer">
                        {link.label || link.url} <span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="📎" title="No resources" description="Resources are added by the course instructor." />
              )}
            </section>
          </TabPanel>
        </Tabs>

        {/* Lesson reading view (overlay when a lesson is selected) */}
        {selectedLesson && canAccess && (
          <Modal open={true} onOpenChange={(open) => { if (!open) setSelectedLessonId(null) }}>
            <div className="lesson-reader">
              <div className="lesson-reader__header">
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedLessonId(null)}>
                  ← Back to course
                </Button>
                <h3>{selectedLesson.title}</h3>
                {selectedLesson.estimated_minutes && (
                  <span className="lesson-minutes-badge">{selectedLesson.estimated_minutes} min</span>
                )}
              </div>
              <div className="lesson-reader__body">
                <aside className="lesson-reader__outline">
                  <h4>Contents</h4>
                  <ul>
                    {courseLessons.map((l) => {
                      const status = lessonProgressById.get(l.id) || (isLessonLocked(l) ? 'locked' : 'not_started')
                      return (
                        <li key={l.id} className={`lesson-outline-item ${status === 'complete' ? 'complete' : ''}`}>
                          <button
                            type="button"
                            className="lesson-outline-link"
                            onClick={() => setSelectedLessonId(l.id)}
                            disabled={isLessonLocked(l)}
                          >
                            <span className="lesson-outline-status">{lessonStatusIcon(status)}</span>
                            {l.title}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </aside>
                <article className="lesson-reader__content">
                  <LessonBody lesson={selectedLesson} referenceLinks={course.reference_links} />
                  <div className="lesson-reader__actions">
                    <Button type="button" variant="ghost" size="sm" disabled={lessonProgressById.get(selectedLesson.id) === 'complete'}>
                      {lessonProgressById.get(selectedLesson.id) === 'complete' ? 'Mark incomplete' : 'Mark complete'}
                    </Button>
                    <ProgressBar value={100} label="Lesson" />
                  </div>
                </article>
              </div>
            </div>
          </Modal>
        )}

        {!selectedLesson && !canAccess && !isFree && (
          <div className="course-locked">
            <EmptyState icon="🔒" title="Enroll to access this course" description="Select a plan above to unlock all lessons and quizzes." />
          </div>
        )}
      </main>
      {quizPlayerOpen && selectedQuiz && (
        <QuizPlayer
          quiz={selectedQuiz}
          open
          onOpenChange={setQuizPlayerOpen}
          onComplete={handleQuizComplete}
        />
      )}
    </div>
  )
}
