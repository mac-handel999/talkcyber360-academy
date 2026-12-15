import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

export default function FeedbackPage() {
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="profile-page" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
          <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Thank you!</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Your feedback has been submitted. We’ll use it to improve the academy.</p>
          <Button variant="outline" size="md" asChild onClick={() => setSubmitted(false)}>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="profile-page" style={{ minHeight: '100vh' }}>
      <section className="profile-header">
        <div className="profile-card" style={{ maxWidth: 500, marginInline: 'auto' }}>
          <h2>Feedback</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
            Help us improve TalkCyber360 Academy. What would you like to share?
          </p>
          <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true) }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-medium)', color: 'var(--text-primary)' }}>
                What's your role?
              </label>
              <select
                defaultValue="student"
                style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--surface)', color: 'var(--text-primary)', fontSize: 'var(--text-sm)' }}
              >
                <option value="student">Student</option>
                <option value="instructor">Instructor</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-medium)', color: 'var(--text-primary)' }}>
                Your feedback
              </label>
              <textarea
                defaultValue=""
                rows={4}
                style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--surface)', color: 'var(--text-primary)', fontSize: 'var(--text-sm)', fontFamily: 'inherit' }}
              />
            </div>
            <Button variant="primary" size="md" type="submit">
              Submit feedback
            </Button>
          </form>
          <Button variant="outline" size="md" asChild style={{ marginTop: 12 }}>
            <Link to="/dashboard">Cancel</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
