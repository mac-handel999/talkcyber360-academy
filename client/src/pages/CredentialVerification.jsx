import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import { safePublicLabel } from '../lib/displayName'
import SocialLinks from '../components/SocialLinks'

export default function CredentialVerification() {
  const { publicId } = useParams()
  const [credential, setCredential] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiFetch(`/academy/certificates/verify/${publicId}`)
      .then((result) => {
        if (active) setCredential(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'This credential could not be verified.')
      })
    return () => { active = false }
  }, [publicId])

  return (
    <div className="credential-verification">
      {error ? (
        <section className="panel">
          <p className="eyebrow">TalkCyber360 Academy</p>
          <h1>Credential not verified</h1>
          <p>{error}</p>
        </section>
      ) : !credential ? (
        <section className="panel"><p>Checking credential…</p></section>
      ) : (
        <section className="panel credential-verification-card">
          <span className="credential-verification-seal" aria-hidden="true">✓</span>
          <p className="eyebrow">Verified by TalkCyber360 Academy</p>
          <h1>{credential.type === 'course_certificate' ? 'Certificate of completion' : 'Module achievement'}</h1>
          <p>This credential has been issued to</p>
          <strong className="verified-username">@{safePublicLabel(credential.username)}</strong>
          {credential.type === 'course_certificate' ? (
            <h2>{credential.course_code} · {credential.title}</h2>
          ) : (
            <>
              <p>{credential.course_code} · {credential.course_name}</p>
              <h2>{credential.title}</h2>
            </>
          )}
          <time dateTime={credential.issued_at}>
            Issued {new Date(credential.issued_at).toLocaleDateString(undefined, { dateStyle: 'long' })}
          </time>
          <small>Credential ID: {credential.public_id}</small>
          <div className="cert-contact-footer">
            <p>TalkCyber360 Academy</p>
            <SocialLinks variant="icons" scope="academy" size="sm" />
          </div>
        </section>
      )}
    </div>
  )
}
