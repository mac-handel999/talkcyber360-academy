/* ==========================================================================
   TalkCyber360 Academy — Contact page (public)
   All contact channels come from client/src/config/contact.js via
   <SocialLinks>; empty channels are hidden automatically.
   ========================================================================== */

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import SocialLinks from '../components/SocialLinks'
import { CONTACT, hasScopeContact } from '../config/contact'

export default function ContactPage() {
  const { t } = useTranslation()
  const academy = CONTACT.academy
  const company = CONTACT.company
  const anyContact = hasScopeContact('academy') || hasScopeContact('company')

  return (
    <div className="profile-page" style={{ minHeight: '100vh' }}>
      <section className="profile-header">
        <div className="profile-card">
          <h2>{t('contact.contactUs')}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>
            {t('contact.shareEnrollmentContactText')}
          </p>

          {academy.hours && (
            <p className="contact-hours">
              <strong>{t('contact.hours')}:</strong> {academy.hours}
            </p>
          )}
          {company.hours && company.hours !== academy.hours && (
            <p className="contact-hours">
              <strong>{t('contact.hours')}:</strong> {company.hours}
            </p>
          )}

          <div className="contact-channels">
            <SocialLinks variant="list" scope="both" size="md" />
            {!anyContact && (
              <p className="contact-empty">{t('contact.notConfigured')}</p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 24 }}>
            <Button variant="outline" size="md" asChild>
              <Link to="/help">{t('shell.help')}</Link>
            </Button>
            <a href="/#faq" className="ui-button ui-button--ghost ui-button--md">
              {t('contact.faqLink')}
            </a>
            <Button variant="ghost" size="md" asChild>
              <Link to="/dashboard">{t('nav.dashboard')}</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
