import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../../lib/api'
import { Button, Badge, ProgressRing } from '.'
import { Modal, ModalHeader, ModalBody, ModalFooter } from './Modal'

const PASS_SCORE_PCT = 70

export default function QuizPlayer({ quiz, open, onOpenChange, onComplete }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [showingResult, setShowingResult] = useState(false)
  const [selectedChoice, setSelectedChoice] = useState(null)
  const [attemptsError, setAttemptsError] = useState(null)

  const questions = useMemo(
    () => (quiz.questions || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    [quiz.questions]
  )
  const attemptsUsed = quiz.attempts ? quiz.attempts.length : 0
  const attemptsRemaining = Math.max(0, (quiz.max_attempts || 3) - attemptsUsed)
  const currentQuestion = questions[currentIndex]
  const isLast = currentIndex >= questions.length - 1

  const reset = useCallback(() => {
    setCurrentIndex(0)
    setAnswers({})
    setResult(null)
    setShowingResult(false)
    setSelectedChoice(null)
    setAttemptsError(null)
  }, [])

  const selectAnswer = useCallback((index) => {
    setSelectedChoice(index)
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: index }))
  }, [currentQuestion.id])

  const submitQuiz = useCallback(async () => {
    if (questions.length === 0) return
    const answerPayload = questions.map((q) => ({
      question_id: q.id,
      choice_index: answers[q.id],
    }))
    if (answerPayload.some((a) => a.choice_index === undefined)) {
      setAttemptsError('Answer every question before submitting.')
      return
    }
    setSubmitting(true)
    setAttemptsError(null)
    try {
      const data = await apiFetch(`/courses/quizzes/${quiz.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ answers: answerPayload }),
      })
      setResult(data)
      setShowingResult(true)
      if (onComplete) onComplete(data)
    } catch (err) {
      setAttemptsError(err.message || 'Could not submit the quiz.')
    } finally {
      setSubmitting(false)
    }
  }, [questions, answers, quiz.id, onComplete])

  const goNext = useCallback(() => {
    if (showingResult) return
    if (currentQuestion && answers[currentQuestion.id] === undefined) return
    if (isLast) {
      void submitQuiz()
    } else {
      const nextIndex = currentIndex + 1
      setCurrentIndex(nextIndex)
      setSelectedChoice(answers[questions[nextIndex]?.id] ?? null)
    }
  }, [currentQuestion, answers, isLast, questions, showingResult, submitQuiz, currentIndex])

  const handleKeyDown = useCallback(
    (e) => {
      if (!open || showingResult || !currentQuestion) return
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault()
        selectAnswer(Number(e.key) - 1)
      }
      if ((e.key === 'Enter' || e.key === ' ') && selectedChoice !== null) {
        e.preventDefault()
        goNext()
      }
      if (e.key === 'ArrowRight' && selectedChoice !== null && !isLast) {
        e.preventDefault()
        goNext()
      }
      if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault()
        const prevIndex = currentIndex - 1
        setCurrentIndex(prevIndex)
        setSelectedChoice(answers[questions[prevIndex]?.id] ?? null)
      }
    },
    [open, showingResult, currentQuestion, selectedChoice, isLast, currentIndex, answers, questions, selectAnswer, goNext]
  )

  useEffect(() => {
    if (open) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, handleKeyDown])

  const handleRetry = () => {
    if (attemptsRemaining <= 0) return
    reset()
  }

  const handleClose = () => {
    onOpenChange(false)
  }

  if (!open) return null

  const scorePct = result ? Math.round((result.score / result.total_questions) * 100) : 0
  const passed = result ? scorePct >= PASS_SCORE_PCT : false

  return (
    <Modal open={open} onOpenChange={handleClose} className="ui-quiz-player">
      <ModalHeader title={quiz.title} onClose={handleClose} />
      <ModalBody className="ui-quiz-player__body">
        {showingResult ? (
          <div className="ui-quiz-result">
            <div className="ui-quiz-result__header">
              <ProgressRing
                value={scorePct}
                size={110}
                thickness={8}
                label={`${scorePct}%`}
                className={`ui-quiz-ring ${passed ? 'ui-quiz-ring--pass' : 'ui-quiz-ring--fail'}`}
              />
              <div className="ui-quiz-result__outcome">
                <h2>{passed ? 'Passed!' : 'Not passed yet.'}</h2>
                <p>
                  Score {result.score} of {result.total_questions}.{' '}
                  {passed ? 'You met the 70% passing mark.' : 'You need 70% or higher to pass.'}
                </p>
                {passed && <Badge variant="success">Badge earned</Badge>}
              </div>
            </div>

            <div className="ui-quiz-confetti" aria-hidden="true" />

            <div className="ui-quiz-result__review">
              <h3>Review</h3>
              {result.answers.map((answer) => {
                const question = questions.find((q) => q.id === answer.question_id)
                const userChoice = question?.choices?.[answer.choice_index ?? -1]
                return (
                  <div key={answer.question_id} className={`ui-quiz-review-item ${answer.correct ? 'ui-quiz-review--correct' : 'ui-quiz-review--incorrect'}`}>
                    <div className="ui-quiz-review__question">{question?.prompt}</div>
                    <div className="ui-quiz-review__answer">
                      <span className="ui-quiz-review__badge">{answer.correct ? 'Correct' : 'Incorrect'}</span>
                      {userChoice !== undefined && <span className="ui-quiz-review__choice">Your answer: {userChoice}</span>}
                    </div>
                    {answer.explanation && <p className="ui-quiz-review__explanation">{answer.explanation}</p>}
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="ui-quiz-play">
            <div className="ui-quiz-play__header">
              <span className="ui-quiz-play__eyebrow">
                {quiz.is_pop_quiz ? 'Pop-up knowledge check' : 'Module quiz'}
              </span>
              <h3>{currentQuestion?.prompt || quiz.title}</h3>
              <span className="ui-quiz-play__progress">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="ui-quiz-play__attempts">
                Attempt {attemptsUsed + 1} of {quiz.max_attempts}
              </span>
            </div>

            {attemptsError && <p className="ui-quiz-play__error">{attemptsError}</p>}

            {currentQuestion && (
              <div className="ui-quiz-play__question-card">
                <p className="ui-quiz-play__question-text">{currentQuestion.prompt}</p>
                <div className="ui-quiz-play__choices">
                  {currentQuestion.choices.map((choice, choiceIndex) => {
                    const isSelected = selectedChoice === choiceIndex
                    const isDisabled = showingResult || submitting
                    return (
                      <button
                        key={choiceIndex}
                        type="button"
                        className={`ui-quiz-choice ${isSelected ? 'ui-quiz-choice--selected' : ''} ${isDisabled ? 'ui-quiz-choice--disabled' : ''}`}
                        onClick={() => selectAnswer(choiceIndex)}
                        disabled={isDisabled}
                        aria-pressed={isSelected}
                        data-index={choiceIndex}
                      >
                        <span className="ui-quiz-choice__key">{String.fromCharCode(65 + choiceIndex)}</span>
                        <span className="ui-quiz-choice__text">{choice}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="ui-quiz-play__hint">
                  Press 1-4 to choose an answer. {isLast ? 'Submit when ready.' : 'Select an answer, then Next.'}
                </p>
              </div>
            )}

            <div className="ui-quiz-play__controls">
              {currentIndex > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setCurrentIndex((i) => i - 1)}>
                  ← Previous
                </Button>
              )}
              {currentQuestion && selectedChoice === null ? (
                <Button type="button" variant="primary" size="sm" disabled>
                  {isLast ? 'Submit quiz' : 'Next question'}
                </Button>
              ) : (
                <Button type="button" variant="primary" size="sm" onClick={goNext} disabled={submitting}>
                  {submitting ? 'Submitting…' : isLast ? 'Submit quiz' : 'Next question'}
                </Button>
              )}
            </div>
          </div>
        )}
      </ModalBody>
      <ModalFooter className="ui-quiz-player__footer">
        {showingResult ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={handleRetry} disabled={attemptsRemaining <= 0}>
              {attemptsRemaining <= 0 ? 'No attempts left' : 'Retry quiz'}
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleClose}>
              {passed ? 'Continue' : 'Close'}
            </Button>
          </>
        ) : (
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            Exit quiz
          </Button>
        )}
      </ModalFooter>
    </Modal>
  )
}
