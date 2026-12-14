import { useState } from 'react'
import { Button } from '../components/ui'

export default function SettingsPage() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark')

  return (
    <div className="profile-page">
      <section className="profile-header">
        <div className="profile-card">
          <h2>Account settings</h2>
          <div className="profile-field">
            <span className="profile-field-label">Theme</span>
            <span className="profile-field-value">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const next = theme === 'dark' ? 'light' : 'dark'
                  document.documentElement.dataset.theme = next
                  try { localStorage.setItem('academy-theme', next) } catch { /* ignore */ }
                  setTheme(next)
                }}
              >
                {theme === 'dark' ? 'Switch to light' : 'Switch to dark'}
              </Button>
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
