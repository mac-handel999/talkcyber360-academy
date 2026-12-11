import { useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaffRole } from '../components/RouteGuards'
import AuthLayout from '../components/AuthLayout'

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
    <AuthLayout>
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
        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign in to your account'}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="auth-switch">
        New to TalkCyber360 Academy? <Link to="/signup">Create an account</Link>
      </p>
      <p className="auth-security-note"><span>◈</span> Your account is protected with secure authentication.</p>
    </AuthLayout>
  )
}