import { useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaffRole } from '../components/RouteGuards'
import { Button } from '../components/ui'
import SocialLinks from '../components/SocialLinks'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const { user, profile, signIn } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const from = location.state?.from?.pathname || '/dashboard'
  const emailVerified = searchParams.get('verified') === '1'

  if (user) {
    const destination =
      isStaffRole(profile?.role) ? '/instructor' : from
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err.message || 'Sign in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-art-panel">
        <div className="auth-art-copy">
          <p className="auth-kicker"><span /> TALKCYBER360 ACADEMY</p>
          <h2>Welcome back, defender.</h2>
          <p>Pick up where you left off and keep building the skills that make a difference.</p>
        </div>
        <div className="auth-illustration" aria-hidden="true">
          <div className="auth-illustration-orbit" />
          <img src="/assets/cyber-academy-hero.png" alt="" />
          <span className="auth-art-chip auth-art-chip-left">100 pts per badge</span>
          <span className="auth-art-chip auth-art-chip-right">70% quiz pass</span>
        </div>
        <div className="auth-art-footer" aria-hidden="true">
          <span className="auth-status-dot" />
          <span>Live classes · Quizzes · Verified certificates</span>
        </div>
      </div>
      <div className="auth-content">
        <div className="auth-mobile-brand">
          <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" />
        </div>
        <div className="auth-heading">
          <p className="auth-kicker"><span /> STUDENT PORTAL</p>
          <h1>Sign in</h1>
          <p>Welcome back. Sign in to continue your learning journey.</p>
        </div>
        {emailVerified && (
          <p className="auth-success" role="status">
            Your email is verified. Sign in to open your student portal.
          </p>
        )}
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="auth-field" htmlFor="email">
            Email address
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="auth-field" htmlFor="password">
            Password
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Button type="submit" variant="primary" size="lg" fullWidth disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in to your account'}
          </Button>
        </form>
        <p className="auth-switch">
          New to TalkCyber360 Academy? <Link to="/signup">Create an account</Link>
        </p>
        <div className="auth-contact-help">
          <p>Need help? <Link to="/contact">Contact us</Link></p>
          <SocialLinks variant="buttons" scope="academy" channels={['whatsapp', 'email', 'whatsappCommunity']} />
        </div>
        <p className="auth-security-note"><span>◈</span> Your account is protected with secure authentication.</p>
      </div>
    </section>
  )
}
