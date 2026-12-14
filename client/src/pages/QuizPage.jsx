import { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { Button, Badge, EmptyState, Skeleton, QuizPlayer } from '../components/ui'
import LoadError from '../components/LoadError'

export default function QuizPage() {
  const { courseId, quizId } = useParams()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const quizzes = await apiFetch('/courses/quizzes')
      const found = quizzes.find((q) => q.id === quizId)
      if (!found) throw new Error('Quiz not found.')
      setQuiz(found)
    } catch (requestError) {
      setError(requestError.message || 'Could not load quiz.')
    } finally {
      setLoading(false)
    }
  }, [quizId])

  useEffect(() => { void refresh() }, [refresh])

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar style={{ width: 40, height: 40 }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading quiz…</p>
      </div>
    )
  }

  if (error) {
    return <LoadError title="Could not load quiz" message={error} onRetry={() => { void refresh() }} />
  }

  if (!quiz) {
    return <EmptyState icon="❓" title="Quiz not found" description="The quiz you're looking for doesn't exist." />
  }

  return (
    <div className="quiz-page">
      <div className="quiz-page-header">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/courses/${courseId}`)}>
          ← Back to course
        </Button>
        <h1>{quiz.title}</h1>
        <p>{quiz.description || 'Complete this quiz to test your knowledge.'}</p>
      </div>
      <div className="quiz-page-body">
        <QuizPlayer quiz={quiz} open={true} onOpenChange={() => navigate(`/courses/${courseId}`)} onComplete={(res) => setResult(res)} />
      </div>
      {result && (
        <div className="quiz-page-result">
          <Button variant="primary" size="md" onClick={() => navigate(`/courses/${courseId}`)}>
            Return to course
          </Button>
        </div>
      )}
    </div>
  )
}
