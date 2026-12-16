import { Link } from 'react-router-dom'
import { Button, EmptyState } from '../components/ui'
import SocialLinks from '../components/SocialLinks'

export default function NotFoundPage() {
  return (
    <div className="staff-only-page" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--page-bg)' }}>
      <EmptyState
        icon="◈"
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
      />
      <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
        <Button variant="primary" size="md" asChild>
          <Link to="/">Go to home</Link>
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link to="/courses">Browse courses</Link>
        </Button>
      </div>
      <div className="staff-only-contact">
        <SocialLinks variant="icons" scope="academy" size="sm" />
      </div>
    </div>
  )
}
