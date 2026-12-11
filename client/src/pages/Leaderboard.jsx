import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

const boards = [
  { key: 'active', title: 'Most active learners', description: 'Active study days in the last 30 days.' },
  { key: 'on_time', title: 'On-time assignment leaders', description: 'Assignments submitted by their due date.' },
  { key: 'streaks', title: 'Learning streaks', description: 'Consecutive days of learning activity.' },
  { key: 'modules', title: 'Module completions', description: 'Course modules completed.' },
]

export default function Leaderboard() {
  const [scores, setScores] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiFetch('/academy/leaderboard')
      .then((data) => {
        if (active) setScores(data)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load the leaderboard.')
      })
    return () => { active = false }
  }, [])

  return (
    <div className="page-stack">
      <section className="panel leaderboard-intro">
        <p className="eyebrow">Academy community</p>
        <h1>Student leaderboard</h1>
        <p>Celebrate steady learning, on-time work, and progress. Leaderboard profiles use usernames only.</p>
      </section>
      {error && <div className="notice error" role="alert">{error}</div>}
      {!scores && !error && <div className="panel"><p>Loading leaderboard…</p></div>}
      {scores && (
        <div className="leaderboard-grid">
          {boards.map((board) => (
            <section className="panel leaderboard-card" key={board.key}>
              <p className="eyebrow">{board.description}</p>
              <h2>{board.title}</h2>
              <ol>
                {(scores[board.key] || []).map((entry, index) => (
                  <li key={`${entry.username}-${index}`}>
                    <span className="leaderboard-rank">{String(index + 1).padStart(2, '0')}</span>
                    <span className="leaderboard-username">@{entry.username}</span>
                    <strong>{entry.value}</strong>
                  </li>
                ))}
                {scores[board.key]?.length === 0 && <li className="leaderboard-empty">No activity yet. Start learning to claim the first spot.</li>}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
