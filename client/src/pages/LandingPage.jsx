import { Link } from 'react-router-dom'

const learningPaths = [
  {
    number: '01',
    name: 'Cybersecurity Foundations',
    detail: 'Build practical security skills, from core concepts to confident hands-on practice.',
    tags: ['Beginner friendly', 'Self-paced lessons'],
    icon: '⌘',
  },
  {
    number: '02',
    name: 'Ethical Hacking',
    detail: 'Learn how to think like a defender and assess systems responsibly in a lab environment.',
    tags: ['Hands-on labs', 'Practical skills'],
    icon: '⟁',
  },
  {
    number: '03',
    name: 'Secure Development',
    detail: 'Explore application security and build a stronger foundation for shipping safer software.',
    tags: ['Web security', 'Code focused'],
    icon: '</>',
  },
]

const careerPaths = [
  { title: 'Security Operations Analyst', detail: 'Monitor alerts, investigate threats, and help protect organizations.' },
  { title: 'Penetration Tester', detail: 'Assess systems with permission and help teams fix security weaknesses.' },
  { title: 'Incident Responder', detail: 'Coordinate detection, containment, and recovery when incidents occur.' },
  { title: 'Cloud Security Engineer', detail: 'Design and maintain security controls for modern cloud services.' },
  { title: 'Application Security Engineer', detail: 'Help development teams build and release safer software.' },
  { title: 'GRC Analyst', detail: 'Support governance, risk management, compliance, and security policy.' },
]

export default function LandingPage({ isAuthenticated, isStaff }) {
  const dashboardPath = isStaff ? '/instructor' : '/dashboard'

  return (
    <div className="landing-page">
      <section className="hero-section">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="online-dot" /> TALKCYBER360 ACADEMY</div>
          <h1>
            Learn to defend.
            <span> Build a safer digital world.</span>
          </h1>
          <p>
            Practical cybersecurity learning for the next generation of defenders.
            Learn at a pace that works for you, practice hands-on, and grow with feedback from instructors.
          </p>
          <div className="hero-actions">
            {isAuthenticated ? (
              <Link to={dashboardPath} className="primary-button">Go to your portal <span>→</span></Link>
            ) : (
              <>
                <Link to="/signup" className="primary-button">Start learning <span>→</span></Link>
                <Link to="/login" className="secondary-button">Student sign in</Link>
              </>
            )}
          </div>
          <div className="hero-proof">
            <span><b>01</b> Learn at your pace</span>
            <span><b>02</b> Practice with purpose</span>
            <span><b>03</b> Get instructor feedback</span>
          </div>
        </div>
        <div className="hero-art-wrap">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <img
            src="/assets/cyber-academy-hero.png"
            className="hero-art"
            alt="Cybersecurity learner exploring a protected digital world"
          />
          <div className="hero-terminal" aria-hidden="true">
            <span><i /> secure-lab / ready</span>
            <code>$ skills = skills + practice</code>
          </div>
          <div className="hero-float-tag"><span>◈</span> Learn. Practice. Defend.</div>
        </div>
        <div className="hero-scroll"><span /> BUILT FOR THE NEXT GENERATION</div>
      </section>

      <section className="learning-section" id="learning-path">
        <div className="section-heading">
          <div>
            <p className="section-kicker">YOUR NEXT CHAPTER STARTS HERE</p>
            <h2>Explore your learning path<span>.</span></h2>
          </div>
          <p>Follow self-paced lessons, keep track of your progress, and build real-world cybersecurity skills on your schedule.</p>
        </div>
        <div className="learning-grid">
          {learningPaths.map((path) => (
            <article className="learning-card" key={path.number}>
              <div className="learning-card-top">
                <span className="learning-icon">{path.icon}</span>
                <span className="learning-number">{path.number} / PATH</span>
              </div>
              <h3>{path.name}</h3>
              <p>{path.detail}</p>
              <div className="learning-tags">
                {path.tags.map((tag) => <span key={tag}>{tag}</span>)}
              </div>
              <Link to={isAuthenticated ? dashboardPath : '/signup'} className="learning-link">
                Explore path <span>↗</span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="academy-callout" id="why-academy">
        <div className="callout-mark">TC<span>360</span></div>
        <div>
          <p className="section-kicker">REVEALING THE CYBER WORLD</p>
          <h2>Real skills. Real practice. A community that moves you forward.</h2>
        </div>
        <a href="https://talk-cyber-360.vercel.app/" target="_blank" rel="noreferrer" className="secondary-button">
          Meet TalkCyber360 <span>↗</span>
        </a>
      </section>

      <section className="career-section" id="career-paths">
        <div className="section-heading">
          <div>
            <p className="section-kicker">CAREER PATHS</p>
            <h2>Find your place in cybersecurity<span>.</span></h2>
          </div>
          <p>Explore the roles our learning paths help you prepare for, from hands-on defense to secure engineering.</p>
        </div>
        <div className="career-grid">
          {careerPaths.map((career, index) => (
            <article className="career-card" key={career.title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{career.title}</h3>
              <p>{career.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="academy-footer">
        <span>© {new Date().getFullYear()} TalkCyber360 Academy</span>
        <span>Learn responsibly. Defend confidently.</span>
        <a href="/talkcyber360-academy-logo.png" download="talkcyber360-academy-logo.png">
          Download Academy logo <span>↓</span>
        </a>
      </footer>
    </div>
  )
}
