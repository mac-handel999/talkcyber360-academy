// TalkCyber360 Academy — Smoke Test
// Renders each public/authenticated route with mocked data in both themes.
// FAILs on any console error or React error.
// Usage: cd client && npx vitest run scripts/smoke-test.jsx

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render } from '@testing-library/react'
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
]

async function loadComponent(path) {
  const mods = {
    '/': () => import('../src/pages/LandingPage.jsx'),
    '/login': () => import('../src/pages/Login.jsx'),
    '/signup': () => import('../src/pages/Signup.jsx'),
    '/dashboard': () => import('../src/pages/StudentDashboard.jsx'),
    '/courses': () => import('../src/pages/CourseCatalogue.jsx'),
    '/instructor': () => import('../src/pages/InstructorDashboard.jsx'),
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
          if (path === '/dashboard' || path === '/courses' || path === '/') {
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
