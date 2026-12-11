import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'

const boards = [
  { key: 'active', title: 'Active days', unit: 'days' },
  { key: 'on_time', title: 'On-time assignments', unit: 'submitted' },
  { key: 'streaks', title: 'Learning streaks', unit: 'days' },
  { key: 'modules', title: 'Module completions', unit: 'modules' },
]

export default function Leaderboard() {
  const { user } = useAuth()
  const [scores, setScores] = useState(null)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)

  const refresh = useCallback(async () => {
    try {
      setScores(await apiFetch('/academy/leaderboard'))
      setLastUpdated(new Date())
      setError('')
    } catch (requestError) {
      console.error('Could not refresh the academy leaderboard.', requestError)
      setError(requestError.message || 'Could not load the leaderboard.')
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  useAcademyRealtime(refresh, { channelName: 'academy-leaderboard', userId: user?.id })

  const overall = scores?.overall || []
  const podium = overall.slice(0, 3)

  return (
    <div className="page-stack">
      <section className="panel leaderboard-intro">
        <div>
          <p className="eyebrow">Academy community · live rankings</p>
          <h1>Cyber champions</h1>
          <p>Earn points by learning consistently, completing modules, passing quizzes, and submitting work on time.</p>
        </div>
        <span className="leaderboard-live"><i /> Live updates{lastUpdated && ` · refreshed ${lastUpdated.toLocaleTimeString()}`}</span>
      </section>
      {error && <div className="notice error" role="alert">{error}</div>}
      {!scores && !error && <div className="panel"><p>Loading leaderboard…</p></div>}
      {scores && (
        <>
          <section className="panel leaderboard-overall">
            <div className="leaderboard-section-heading">
              <div>
                <p className="eyebrow">All-time academy points</p>
                <h2>Global leaderboard</h2>
              </div>
              <span>Top learners · points, badges and certificates</span>
            </div>
            {podium.length ? (
              <div className="leaderboard-podium" aria-label="Top three students">
                {[podium[1], podium[0], podium[2]].filter(Boolean).map((entry) => {
                  const rank = overall.indexOf(entry) + 1
                  return (
                    <article className={`podium-place podium-place-${rank}`} key={entry.username}>
                      <span className="podium-stars" aria-hidden="true">{rank === 1 ? '★ ★ ★' : '★'}</span>
                      <span className="podium-rank">{rank === 1 ? 'CHAMPION' : `#${rank}`}</span>
                      <strong className="podium-username">@{entry.username}</strong>
                      <span className="podium-points">{entry.points.toLocaleString()} <small>Pts</small></span>
                      <span className="podium-awards">✦ {entry.badges} badges · ▤ {entry.certificates} certs</span>
                    </article>
                  )
                })}
              </div>
            ) : (
              <p className="leaderboard-empty">No points yet. Complete a lesson or pass a quiz to claim the first place.</p>
            )}
            {overall.length > 3 && (
              <ol className="leaderboard-rankings" start={4}>
                {overall.slice(3).map((entry, index) => (
                  <li key={entry.username}>
                    <span className="leaderboard-rank">{String(index + 4).padStart(2, '0')}</span>
                    <span className="leaderboard-username">@{entry.username}</span>
                    <span className="ranking-awards">✦ {entry.badges} · ▤ {entry.certificates}</span>
                    <strong>{entry.points.toLocaleString()} Pts</strong>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <div className="leaderboard-grid leaderboard-metrics">
            {boards.map((board) => (
              <section className="panel leaderboard-card" key={board.key}>
                <p className="eyebrow">Special rankings</p>
                <h2>{board.title}</h2>
                <ol>
                  {(scores[board.key] || []).map((entry, index) => (
                    <li key={`${entry.username}-${index}`}>
                      <span className="leaderboard-rank">{String(index + 1).padStart(2, '0')}</span>
                      <span className="leaderboard-username">@{entry.username}</span>
                      <strong>{entry.value} <small>{board.unit}</small></strong>
                    </li>
                  ))}
                  {scores[board.key]?.length === 0 && <li className="leaderboard-empty">No activity yet.</li>}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
