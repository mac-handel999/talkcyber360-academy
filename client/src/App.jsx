import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import RequireAuth, { RequireRole, RedirectIfStaff, HomeRedirect } from './components/RouteGuards'
import ErrorBoundary from './components/ErrorBoundary'
import Login from './pages/Login'
import Signup from './pages/Signup'
import LandingPage from './pages/LandingPage'
import Leaderboard from './pages/Leaderboard'
import CredentialVerification from './pages/CredentialVerification'
import Credentials from './pages/Credentials'
import Shell from './components/Shell'
import StudentDashboard from './pages/StudentDashboard'
import InstructorDashboard from './pages/InstructorDashboard'
import CourseCatalogue from './pages/CourseCatalogue'
import CourseDetail from './pages/CourseDetail'
import LessonReader from './pages/LessonReader'
import QuizPage from './pages/QuizPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'
import HistoryPage from './pages/HistoryPage'
import TranscriptPage from './pages/TranscriptPage'
import HelpPage from './pages/HelpPage'
import FeedbackPage from './pages/FeedbackPage'
import StaffOnly from './pages/StaffOnly'
import ContactPage from './pages/ContactPage'
import NotFoundPage from './pages/NotFoundPage'
import InstructorSection from './pages/InstructorSection'
import InstructorRegistrations from './pages/InstructorRegistrations'

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes — no app shell */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/certificates/:publicId" element={<CredentialVerification />} />
            <Route path="/contact" element={<ContactPage />} />

            {/* Authenticated routes — wrapped in persistent app shell */}
            <Route
              element={
                <RequireAuth>
                  <Shell />
                </RequireAuth>
              }
            >
              <Route path="/dashboard" element={
                <RedirectIfStaff>
                  <ErrorBoundary><StudentDashboard /></ErrorBoundary>
                </RedirectIfStaff>
              } />
              <Route path="/courses" element={<ErrorBoundary><CourseCatalogue /></ErrorBoundary>} />
              <Route path="/courses/:courseId" element={<ErrorBoundary><CourseDetail /></ErrorBoundary>} />
              <Route path="/courses/:courseId/learn/:lessonId" element={<ErrorBoundary><LessonReader /></ErrorBoundary>} />
              <Route path="/courses/:courseId/quiz/:quizId" element={<ErrorBoundary><QuizPage /></ErrorBoundary>} />
              <Route path="/credentials" element={<ErrorBoundary><Credentials /></ErrorBoundary>} />
              <Route path="/leaderboard" element={<ErrorBoundary><Leaderboard /></ErrorBoundary>} />
              <Route path="/profile" element={<ErrorBoundary><ProfilePage /></ErrorBoundary>} />
              <Route path="/settings" element={<ErrorBoundary><SettingsPage /></ErrorBoundary>} />
              <Route path="/history" element={<ErrorBoundary><HistoryPage /></ErrorBoundary>} />
              <Route path="/transcript" element={<ErrorBoundary><TranscriptPage /></ErrorBoundary>} />
              <Route path="/help" element={<ErrorBoundary><HelpPage /></ErrorBoundary>} />
              <Route path="/feedback" element={<ErrorBoundary><FeedbackPage /></ErrorBoundary>} />
              <Route path="/instructor" element={
                <RequireRole roles={['instructor_admin', 'instructor', 'admin']}>
                  <Routes>
                    <Route index element={<ErrorBoundary><InstructorDashboard /></ErrorBoundary>} />
                    <Route path="courses" element={<ErrorBoundary><InstructorSection /></ErrorBoundary>} />
                    <Route path="registrations" element={<ErrorBoundary><InstructorRegistrations /></ErrorBoundary>} />
                    <Route path="enrollments" element={<ErrorBoundary><InstructorSection /></ErrorBoundary>} />
                    <Route path="submissions" element={<ErrorBoundary><InstructorSection /></ErrorBoundary>} />
                    <Route path="certificates" element={<ErrorBoundary><InstructorSection /></ErrorBoundary>} />
                    <Route path="announcements" element={<ErrorBoundary><InstructorSection /></ErrorBoundary>} />
                    <Route path="*" element={<StaffOnly />} />
                  </Routes>
                </RequireRole>
              } />
              <Route path="*" element={<HomeRedirect />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
