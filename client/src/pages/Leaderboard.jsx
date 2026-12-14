import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../lib/api'
import useAcademyRealtime from '../hooks/useAcademyRealtime'
import { Badge, Avatar, EmptyState, Skeleton, Button } from '../components/ui'
import LoadError from '../components/LoadError'

const SEGMENTS = [
  { key: 'global', title: 'Global', unit: 'pt', icon: '🏆' },
  { key: 'active', title: 'Active days', unit: 'day', icon: '📅' },
  { key: 'on_time', title: 'On-time assignments', unit: 'assignment', icon: '⏰' },
  { key: 'streaks', title: 'Streaks', unit: 'day', icon: '🔥' },
  { key: 'modules', title: 'Module completions', unit: 'module', icon: '✦' },
]

const SEGMENT_BOARD = {
  active: 'active',
  on_time: 'on_time',
  streaks: 'streaks',
  modules: 'modules',
}

// README podium colour order: 1st gold, 2nd bronze, 3rd silver.
const PODIUM = [
  { rank: 1, place: '1ST', medal: '🥇', color: '#FFD700', height: '290px', order: 2 },
  { rank: 2, place: '2ND', medal: '🥈', color: '#CD7F32', height: '220px', order: 1 },
  { rank: 3, place: '3RD', medal: '🥉', color: '#C0C0C0', height: '170px', order: 3 },
]

function pluralize(count, unit) {
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

function shortId(id) {
  if (!id) return '000000'
  return String(id).slice(0, 6)
}

function learnerLabel(username, id) {
  const name = (typeof username === 'string' ? username.trim() : '')
  if (name && !name.includes('@')) return name
  return `Learner #${shortId(id)}`
}

export default function Leaderboard() {
  const { user } = useAuth()
  const currentUsername = user?.username
  const [scores, setScores] = useState(null)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(true)
  const [segment, setSegment] = useState('global')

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

  const boardKey = SEGMENT_BOARD[segment]
  const boardEntries = useMemo(() => {
    if (segment === 'global') return scores?.overall || []
    return scores?.[boardKey] || []
  }, [scores, segment, boardKey])

  const streakByUser = useMemo(() => {
    const map = {}
    for (const entry of scores?.streaks || []) map[entry.username] = entry.value
    return map
  }, [scores])

  const userEntryIndex = boardEntries.findIndex((e) => e.username === currentUsername)
  const userRank = userEntryIndex >= 0 ? userEntryIndex + 1 : 0
  const userEntry = userEntryIndex >= 0 ? boardEntries[userEntryIndex] : null

  const podiumEntries = segment === 'global' ? boardEntries.slice(0, 3) : []
  const rankTableEntries = segment === 'global' ? boardEntries.slice(3) : boardEntries

  if (loading) {
    return (
      <section className="leaderboard-loading">
        <Skeleton className="skeleton-title" style={{ width: 220, height: 24 }} />
        <Skeleton className="skeleton-sub" style={{ width: 340, height: 16 }} />
        <div className="leaderboard-segmented-skeleton" />
        <div className="podium-skeletons">
          {[1, 2, 3].map((i) => (
            <div key={i} className="podium-skeleton" />
          ))}
        </div>
        <div className="ranking-skeletons">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="ranking-skeleton" />
          ))}
        </div>
      </section>
    )
  }

  if (!loading && error && !scores) {
    return <LoadError title="Could not load the leaderboard" message={error} onRetry={() => { void refresh() }} />
  }

  if (!scores) {
    return <EmptyState icon="★" title="Loading leaderboard…" description="Please wait while we fetch the rankings." />
  }

  const isGlobal = segment === 'global'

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
            aria-hidden="true"
            className="live-dot"
          />
          Live updates{lastUpdated && ` · refreshed ${lastUpdated.toLocaleTimeString()}`}
        </span>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      <div className="leaderboard-segmented">
        <span className="segmented-label">Rank by</span>
        <div className="segmented-control" role="radiogroup" aria-label="Leaderboard ranking">
          {SEGMENTS.map((seg) => {
            const active = segment === seg.key
            return (
              <button
                key={seg.key}
                type="button"
                role="radio"
                aria-checked={active}
                className={`segmented-button ${active ? 'segmented-button--active' : ''}`}
                onClick={() => setSegment(seg.key)}
              >
                <span aria-hidden="true">{seg.icon}</span>
                {seg.title}
              </button>
            )
          })}
        </div>
      </div>

      {isGlobal && (
        <>
          <section className="leaderboard-overall">
            <div className="section-header">
              <div>
                <p className="eyebrow">ALL-TIME ACADEMY POINTS</p>
                <h2>Global leaderboard</h2>
              </div>
              <span className="sub-title">Top learners · points, badges and certificates</span>
            </div>

            <div className="leaderboard-podium" aria-label="Top three students">
              {PODIUM.map((place) => {
                const entry = podiumEntries[place.rank - 1]
                const hasEntry = Boolean(entry)
                const isCentre = place.rank === 1
                return (
                  <article
                    key={place.rank}
                    className={`podium-place podium-place-${place.rank} ${hasEntry ? 'podium-place--filled' : 'podium-place--empty'} ${isCentre ? 'podium-place--centre' : ''}`}
                    style={{ minHeight: place.height }}
                  >
                    <div className="podium-steps" />
                    <span className="podium-medal" aria-hidden="true" style={{ color: place.color }}>
                      {place.medal}
                    </span>
                    <span className="podium-rank" style={{ color: place.color }}>{place.place}</span>
                    {hasEntry ? (
                      <>
                        <div className="podium-avatar">
                          <Avatar
                            src=""
                            alt={learnerLabel(entry.username)}
                            size="lg"
                            status={entry.username === currentUsername}
                          />
                        </div>
                        <strong className="podium-username" title={entry.username}>
                          {learnerLabel(entry.username)}
                        </strong>
                        <span className="podium-points" style={{ color: place.color }}>
                          {entry.points.toLocaleString()}
                          <small>Pts</small>
                        </span>
                        <span className="podium-awards">
                          <Badge variant="neutral">{entry.badges} badges</Badge>{' '}
                          <Badge variant="neutral">{entry.certificates} certs</Badge>
                        </span>
                      </>
                    ) : (
                      <div className="podium-empty">
                        <span className="podium-empty-kicker">Open spot</span>
                        <span className="podium-empty-body">Be the first to claim {place.place.toLowerCase()}.</span>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>

            {rankTableEntries.length > 0 && (
              <div className="rankings-list" aria-label="Ranks 4 and below">
                {rankTableEntries.map((entry, index) => {
                  const rank = index + 4
                  const isMine = entry.username === currentUsername
                  const streak = streakByUser[entry.username] || 0
                  return (
                    <div
                      key={entry.username}
                      className={`ranking-row ${isMine ? 'ranking-row--mine' : ''}`}
                    >
                      <span className="ranking-number">{String(rank).padStart(2, '0')}</span>
                      <div className="ranking-avatar">
                        <Avatar
                          src=""
                          alt={learnerLabel(entry.username)}
                          size="md"
                          status={isMine}
                        />
                      </div>
                      <span className="ranking-username" title={entry.username}>
                        {learnerLabel(entry.username)}
                      </span>
                      <div className="ranking-meta">
                        <span className="ranking-streak" title={`${pluralize(streak, 'day')} streak`}>
                          {streak} day{streak !== 1 ? 's' : ''} streak
                        </span>
                      </div>
                      <div className="ranking-awards">
                        <Badge variant="neutral">{entry.badges} badges</Badge>{' '}
                        <Badge variant="neutral">{entry.certificates} certs</Badge>
                      </div>
                      <strong className={`ranking-points ${isMine ? 'ranking-points--mine' : ''}`}>
                        {entry.points.toLocaleString()} Pts
                      </strong>
                    </div>
                  )
                })}
              </div>
            )}

            {rankTableEntries.length === 0 && podiumEntries.length > 0 && (
              <EmptyState
                icon="★"
                title="No more learners yet"
                description="The top three take the podium. Complete a lesson or pass a quiz to appear here."
              />
            )}
          </section>
        </>
      )}

      {!isGlobal && (
        <section className="leaderboard-special">
          <div className="section-header">
            <div>
              <p className="eyebrow">SPECIAL RANKING</p>
              <h2>{SEGMENTS.find((s) => s.key === segment)?.title}</h2>
            </div>
          </div>
          {boardEntries.length > 0 ? (
            <div className="rankings-list" aria-label={`Top ${SEGMENTS.find((s) => s.key === segment)?.title}`}>
              {boardEntries.map((entry, index) => {
                const rank = index + 1
                const isMine = entry.username === currentUsername
                return (
                  <div
                    key={entry.username}
                    className={`ranking-row ${isMine ? 'ranking-row--mine' : ''}`}
                  >
                    <span className="ranking-number">{String(rank).padStart(2, '0')}</span>
                    <div className="ranking-avatar">
                      <Avatar src="" alt={learnerLabel(entry.username)} size="md" status={isMine} />
                    </div>
                    <span className="ranking-username" title={entry.username}>
                      {learnerLabel(entry.username)}
                    </span>
                    <strong className={`ranking-points ${isMine ? 'ranking-points--mine' : ''}`}>
                      {pluralize(entry.value, SEGMENTS.find((s) => s.key === segment)?.unit)}
                    </strong>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon="★"
              title="No activity yet"
              description="No learners have activity in this ranking. Start learning to appear here."
            />
          )}
        </section>
      )}

      {currentUsername && userRank > 0 && (
        <div className="your-rank-bar" aria-label="Your rank">
          <span className="your-rank-label">Your rank</span>
          <span className="your-rank-number">#{userRank}</span>
          <span className="your-rank-points">
            {isGlobal ? userEntry.points.toLocaleString() + ' Pts' : pluralize(userEntry.value, SEGMENTS.find((s) => s.key === segment)?.unit)}
          </span>
          <Button variant="ghost" size="sm" onClick={() => void refresh()}>
            <span aria-hidden="true">↻</span>
          </Button>
        </div>
      )}
    </div>
  )
}
