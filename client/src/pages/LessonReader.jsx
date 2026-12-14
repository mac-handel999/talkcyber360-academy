import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { Button, Badge, EmptyState, Skeleton, ProgressBar } from '../components/ui'
import LessonBody from '../components/LessonBody'
import LoadError from '../components/LoadError'

export default function LessonReader() {
  const { courseId, lessonId } = useParams()
  const navigate = useNavigate()
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [lessons, setLessons] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [progress, setProgress] = useState([])
  const [access, setAccess] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [courseData, accessData, moduleList, lessonList, quizList, progressList] = await Promise.all([
        apiFetch(`/courses/${courseId}`),
        apiFetch(`/enrollments/access?course_id=${courseId}`),
        apiFetch('/courses/modules'),
        apiFetch('/courses/lessons'),
        apiFetch('/courses/quizzes'),
        apiFetch('/courses/lessons/progress').catch(() => []),
      ])
      setCourse(courseData)
      setAccess(accessData)
      const courseModules = moduleList.filter((m) => m.course_id === courseId)
      setModules(courseModules)
      setLessons(lessonList.filter((l) => l.course_id === courseId))
      setQuizzes(quizList.filter((q) => courseModules.some((m) => m.id === q.module_id)))
      setProgress(progressList || [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load lesson.')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => { void refresh() }, [refresh])

  const lesson = useMemo(() => lessons.find((l) => l.id === lessonId), [lessons, lessonId])

  const sortedLessons = useMemo(() => {
    return [...lessons].sort((a, b) => {
      const moduleA = modules.find((m) => m.id === a.module_id)
      const moduleB = modules.find((m) => m.id === b.module_id)
      const orderA = moduleA?.order_index ?? 999
      const orderB = moduleB?.order_index ?? 999
      if (orderA !== orderB) return orderA - orderB
      return (a.order_index ?? 0) - (b.order_index ?? 0)
    })
  }, [lessons, modules])

  const currentIndex = useMemo(() => sortedLessons.findIndex((l) => l.id === lessonId), [sortedLessons, lessonId])
  const prevLesson = currentIndex > 0 ? sortedLessons[currentIndex - 1] : null
  const nextLesson = currentIndex < sortedLessons.length - 1 ? sortedLessons[currentIndex + 1] : null

  const lessonProgress = useMemo(() => {
    const p = progress.find((pr) => pr.lesson_id === lessonId)
    return p?.status || 'not_started'
  }, [progress, lessonId])

  const markComplete = useCallback(async () => {
    try {
      await apiFetch(`/courses/lessons/${lessonId}/progress`, {
        method: 'POST',
        body: JSON.stringify({ status: 'completed' }),
      })
      await refresh()
    } catch {
      // ignore
    }
  }, [lessonId, refresh])

  const moduleProgress = useCallback((moduleId) => {
    const moduleLessons = lessons.filter((l) => l.module_id === moduleId)
    const completed = moduleLessons.filter((l) => progress.some((p) => p.lesson_id === l.id && p.status === 'completed')).length
    return { completed, total: moduleLessons.length }
  }, [lessons, progress])

  if (loading) {
    return (
      <div className="lesson-reader-loading" style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar style={{ width: 40, height: 40 }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading lesson…</p>
      </div>
    )
  }

  if (error) {
    return <LoadError title="Could not load lesson" message={error} onRetry={() => { void refresh() }} />
  }

  if (!lesson) {
    return (
      <EmptyState
        icon="📖"
        title="Lesson not found"
        description="The lesson you're looking for doesn't exist or may have been removed."
      />
    )
  }

  return (
    <div className="lesson-reader-page">
      <div className="lesson-reader-breadcrumb">
        <Link to={`/courses/${courseId}`}>{course?.course_name || 'Course'}</Link>
        <span className="breadcrumb-sep">›</span>
        <span>{lesson.title}</span>
      </div>

      <div className="lesson-reader-layout">
        {/* Left sidebar — full outline */}
        <aside className="lesson-reader-sidebar">
          <div className="lesson-reader-sidebar-header">
            <h2 className="lesson-reader-sidebar-title">{course?.course_name || 'Course'}</h2>
            <ProgressBar value={progress.length > 0 ? Math.round((progress.filter((p) => p.status === 'completed').length / lessons.length) * 100) : 0} />
            <span className="lesson-reader-progress-text">
              {progress.filter((p) => p.status === 'completed').length} / {lessons.length} completed
            </span>
          </div>
          <nav className="lesson-reader-outline">
            {modules.map((module) => {
              const moduleLessons = lessons.filter((l) => l.module_id === module.id).sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
              const mp = moduleProgress(module.id)
              return (
                <div key={module.id} className="lesson-reader-module">
                  <div className="lesson-reader-module-header">
                    <span className="lesson-reader-module-title">{module.title}</span>
                    <span className="lesson-reader-module-progress">{mp.completed}/{mp.total}</span>
                  </div>
                  <ul className="lesson-reader-lesson-list">
                    {moduleLessons.map((l) => {
                      const lp = progress.find((p) => p.lesson_id === l.id)
                      const status = lp?.status || 'not_started'
                      const isCurrent = l.id === lessonId
                      return (
                        <li key={l.id}>
                          <Link
                            to={`/courses/${courseId}/learn/${l.id}`}
                            className={`lesson-reader-lesson-item ${isCurrent ? 'lesson-reader-lesson-item--current' : ''}`}
                          >
                            <span className="lesson-reader-lesson-icon">
                              {status === 'completed' ? '✓' : status === 'in_progress' ? '◐' : '○'}
                            </span>
                            <span className="lesson-reader-lesson-title">{l.title}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </nav>
        </aside>

        {/* Main area — lesson content */}
        <main className="lesson-reader-main">
          <div className="lesson-reader-header">
            <h1 className="lesson-reader-title">{lesson.title}</h1>
            {lesson.estimated_minutes && (
              <span className="lesson-reader-meta">{lesson.estimated_minutes} min read</span>
            )}
          </div>

          <LessonBody lesson={lesson} referenceLinks={lesson.reference_links} />

          {/* Missing content message */}
          {!lesson.content && !lesson.illustration_svg && !lesson.image_url && (
            <div className="lesson-reader-missing">
              <p>Content for this lesson is being prepared. Check back soon.</p>
            </div>
          )}

          <div className="lesson-reader-nav">
            {prevLesson ? (
              <Button variant="outline" size="md" onClick={() => navigate(`/courses/${courseId}/learn/${prevLesson.id}`)}>
                ← Previous
              </Button>
            ) : (
              <div />
            )}
            <Button variant="primary" size="md" onClick={markComplete}>
              {lessonProgress === 'completed' ? '✓ Completed' : 'Mark complete'}
            </Button>
            {nextLesson ? (
              <Button variant="outline" size="md" onClick={() => navigate(`/courses/${courseId}/learn/${nextLesson.id}`)}>
                Next →
              </Button>
            ) : (
              <div />
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
