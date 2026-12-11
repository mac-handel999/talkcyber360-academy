export default function AuthLayout({ variant = 'login', children }) {
  const isSignup = variant === 'signup'

  return (
    <section className={`auth-layout auth-layout-${variant}`}>
      <aside className="auth-art-panel">
        <div className="auth-art-copy">
          <p className="auth-kicker"><span /> TALKCYBER360 ACADEMY</p>
          <h2>{isSignup ? 'Your cyber journey starts here.' : 'Welcome back, defender.'}</h2>
          <p>
            {isSignup
              ? 'Build practical skills, learn at your pace, and grow into the security professional you want to be.'
              : 'Pick up where you left off and keep building the skills that make a difference.'}
          </p>
        </div>

        <div className="auth-illustration">
          <div className="auth-illustration-orbit" />
          <svg
            viewBox="0 0 480 360"
            role="img"
            aria-label={isSignup ? 'A learner beginning a cybersecurity journey' : 'A cybersecurity student signing in to a secure portal'}
          >
            <defs>
              <linearGradient id="authShield" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#10e6ef" />
                <stop offset="1" stopColor="#1178cb" />
              </linearGradient>
              <linearGradient id="authScreen" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#163d62" />
                <stop offset="1" stopColor="#0b1c34" />
              </linearGradient>
              <filter id="authGlow">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <circle cx="250" cy="177" r="127" fill="none" stroke="#1b718b" strokeDasharray="3 10" opacity=".58" />
            <circle cx="250" cy="177" r="101" fill="#0b2038" stroke="#13778f" opacity=".85" />
            <path d="M248 89 315 115v53c0 52-28 79-67 100-39-21-67-48-67-100v-53z" fill="#0e2d4b" stroke="url(#authShield)" strokeWidth="4" filter="url(#authGlow)" />
            <path d="M248 107 299 127v41c0 38-20 59-51 77-31-18-51-39-51-77v-41z" fill="#0c2036" stroke="#29dbe7" strokeWidth="1.5" />
            <rect x="225" y="158" width="46" height="37" rx="6" fill="url(#authShield)" />
            <path d="M234 158v-8a14 14 0 0 1 28 0v8" fill="none" stroke="#6af8ed" strokeWidth="5" strokeLinecap="round" />
            <circle cx="248" cy="174" r="3" fill="#062039" />
            <path d="M248 177v7" stroke="#062039" strokeWidth="3" strokeLinecap="round" />

            <path d="M70 284h340l-22 15H92z" fill="#153d5c" stroke="#147d96" strokeWidth="2" />
            <path d="M94 284V177q0-12 12-12h114q12 0 12 12v107" fill="#0b1a2e" stroke="#20cbda" strokeWidth="3" />
            <rect x="106" y="178" width="115" height="89" rx="4" fill="url(#authScreen)" />
            <circle cx="115" cy="172" r="2" fill="#18dac8" />
            <path d="M119 193h44m-44 12h70m-70 12h52m-52 12h63m-63 12h37" stroke="#42d9d8" strokeWidth="3" strokeLinecap="round" opacity=".75" />
            <circle cx="355" cy="126" r="23" fill="#122d46" stroke="#41d8dc" strokeWidth="2" />
            <path d="M347 125a8 8 0 0 1 16 0v10h-16z" fill="#0b1b2e" stroke="#38dce1" strokeWidth="2" />
            <path d="M343 125v-5a12 12 0 0 1 24 0v5" fill="none" stroke="#38dce1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="355" cy="131" r="2" fill="#38dce1" />
            <rect x="327" y="215" width="75" height="39" rx="5" fill="#0c1e34" stroke="#246789" />
            <path d="M340 228h40m-40 9h28" stroke="#22d6d8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="82" cy="123" r="4" fill="#16e2d2" />
            <circle cx="408" cy="177" r="4" fill="#16e2d2" />
            <path d="m81 123 31 16m296 38-27 4" stroke="#169cb1" strokeDasharray="3 6" />
            <path d="M146 306h187" stroke="#12d4dc" strokeWidth="2" opacity=".45" />
          </svg>
          <span className="auth-art-chip auth-art-chip-left">[ ACCESS GRANTED ]</span>
          <span className="auth-art-chip auth-art-chip-right">SECURE LEARNING</span>
        </div>

        <div className="auth-art-footer">
          <span className="auth-status-dot" />
          Learn responsibly. Defend confidently.
        </div>
      </aside>

      <div className="auth-content">
        <div className="auth-mobile-brand">
          <img src="/assets/talkcyber360-wordmark.png" alt="TalkCyber360 Academy" />
        </div>
        {children}
      </div>
    </section>
  )
}
