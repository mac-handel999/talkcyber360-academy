import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import SocialLinks from '../components/SocialLinks'
import { CONTACT } from '../config/contact'

export default function HelpPage() {
  const { t } = useTranslation()
  const academy = CONTACT.academy
  return (
    <div className="profile-page" style={{ minHeight: '100vh' }}>
      <section className="profile-header">
        <div className="profile-card">
          <h2>Help &amp; Support</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
            Need help with TalkCyber360 Academy? Here are some common questions:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-raised)' }}>
              <strong>How do I enroll in a free course?</strong>
              <p style={{ margin: 6, color: 'var(--text-secondary)' }}>
                Go to the Course catalogue, select a free course (TC360-101 or TC360-102), and click "Start free."
              </p>
            </div>
            <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-raised)' }}>
              <strong>How do I enroll in a paid course?</strong>
              <p style={{ margin: 6, color: 'var(--text-secondary)' }}>
                Contact an instructor, complete your payment, receive your registration number, then sign up with it.
              </p>
            </div>
            <div style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-raised)' }}>
              <strong>How do I reset my password?</strong>
              <p style={{ margin: 6, color: 'var(--text-secondary)' }}>
                Use the "Forgot password" link on the sign-in page, or contact support.
              </p>
            </div>
          </div>
          <div className="contact-channels" style={{ marginBottom: 24 }}>
            <h3 style={{ margin: 0 }}>{t('contact.allChannels')}</h3>
            {academy.hours && (
              <p className="contact-hours">
                <strong>{t('contact.hours')}:</strong> {academy.hours}
              </p>
            )}
            <SocialLinks variant="list" scope="both" size="md" />
            <SocialLinks variant="buttons" scope="academy" channels={['whatsappCommunity']} />
            <p style={{ margin: 0 }}>
              <Link to="/contact">{t('contact.contactUs')}</Link>
              {' · '}
              <a href="/#faq">{t('contact.faqLink')}</a>
            </p>
          </div>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
