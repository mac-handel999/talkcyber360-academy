import { Component } from 'react'
import { Link } from 'react-router-dom'
import { Button } from './ui'
import LoadError from './LoadError'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('Page render failed.', error, info)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
    if (typeof this.props.onRetry === 'function') this.props.onRetry()
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-card" style={{ padding: '2rem', textAlign: 'center', maxWidth: 480, margin: '2rem auto' }}>
          <h2 style={{ margin: '0 0 1rem', color: 'var(--text-primary)' }}>Something went wrong</h2>
          <p style={{ margin: '0 0 1rem', color: 'var(--text-secondary)' }}>
            This page could not be displayed. Your progress is saved — try loading it again.
          </p>
          {this.state.error?.message && (
            <pre style={{ margin: '0 0 1.5rem', padding: '0.75rem', background: 'var(--surface-raised)', borderRadius: 8, fontSize: '0.82rem', color: 'var(--danger)', overflowX: 'auto', textAlign: 'left' }}>
              {this.state.error.message}
            </pre>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <Button variant="primary" size="sm" onClick={this.handleReload}>Reload</Button>
            <Button variant="outline" size="sm" onClick={this.handleRetry}>Try again</Button>
            <Link to="/dashboard" style={{ textDecoration: 'none' }}>
              <Button variant="ghost" size="sm">Go to dashboard</Button>
            </Link>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
