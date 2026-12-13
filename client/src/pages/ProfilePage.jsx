import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '../lib/api'
import { Button, Skeleton } from '../components/ui'
import LoadError from '../components/LoadError'
import { safePublicLabel } from '../lib/displayName'

export default function ProfilePage() {
  const [profile, setProfile] = useState(null)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const fullNameRef = useRef(null)
  const usernameRef = useRef(null)
  const bioRef = useRef(null)
  const avatarUrlRef = useRef(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch('/academy/profile/me')
      setProfile(data)
    } catch (requestError) {
      setError(requestError.message || 'Could not load your profile.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const completion = useMemo(() => {
    if (!profile) return 0
    let filled = 0
    let total = 4
    if (profile.full_name) filled += 1
    if (profile.username) filled += 1
    if (profile.bio) filled += 1
    if (profile.avatar_url) filled += 1
    return Math.round((filled / total) * 100)
  }, [profile])

  const handleSave = useCallback(async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const data = await apiFetch('/academy/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullNameRef.current?.value.trim(),
          username: usernameRef.current?.value.trim(),
          bio: bioRef.current?.value.trim(),
          avatar_url: avatarUrlRef.current?.value.trim(),
        }),
      })
      setProfile(data)
      setEditing(false)
    } catch (requestError) {
      setError(requestError.message || 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }, [])

  if (loading) {
    return (
      <section className="profile-loading">
        <div style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 12 }}>
          <Skeleton circle avatar style={{ width: 80, height: 80 }} />
          <Skeleton style={{ width: 260, height: 24 }} />
          <Skeleton style={{ width: 200, height: 16 }} />
        </div>
      </section>
    )
  }

  if (error && !profile) {
    return <LoadError title="Could not load your profile" message={error} onRetry={() => { void refresh() }} />
  }

  const p = profile
  const initials = (p.full_name || p.username || 'L')
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('') || 'L'

  return (
    <div className="profile-page">
      <section className="profile-header">
        <div className="profile-card">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar" style={{ position: 'relative' }}>
              {p.avatar_url ? (
                <img src={p.avatar_url} alt={safePublicLabel(p.full_name || p.username)} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-initials">{initials}</div>
              )}
              {editing && (
                <label className="profile-avatar-input">
                  <input type="url" ref={avatarUrlRef} defaultValue={p.avatar_url || ''} className="profile-avatar-url" placeholder="Avatar image URL" />
                </label>
              )}
            </div>
            <div className="profile-completion">
              <span className="profile-completion-label">Profile completion</span>
              <div className="profile-completion-bar">
                <div className="profile-completion-fill" style={{ width: `${completion}%` }} />
              </div>
              <span className="profile-completion-value">{completion}%</span>
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSave} className="profile-edit-form">
              <div className="form-field">
                <label>Full name</label>
                <input
                  ref={fullNameRef}
                  type="text"
                  defaultValue={p.full_name || ''}
                  placeholder="Your full name"
                  required
                  autoFocus
                />
              </div>
              <div className="form-field">
                <label>Username</label>
                <input
                  ref={usernameRef}
                  type="text"
                  defaultValue={p.username || ''}
                  placeholder="Public username (no email)"
                  required
                />
              </div>
              <div className="form-field">
                <label>Bio</label>
                <textarea
                  ref={bioRef}
                  defaultValue={p.bio || ''}
                  placeholder="Tell us about yourself…"
                  rows={3}
                />
              </div>
              <div className="form-actions">
                <Button type="button" variant="outline" size="md" onClick={() => { setEditing(false); setError('') }} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
              {error && <div className="form-error" role="alert">{error}</div>}
            </form>
          ) : (
            <div className="profile-view">
              <div className="profile-field">
                <span className="profile-field-label">Full name</span>
                <span className="profile-field-value">{p.full_name || '—'}</span>
              </div>
              <div className="profile-field">
                <span className="profile-field-label">Username</span>
                <span className="profile-field-value">@{p.username || '—'}</span>
              </div>
              <div className="profile-field">
                <span className="profile-field-label">Student reg. no.</span>
                <span className="profile-field-value">{p.student_reg_no || '—'}</span>
              </div>
              <div className="profile-field">
                <span className="profile-field-label">Role</span>
                <span className="profile-field-value">{p.role ? p.role.charAt(0).toUpperCase() + p.role.slice(1) : '—'}</span>
              </div>
              <div className="profile-field">
                <span className="profile-field-label">Bio</span>
                <span className="profile-field-value">{p.bio || '—'}</span>
              </div>
              <div className="profile-field">
                <span className="profile-field-label">Member since</span>
                <span className="profile-field-value">
                  {p.created_at ? new Date(p.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}
                </span>
              </div>
              <div className="profile-actions">
                <Button type="button" variant="primary" size="md" onClick={() => setEditing(true)}>
                  Edit profile
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
