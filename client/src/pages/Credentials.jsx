import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import {
  Button,
  Badge,
  Card,
  EmptyState,
  Avatar,
  Tabs,
  Tab,
  TabPanel,
} from '../components/ui'
import LoadError from '../components/LoadError'
import { safePublicLabel } from '../lib/displayName'

const POINTS_PER_BADGE = 100

function badgeColor(title) {
  let hash = 0
  for (let i = 0; i < title.length; i++) {
    hash = (hash << 5) - hash + title.charCodeAt(i)
    hash |= 0
  }
  const hue = Math.abs(hash) % 360
  return `hsl(${hue}, 70%, 55%)`
}

export default function Credentials() {
  const [awards, setAwards] = useState({ badges: [], certificates: [], points: 0 })
  const [activeTab, setActiveTab] = useState('badges')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [copying, setCopying] = new Map()

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch('/academy/awards/mine')
      setAwards(data || { badges: [], certificates: [], points: 0 })
      setLoadError('')
    } catch (requestError) {
      setLoadError(requestError.message || 'Could not load your credentials.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const copyLink = useCallback(async (publicId) => {
    setCopying((prev) => new Map(prev).set(publicId, true))
    try {
      const url = `${window.location.origin}/certificates/${publicId}`
      await navigator.clipboard.writeText(url)
    } catch (err) {
      // clipboard unavailable; ignore
    } finally {
      setCopying((prev) => {
        const next = new Map(prev)
        next.delete(publicId)
        return next
      })
    }
  }, [])

  const downloadPdf = useCallback(async (kind, publicId) => {
    try {
      const url = `/academy/${kind === 'badge' ? 'badges' : 'certificates'}/${publicId}/download`
      const link = document.createElement('a')
      link.href = url
      link.download = `talkcyber360-${kind}-${publicId}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      // ignore
    }
  }, [])

  const resubmitCertificate = useCallback(async (certificate) => {
    try {
      await apiFetch(`/academy/certificates/${certificate.id}/resubmit`, {
        method: 'POST',
      })
      await refresh()
    } catch (err) {
      setError(err.message || 'Could not resubmit certificate.')
    }
  }, [refresh])

  if (loading) {
    return (
      <section className="credentials-loading">
        <div style={{ display: 'grid', placeItems: 'center', height: '50vh', gap: 12 }}>
          <div className="ui-skeleton" style={{ width: 40, height: 40, borderRadius: '50%' }} />
          <p style={{ color: 'var(--text-secondary)' }}>Loading your credentials…</p>
        </div>
      </section>
    )
  }

  if (loadError) {
    return <LoadError title="Could not load your credentials" message={loadError} onRetry={() => { void refresh() }} />
  }

  const { badges = [], certificates = [], points = 0 } = awards

  return (
    <div className="credentials-page">
      <section className="credentials-header">
        <div className="header-copy">
          <p className="eyebrow">TalkCyber360 Academy · Credentials</p>
          <h1>Badges &amp; Certificates</h1>
          <p>Your verified achievements. Share certificates and badges with employers and on your CV.</p>
        </div>
        <div className="header-stats">
          <div className="stat">
            <span className="stat-value">{badges.length}</span>
            <span className="stat-label">Badges earned</span>
          </div>
          <div className="stat">
            <span className="stat-value">{certificates.filter((c) => c.status === 'approved').length}</span>
            <span className="stat-label">Certificates approved</span>
          </div>
          <div className="stat">
            <span className="stat-value">{points.toLocaleString()}</span>
            <span className="stat-label">Total points</span>
          </div>
        </div>
      </section>

      {error && <div className="notice error" role="alert">{error}</div>}

      <Tabs defaultValue="badges" value={activeTab} onValueChange={setActiveTab} className="credentials-tabs">
        <Tab value="badges">Module badges</Tab>
        <Tab value="certificates">Course certificates</Tab>
        <Tab value="verification">Verification links</Tab>

        <TabPanel value="badges" className="credentials-tabpanel">
          <section className="tab-section">
            <div className="section-header">
              <div>
                <p className="eyebrow">Module badges</p>
                <h3>Earned badges</h3>
              </div>
              <p>{badges.length} badge{badges.length !== 1 ? 's' : ''} earned · {POINTS_PER_BADGE} points each</p>
            </div>
            {badges.length === 0 ? (
              <EmptyState
                icon="✦"
                title="No badges yet"
                description="Complete a module and pass each quiz with 70%+ to earn your first badge. Each badge is worth 100 points."
              />
            ) : (
              <div className="badge-grid">
                {badges.map((badge) => {
                  const module = badge.course_modules || {}
                  const course = module.courses || {}
                  const color = badgeColor(module.title || badge.id)
                  const publicId = badge.public_id
                  return (
                    <Card key={badge.id} hoverable className="badge-card">
                      <div className="badge-card__art">
                        <div className="badge-shield" style={{ background: color }} aria-hidden="true">
                          <Avatar
                            src=""
                            alt={safePublicLabel(badge.student?.username, 'Badge')}
                            size="sm"
                            className="badge-avatar-initials"
                          />
                        </div>
                        <span className="badge-points">+{POINTS_PER_BADGE}</span>
                      </div>
                      <div className="badge-card__body">
                        <h4 className="badge-card__title">{module.title || 'Module badge'}</h4>
                        <p className="badge-card__course">
                          {course.course_code} · {course.course_name || 'Course'}
                        </p>
                        <time className="badge-card__date">
                          Earned {new Date(badge.earned_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                        </time>
                        <div className="badge-card__actions">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => downloadPdf('badge', publicId)}
                            disabled={copying.has(publicId)}
                          >
                            Download PDF
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => copyLink(publicId)}
                            disabled={copying.has(publicId)}
                          >
                            {copying.get(publicId) ? 'Copied!' : 'Share link'}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </TabPanel>

        <TabPanel value="certificates" className="credentials-tabpanel">
          <section className="tab-section">
            <div className="section-header">
              <div>
                <p className="eyebrow">Course certificates</p>
                <h3>Your certificates</h3>
              </div>
              <p>Submit for staff review once you complete all modules in a course.</p>
            </div>
            {certificates.length === 0 ? (
              <EmptyState
                icon="📜"
                title="No certificates yet"
                description="Complete every module in a course and submit your certificate for review."
              />
            ) : (
              <div className="certificate-list">
                {certificates.map((certificate) => {
                  const course = certificate.courses || {}
                  const status = certificate.status
                  const approved = status === 'approved'
                  const publicId = certificate.public_id
                  return (
                    <Card key={certificate.id} hoverable className="certificate-card">
                      <div className="certificate-card__header">
                        <div className="certificate-info">
                          <h4 className="certificate-title">{course.course_code} · {course.course_name}</h4>
                          <time className="certificate-date">
                            {new Date(certificate.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                          </time>
                        </div>
                        <Badge
                          variant={
                            status === 'approved'
                              ? 'success'
                              : status === 'rejected'
                                ? 'danger'
                                : status === 'pending_review'
                                  ? 'warning'
                                  : 'neutral'
                          }
                          className="certificate-status"
                        >
                          {status === 'approved'
                            ? 'Approved'
                            : status === 'rejected'
                              ? 'Returned'
                              : status === 'pending_review'
                                ? 'Pending review'
                                : 'In progress'}
                        </Badge>
                      </div>

                      {status === 'rejected' && certificate.rejection_reason && (
                        <p className="rejection-reason">
                          <span className="rejection-label">Reason:</span> {certificate.rejection_reason}
                        </p>
                      )}

                      <div className="certificate-card__actions">
                        {approved && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => downloadPdf('certificate', publicId)}
                              disabled={copying.has(publicId)}
                            >
                              Download PDF
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => copyLink(publicId)}
                              disabled={copying.has(publicId)}
                            >
                              {copying.get(publicId) ? 'Copied!' : 'Copy link'}
                            </Button>
                          </>
                        )}
                        {status === 'rejected' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => resubmitCertificate(certificate)}
                            disabled={copying.has(publicId)}
                          >
                            Resubmit for review
                          </Button>
                        )}
                        {status === 'pending_review' && (
                          <Button type="button" variant="ghost" size="sm" disabled>
                            Awaiting staff review
                          </Button>
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </TabPanel>

        <TabPanel value="verification" className="credentials-tabpanel">
          <section className="tab-section">
            <div className="section-header">
              <div>
                <p className="eyebrow">Public verification</p>
                <h3>Verification links</h3>
              </div>
              <p>Anyone can verify your credentials at these links. No email or personal data is exposed.</p>
            </div>
            <div className="verification-links">
              {[...badges, ...certificates.filter((c) => c.status === 'approved')].map((credential) => {
                const publicId = credential.public_id
                const type = credential.student_id ? 'badge' : 'certificate'
                const isBadge = !credential.courses
                const url = `${window.location.origin}/certificates/${publicId}`
                return (
                  <Card key={publicId} hoverable className="verification-card">
                    <div className="verification-card__body">
                      <div className="verification-info">
                        <span className="verification-kind">
                          {isBadge ? 'Module badge' : 'Course certificate'}
                        </span>
                        <h4 className="verification-title">
                          {isBadge
                            ? (credential.course_modules?.title || 'Module badge')
                            : `${credential.courses?.course_code} · ${credential.courses?.course_name}`}
                        </h4>
                        <span className="verification-user">@{safePublicLabel(credential.profiles?.username)}</span>
                      </div>
                      <div className="verification-actions">
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="verification-url"
                          title={url}
                        >
                          {url}
                        </a>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => copyLink(publicId)}
                          disabled={copying.has(publicId)}
                        >
                          {copying.get(publicId) ? 'Copied!' : 'Copy'}
                        </Button>
                      </div>
                    </div>
                  </Card>
                )
              })}
              {badges.length === 0 && certificates.filter((c) => c.status === 'approved').length === 0 && (
                <EmptyState
                  icon="🔗"
                  title="No shareable credentials yet"
                  description="Earn a badge or get a certificate approved to generate a public verification link."
                />
              )}
            </div>
          </section>
        </TabPanel>
      </Tabs>
    </div>
  )
}
