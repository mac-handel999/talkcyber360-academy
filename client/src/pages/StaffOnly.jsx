import { Link } from 'react-router-dom'
import { Button } from '../components/ui'
import { EmptyState } from '../components/ui'

export default function StaffOnly() {
  return (
    <div className="staff-only-page" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--page-bg)' }}>
      <EmptyState
        icon="🔒"
        title="Staff only"
        description="This area is for instructors and administrators. Your account does not have staff access."
      />
      <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
        <Button variant="primary" size="md" asChild>
          <Link to="/dashboard">Go to my dashboard</Link>
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link to="/leaderboard">Leaderboard</Link>
        </Button>
      </div>
    </div>
  )
}
