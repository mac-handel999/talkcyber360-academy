import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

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
      <div className="container auth">
        <h1>Check your email</h1>
        <p className="muted">
          We sent a confirmation link to <strong>{email}</strong>. Click it to
          activate your account, then sign in.
        </p>
        <p className="muted">
          <Link to="/login">Back to sign in</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="container auth">
      <h1>Create your account</h1>
      <p className="muted">A profile with the student role is created automatically.</p>
      <form onSubmit={handleSubmit} className="card">
        <label htmlFor="fullName">Full name</label>
        <input
          id="fullName"
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <label htmlFor="username">Username</label>
        <input
          id="username"
          type="text"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <label htmlFor="studentRegNo">Student registration number</label>
        <input
          id="studentRegNo"
          type="text"
          required
          value={studentRegNo}
          onChange={(e) => setStudentRegNo(e.target.value)}
        />
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <label htmlFor="confirm">Confirm password</label>
        <input
          id="confirm"
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Sign up'}
        </button>
      </form>
      <p className="muted">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  )
}