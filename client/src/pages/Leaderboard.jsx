import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { Card, Badge, Avatar, StatTile, EmptyState, Skeleton, Button } from '../components/ui'
import LoadError from '../components/LoadError'
import { safePublicLabel } from '../lib/displayName'

const boards = [
  { key: 'active', title: 'Active days', unit: 'days', icon: '📅' },
  { key: 'on_time', title: 'On-time assignments', unit: 'submitted', icon: '⏰' },
  { key: 'streaks', title: 'Learning streaks', unit: 'days', icon: '🔥' },
  { key: 'modules', title: 'Module completions', unit: 'modules', icon: '✦' },
]

export default function Leaderboard() {
  const { user } = useAuth()
  const [scores, setScores] = useState(null)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiFetch('/academy/leaderboard')
      setScores(data)
      setLastUpdated(new Date())
      setError('')
    } catch (requestError) {
      console.error('Could not refresh the academy leaderboard.', requestError)
      setError(requestError.message || 'Could not load the leaderboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])
  useAcademyRealtime(refresh, { channelName: 'academy-leaderboard', userId: user?.id })

  const overall = scores?.overall || []
  const podium = overall.slice(0, 3)
  const userRank = user ? overall.findIndex((entry) => entry.username === user.username) + 1 : 0
  const userEntry = user ? overall.find((entry) => entry.username === user.username) : null
  const userPoints = userEntry ? userEntry.points : 0

  const podiumConfig = {
    1: { place: 'CHAMPION', color: '#ffca4a', height: '260px', minHeight: '260px' },
    2: { place: '2ND', color: '#cd7f32', height: '200px', minHeight: '200px' },
    3: { place: '3RD', color: '#c0c6d1', height: '165px', minHeight: '165px' },
  }

  if (loading) {
    return (
      <section className="leaderboard-loading">
        <Skeleton className="skeleton-title" style={{ width: 200, height: 24 }} />
        <Skeleton className="skeleton-sub" style={{ width: 320, height: 16 }} />
        <div className="podium-skeletons">
          {[1, 2, 3].map((i) => (
            <div key={i} className="podium-skeleton" />
          ))}
        </div>
      </section>
    )
  }

  if (!loading && error && !scores) {
    return <LoadError title="Could not load the leaderboard" message={error} onRetry={() => { void refresh() }} />
  }

  return (
    <div className="leaderboard-page">
      <section className="leaderboard-intro">
        <div className="intro-copy">
          <p className="eyebrow">ACADEMY COMMUNITY · LIVE RANKINGS</p>
          <h1>Cyber champions</h1>
          <p>Earn points by learning consistently, completing modules, passing quizzes, and submitting work on time.</p>
        </div>
        <span className="leaderboard-live">
          <span
            style={{
              display: 'inline-block',
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--success)',
              boxShadow: '0 0 12px rgba(34, 197, 94, 0.75)',
              animation: 'pulse 2s infinite',
            }}
          />
          Live updates{lastUpdated && ` · refreshed ${lastUpdated.toLocaleTimeString()}`}
        </span>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      {!scores && !error && (
        <EmptyState icon="★" title="Loading leaderboard…" description="Please wait while we fetch the rankings." />
      )}

      {scores && (
        <>
          <section className="leaderboard-overall">
            <div className="section-header">
              <div>
                <p className="eyebrow">ALL-TIME ACADEMY POINTS</p>
                <h2>Global leaderboard</h2>
              </div>
              <span className="sub-title">Top learners · points, badges and certificates</span>
            </div>

            {podium.length > 0 ? (
              <div className="leaderboard-podium" aria-label="Top three students">
                {[podium[1], podium[0], podium[2]].filter(Boolean).map((entry) => {
                  const rank = overall.indexOf(entry) + 1
                  const config = podiumConfig[rank]
                  return (
                    <article
                      key={entry.username}
                      className={`podium-place podium-place-${rank}`}
                      style={{ minHeight: config.minHeight }}
                    >
                      <div className="podium-steps" />
                      <span className="podium-stars" aria-hidden="true">{rank === 1 ? '★ ★ ★' : '★'}</span>
                      <span className="podium-rank" style={{ color: config.color }}>{config.place}</span>
                      <div className="podium-avatar">
                        <Avatar src="" alt={safePublicLabel(entry.username)} size="lg" status={true} />
                      </div>
                      <strong className="podium-username">@{safePublicLabel(entry.username)}</strong>
                      <span className="podium-points" style={{ color: config.color }}>
                        {entry.points.toLocaleString()}
                        <small>Pts</small>
                      </span>
                      <span className="podium-awards">
                        <Badge variant="neutral">{entry.badges} badges</Badge>{' '}
                        <Badge variant="neutral">{entry.certificates} certs</Badge>
                      </span>
                    </article>
                  )
                })}
              </div>
            ) : (
              <EmptyState
                icon="★"
                title="No points yet"
                description="Complete a lesson or pass a quiz to claim the first place."
              />
            )}

            {overall.length > 3 && (
              <div className="rankings-list">
                {overall.slice(3).map((entry, index) => {
                  const rank = index + 4
                  return (
                    <div key={entry.username} className="ranking-row">
                      <span className="ranking-number">{String(rank).padStart(2, '0')}</span>
                      <div className="ranking-avatar">
                        <Avatar src="" alt={safePublicLabel(entry.username)} size="md" status={true} />
                      </div>
                      <span className="ranking-username">@{safePublicLabel(entry.username)}</span>
                      <div className="ranking-awards">
                        <Badge variant="neutral">{entry.badges}</Badge>
                        <Badge variant="neutral">{entry.certificates}</Badge>
                      </div>
                      <strong className="ranking-points">{entry.points.toLocaleString()} Pts</strong>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="leaderboard-metrics">
            <p className="eyebrow">SPECIAL RANKINGS</p>
            <div className="metrics-grid">
              {boards.map((board) => (
                <Card key={board.key} hoverable className="metric-card">
                  <div className="metric-header">
                    <span className="metric-icon">{board.icon}</span>
                    <h3>{board.title}</h3>
                  </div>
                  <div className="metric-list">
                    {(scores[board.key] || []).map((entry, index) => (
                      <div key={`${entry.username}-${index}`} className="metric-row">
                        <span className="metric-rank">{String(index + 1).padStart(2, '0')}</span>
                        <div className="metric-user">
                          <Avatar src="" alt={safePublicLabel(entry.username)} size="sm" status={true} />
                          <span>@{safePublicLabel(entry.username)}</span>
                        </div>
                        <strong className="metric-value">{entry.value} <span>{board.unit}</span></strong>
                      </div>
                    ))}
                    {scores[board.key]?.length === 0 && (
                      <div className="metric-empty">No activity yet.</div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>

          {user && userRank > 0 && (
            <div className="your-rank-bar">
              <span className="your-rank-label">Your rank</span>
              <span className="your-rank-number">#{userRank}</span>
              <span className="your-rank-points">{userPoints.toLocaleString()} Pts</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
