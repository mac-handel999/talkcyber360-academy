/* ==========================================================================
   TalkCyber360 Academy — Instructor Registrations page
   Staff-only: view and manage student course registrations and payments.
   ========================================================================== */

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { Button, Badge } from '../components/ui'
import LoadError from '../components/LoadError'
import SocialLinks from '../components/SocialLinks'
import { formatPrice } from '../config/pricing'

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded']

const STATUS_BADGE = {
  pending: 'info',
  paid: 'success',
  failed: 'danger',
  refunded: 'neutral',
}

export default function InstructorRegistrations() {
  const navigate = useNavigate()
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(new Set())

  const loadRegistrations = useCallback(async () => {
    try {
      setLoading(true)
      const data = await apiFetch('/academy/registrations')
      setRegistrations(data || [])
    } catch (err) {
      setError(err.message || 'Unable to load registrations.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const id = setTimeout(() => void loadRegistrations(), 0)
    return () => clearTimeout(id)
  }, [loadRegistrations])

  const updateRegistration = async (id, updates) => {
    setSaving((prev) => new Set([...prev, id]))
    try {
      await apiFetch(`/academy/registrations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      })
      setRegistrations((current) =>
        current.map((r) => (r.id === id ? { ...r, ...updates } : r))
      )
    } catch (err) {
      setError(err.message || 'Update failed.')
    } finally {
      setSaving((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
        <p>Loading registrations…</p>
      </div>
    )
  }

  if (error) {
    return <LoadError title="Could not load registrations" message={error} onRetry={() => void loadRegistrations()} />
  }

  return (
    <div className="instructor-registrations" style={{ padding: 24, maxWidth: 1200, marginInline: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 'var(--text-xl)' }}>Student Registrations</h2>
        <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>{registrations.length} registration{registrations.length !== 1 ? 's' : ''}</span>
        <button
          type="button"
          className="ui-button ui-button--primary ui-button--md"
          onClick={() => navigate('/instructor')}
          style={{ marginLeft: 'auto' }}
        >
          Back to portal
        </button>
      </div>

      <div className="share-enrollment-contact">
        <strong style={{ color: 'var(--text-primary)' }}>Share enrollment contact</strong>
        <p>Students can reach the academy on WhatsApp or by email to get a registration number and complete payment.</p>
        <SocialLinks
          variant="buttons"
          scope="academy"
          channels={['whatsapp', 'email']}
          message="Hello, I want to enroll in a TalkCyber360 Academy course. Please share the registration and payment details."
          subject="Enrollment inquiry: TalkCyber360 Academy course"
        />
        <SocialLinks variant="icons" scope="academy" size="sm" />
      </div>

      {error && <div className="notice error" role="alert" style={{ marginBottom: 16 }}>{error}</div>}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Reg no.</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Student</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Email</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Course</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Plan</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Status</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Amount</th>
              <th style={{ textAlign: 'left', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Updated</th>
              <th style={{ textAlign: 'right', padding: '12px 16px', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', textTransform: 'uppercase' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {registrations.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>No registrations yet.</td>
              </tr>
            ) : (
              registrations.map((reg) => (
                <tr key={reg.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{reg.reg_no}</td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{reg.full_name}</td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>{reg.email || '—'}</td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
                    {reg.courses?.course_name || '—'}
                    <br />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{reg.courses?.course_code}</span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{reg.duration_months || '—'} months</td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={STATUS_BADGE[reg.payment_status] || 'neutral'}>{reg.payment_status}</Badge>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
                    {reg.amount_paid !== null && reg.amount_paid !== undefined ? formatPrice(reg.amount_paid) : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    {reg.updated_at ? new Date(reg.updated_at).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <select
                        value={reg.payment_status}
                        onChange={(e) => void updateRegistration(reg.id, { payment_status: e.target.value })}
                        disabled={saving.has(reg.id)}
                        style={{
                          padding: '4px 8px',
                          fontSize: 'var(--text-xs)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                          background: 'var(--surface-raised)',
                          color: 'var(--text-primary)',
                          cursor: saving.has(reg.id) ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {PAYMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void updateRegistration(reg.id, { payment_status: reg.payment_status })}
                        disabled={saving.has(reg.id)}
                      >
                        Save
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ marginTop: 16, fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
        Use the status dropdown to mark registrations as paid/failed/refunded. Students with a 'paid' status get
        immediate course access.
      </p>
    </div>
  )
}
