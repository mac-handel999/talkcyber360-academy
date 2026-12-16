// TalkCyber360 Academy — Smoke Test
// Renders each public/authenticated route with mocked data in both themes.
// FAILs on any console error or React error.
// Usage: cd client && npx vitest run scripts/smoke-test.jsx

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '../src/i18n/config.js'
import SocialLinks from '../src/components/SocialLinks.jsx'
import { CONTACT, whatsappLink, mailtoLink, hasContact } from '../src/config/contact.js'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '../src/context/AuthContext'

// Mock Supabase so apiFetch never hits the network
vi.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signInWithPassword: async () => ({ data: null, error: null }),
      signOut: async () => ({ error: null }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
    }),
  },
}))

const mockApiFetch = vi.fn()
vi.mock('../src/lib/api', () => ({
  apiFetch: (...args) => mockApiFetch(...args),
  API_BASE: 'http://localhost:3000',
}))

const CONSOLE_ERRORS = []

beforeEach(() => {
  mockApiFetch.mockReset()
  CONSOLE_ERRORS.length = 0
  vi.spyOn(console, 'error').mockImplementation((...args) => CONSOLE_ERRORS.push(args.join(' ')))
})

afterEach(() => {
  vi.restoreAllMocks()
})

function wrapWithProviders(element) {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>{element}</Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme
}

const TEST_ROUTES = [
  { path: '/', label: 'Landing page' },
  { path: '/login', label: 'Login page' },
  { path: '/signup', label: 'Signup page' },
  { path: '/dashboard', label: 'Student dashboard' },
  { path: '/courses', label: 'Course catalogue' },
  { path: '/instructor', label: 'Instructor dashboard' },
  { path: '/instructor/courses', label: 'Instructor courses' },
  { path: '/instructor/registrations', label: 'Instructor registrations' },
  { path: '/instructor/enrollments', label: 'Instructor enrollments' },
  { path: '/instructor/submissions', label: 'Instructor submissions' },
  { path: '/instructor/certificates', label: 'Instructor certificates' },
  { path: '/instructor/announcements', label: 'Instructor announcements' },
  { path: '/contact', label: 'Contact page' },
  { path: '/help', label: 'Help page' },
  { path: '/404', label: 'Not found page' },
]

async function loadComponent(path) {
  const mods = {
    '/': () => import('../src/pages/LandingPage.jsx'),
    '/login': () => import('../src/pages/Login.jsx'),
    '/signup': () => import('../src/pages/Signup.jsx'),
    '/dashboard': () => import('../src/pages/StudentDashboard.jsx'),
    '/courses': () => import('../src/pages/CourseCatalogue.jsx'),
    '/instructor': () => import('../src/pages/InstructorDashboard.jsx'),
    '/contact': () => import('../src/pages/ContactPage.jsx'),
    '/help': () => import('../src/pages/HelpPage.jsx'),
    '/404': () => import('../src/pages/NotFoundPage.jsx'),
  }
  const mod = mods[path] ?? (() => import('../src/pages/InstructorSection.jsx'))
  return (await mod()).default
}

describe('Smoke test — all routes render without errors', () => {
  for (const theme of ['dark', 'light']) {
    describe(`theme: ${theme}`, () => {
      for (const { path, label } of TEST_ROUTES) {
        it(`renders ${label} (${path}) in ${theme} theme`, async () => {
          setTheme(theme)

          const Component = await loadComponent(path)

          // Mock apiFetch for data-dependent pages
          if (path === '/dashboard' || path === '/courses' || path === '/' || path === '/contact' || path === '/help' || path === '/404') {
            mockApiFetch.mockResolvedValue([])
          }
          if (path === '/') {
            mockApiFetch
              .mockResolvedValueOnce({ learners: 0, tracks: 0, courses: 0, badges: 0 })
              .mockResolvedValueOnce([])
          }

          let caughtError = null
          const element = (
            <Route path={path} element={<Component />} />
          )

          try {
            render(wrapWithProviders(element), {
              container: document.createElement('div'),
            })
          } catch (e) {
            caughtError = e
          }

          // Flush async state updates from apiFetch mocks
          await new Promise((resolve) => setTimeout(resolve, 0))

          expect(caughtError).toBeNull()
          expect(CONSOLE_ERRORS).toEqual([])
        })
      }
    })
  }
})


describe('SocialLinks — contact config', () => {
  it('builds wa.me links with url-encoded greeting', () => {
    expect(whatsappLink({ whatsapp: '+234 801-234 5678' }, 'Hello there')).toBe(
      'https://wa.me/2348012345678?text=Hello%20there',
    )
    expect(whatsappLink({ whatsapp: '' }, 'hi')).toBe('')
  })

  it('builds mailto links with subject', () => {
    expect(mailtoLink({ email: 'support@example.com' }, { subject: 'Hi there' })).toBe(
      'mailto:support@example.com?subject=Hi+there',
    )
    expect(mailtoLink({ email: '' })).toBe('')
  })

  it('reports no contact for an empty entry', () => {
    expect(hasContact({ whatsapp: '', email: '', linkedin: '', x: '', facebook: '', youtube: '', website: '', whatsappCommunity: '' })).toBe(false)
  })

  it('renders links passed via entries with accessible labels', () => {
    render(
      <SocialLinks
        variant="buttons"
        entries={[
          { key: 'whatsapp', href: 'https://wa.me/2348012345678?text=Hello', label: 'Chat on WhatsApp', external: true },
          { key: 'email', href: 'mailto:support@example.com', label: 'Email us', external: false },
        ]}
      />,
    )
    const whatsapp = screen.getByRole('link', { name: 'Chat on WhatsApp' })
    expect(whatsapp.getAttribute('href')).toContain('wa.me/2348012345678')
    expect(whatsapp.getAttribute('target')).toBe('_blank')
    expect(whatsapp.getAttribute('rel')).toContain('noopener')
    expect(screen.getByRole('link', { name: 'Email us' }).getAttribute('href')).toBe('mailto:support@example.com')
  })

  it('renders nothing when no channels are configured', () => {
    const { container } = render(<SocialLinks variant="icons" scope="academy" />)
    // The shipped config has empty values, so no dead icons may appear.
    // (If contact values are filled in, this expectation flips with them.)
    if (!hasContact(CONTACT.academy)) {
      expect(container.querySelectorAll('a').length).toBe(0)
    } else {
      expect(container.querySelectorAll('a').length).toBeGreaterThan(0)
    }
  })
})
