import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import RequireAuth, { RequireRole, HomeRedirect } from './components/RouteGuards'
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
import HistoryPage from './pages/HistoryPage'
import TranscriptPage from './pages/TranscriptPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public routes — no app shell */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/certificates/:publicId" element={<CredentialVerification />} />

          {/* Authenticated routes — wrapped in persistent app shell */}
          <Route
            element={
              <RequireAuth>
                <Shell />
              </RequireAuth>
            }
          >
            <Route path="/dashboard" element={<StudentDashboard />} />
            <Route path="/courses" element={<CourseCatalogue />} />
            <Route path="/courses/:courseId" element={<CourseDetail />} />
            <Route path="/courses/:courseId/learn/:lessonId" element={<LessonReader />} />
            <Route path="/courses/:courseId/quiz/:quizId" element={<QuizPage />} />
            <Route path="/credentials" element={<Credentials />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/transcript" element={<TranscriptPage />} />
            <Route
              path="/instructor"
              element={
                <RequireRole roles={['instructor_admin', 'instructor', 'admin']}>
                  <InstructorDashboard />
                </RequireRole>
              }
            />
            <Route path="*" element={<HomeRedirect />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
