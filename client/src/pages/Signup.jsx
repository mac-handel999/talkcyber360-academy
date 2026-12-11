import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AuthLayout from '../components/AuthLayout'

export default function Signup() {
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [studentRegNo, setStudentRegNo] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const { user, profile, signUp } = useAuth()

  if (user) {
    const destination =
      profile?.role === 'instructor_admin' || profile?.role === 'instructor' || profile?.role === 'admin'
        ? '/instructor'
        : '/dashboard'
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    if (!username.trim()) {
      setError('Username is required')
      return
    }
    if (!studentRegNo.trim()) {
      setError('Student registration number is required')
      return
    }

    setLoading(true)
    try {
      await signUp(email, password, fullName, username.trim(), studentRegNo.trim())
      // If email confirmation is enabled, no session is returned and the
      // user must confirm their email before they can sign in.
      setNeedsConfirmation(true)
    } catch (err) {
      setError(err.message || 'Sign up failed')
    } finally {
      setLoading(false)
    }
  }

  if (needsConfirmation) {
    return (
      <AuthLayout variant="signup">
        <div className="auth-heading">
          <p className="auth-kicker"><span /> ONE LAST STEP</p>
          <h1>Check your email</h1>
          <p>We sent a confirmation link to <strong>{email}</strong>. Confirm your email to activate your account.</p>
        </div>
        <Link className="auth-submit auth-submit-link" to="/login">
          Back to sign in <span aria-hidden="true">→</span>
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout variant="signup">
      <div className="auth-heading">
        <p className="auth-kicker"><span /> ENROLLMENT</p>
        <h1>Create your account</h1>
        <p>Join the academy and start building practical cybersecurity skills.</p>
      </div>
      <form onSubmit={handleSubmit} className="auth-form signup-form">
        <label className="auth-field" htmlFor="fullName">
          Full name
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>
        <label className="auth-field" htmlFor="username">
          Username
          <input
            id="username"
            type="text"
            autoComplete="username"
            placeholder="Choose a username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label className="auth-field" htmlFor="studentRegNo">
          Student registration number
          <input
            id="studentRegNo"
            type="text"
            placeholder="Your enrollment ID"
            required
            value={studentRegNo}
            onChange={(e) => setStudentRegNo(e.target.value)}
          />
        </label>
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
            autoComplete="new-password"
            placeholder="At least 8 characters"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="auth-field" htmlFor="confirm">
          Confirm password
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Enter password again"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && <p className="auth-error signup-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit signup-submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Create student account'}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="auth-switch">
        Already enrolled? <Link to="/login">Sign in to your account</Link>
      </p>
      <p className="auth-security-note"><span>◈</span> Your account is protected with secure authentication.</p>
    </AuthLayout>
  )
}