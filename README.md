# TalkCyber360 Academy

TalkCyber360 Academy is a responsive, installable cybersecurity learning platform with student and instructor portals, Supabase authentication and storage, and a Vercel serverless API.

## Features

- Branded, responsive landing page and sign-in/sign-up experience with light and dark themes.
- Self-paced courses organized into modules and lessons, including written materials, resource links, and images.
- Ten original beginner pathways spanning cybersecurity, networking, ethical practice, testing foundations, network defense, analysis, application security, CTF labs, GRC, and cloud security.
- Instructor course authoring, assignments, PDF submissions, grading, and feedback.
- Module quizzes and pop-up quizzes with server-side answer grading and up to three attempts by default.
- Private student study plans, shared Microsoft Teams class schedules, student notification inbox, and memo announcements.
- Username-only leaderboards for recent activity, on-time submissions, learning streaks, and completed modules.
- Instantly earned, downloadable module badges (mini-certificates), plus course completion certificates held for instructor/admin approval before download or public verification.
- Points-based global podium, award counts, downloadable PDF credentials, and shareable verification links.
- Supabase Realtime updates for shared course changes, submissions, schedules, credentials, notifications, and rankings.
- Installable PWA for supported desktop and mobile browsers.
- Sendliberty transactional email for verification and class/announcement reminders.

## UI structure

All authenticated routes are wrapped in the persistent `Shell` (sidebar + topbar + user dropdown) and require a Supabase session.

| Route | Page | Purpose |
|-------|------|---------|
| `/` | LandingPage | Public landing, sign-in/sign-up, light/dark theme toggle |
| `/login` | Login | Email/password sign in |
| `/signup` | Signup | Account creation (email verification via Sendliberty) |
| `/certificates/:publicId` | CredentialVerification | Public verification — username + credential/course details, never email |
| `/dashboard` | StudentDashboard | My courses, recent badges, leaderboard snapshot, study plan, billing & enrollments |
| `/courses` | CourseCatalogue | Course catalogue — type/level/status filters, search, sort, pricing cards |
| `/courses/:courseId` | CourseDetail | Course hero, sticky enrol card, Overview/Curriculum/Quizzes/Resources tabs, lesson reader modal, quiz player modal |
| `/leaderboard` | Leaderboard | Gold/bronze/silver podium (top 3), rank 4+ list, special rankings, sticky "Your rank" bar |
| `/credentials` | Credentials | Module badges, course certificates, verification links — download PDF / copy share link |
| `/instructor` | InstructorDashboard | Staff portal — stat tiles, Courses & Modules, Lessons, Quizzes, Classes & Memos, Announcements, Submission Queue, Certificate Approvals |

Shared UI library (`client/src/components/ui`): Button, Card, Badge, Avatar, StatTile, Tabs, TabPanel, Modal, Drawer, Dropdown, EmptyState, Skeleton, ProgressBar, ProgressRing, Toast, plus page-specific `QuizPlayer` and `LessonBody`. Pages render `EmptyState` when collections are empty, `Skeleton` while loading, `.notice.error`/`.notice.success` for feedback, and `:focus-visible` rings on interactive elements. Mobile layouts use `max-width: 768px` and `max-width: 480px` breakpoints.

## Screenshots checklist

Capture one desktop screenshot per route for documentation:

- [ ] `/` — LandingPage (light and dark theme)
- [ ] `/login` and `/signup`
- [ ] `/dashboard` — StudentDashboard (courses, badges, billing)
- [ ] `/courses` — CourseCatalogue with filters applied
- [ ] `/courses/:courseId` — CourseDetail (quiz player modal open)
- [ ] `/leaderboard` — podium + your-rank bar
- [ ] `/credentials` — badges + certificates + verification links tabs
- [ ] `/instructor` — Submission Queue + Certificate Approvals tabs
- [ ] `/certificates/:publicId` — public verification page
- [ ] Mobile view (≤480px) of `/dashboard`, `/courses`, `/credentials`

## Stack

- Frontend: React + Vite + CSS
- Backend: Node.js + Express
- Auth, database, and storage: Supabase
- Email: Sendliberty (server-side only)
- Hosting: Vercel

## Local setup

Requirements: Node.js 20.19+ and a Supabase project.

1. Copy the environment templates:

   ```bash
   cp client/.env.example client/.env
   cp server/.env.example server/.env
   ```

2. Fill in the client variables in `client/.env`:
   - `VITE_SUPABASE_URL`: Supabase project URL.
   - `VITE_SUPABASE_ANON_KEY`: Supabase anon/public key.
   - Leave `VITE_API_URL` empty to use the local API at `http://localhost:3000`.

3. Fill in the server variables in `server/.env`:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from Supabase project settings.
   - `CLIENT_URL=http://localhost:5173` and `PORT=3000` for local development.
   - `SL_API_KEY` and `SL_FROM` when Sendliberty is configured.
   - `CRON_SECRET` for scheduled class reminders. Use a long random value; for example, generate one with `openssl rand -base64 32`.

4. In the Supabase SQL Editor, run [`schema.sql`](./schema.sql). It creates/updates the course, quiz, activity, award, points, schedule, notification, Realtime publication, and storage schema. Existing staff roles are migrated to `instructor_admin`; new signups receive the student role.
5. Run [`seed-courses.sql`](./seed-courses.sql) to publish the ten beginner pathways and their starter modules, lesson notes, and introductory checkpoint quizzes. The seed can be re-run without overwriting existing course content.
5b. Optionally run [`seed-course-pack.sql`](./seed-course-pack.sql) for the full introductory course pack in [`talkcyber360-course-pack.json`](./talkcyber360-course-pack.json) (regenerate with `node scripts/generate-course-pack-seed.mjs`): Markdown lesson notes, learning objectives, key-term chips, original inline SVG illustrations, checkpoint quizzes, 100-point module badge definitions, and “Further reading” links. It only inserts missing rows and fills empty fields, so run it after `seed-courses.sql` on existing databases, or instead of it on a fresh database. Fields that cannot map (pricing keys, cover-art briefs, video hints) are documented in the seed header; no external videos or third-party images are embedded.

6. Install dependencies and start both the frontend and API:

   ```bash
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. The Express API runs at `http://localhost:3000` and is started by the same command.

## Supabase and Sendliberty setup

- The Supabase anon key belongs in `client/.env`; the service-role key belongs only in `server/.env`. Never expose the service-role key in the browser or commit either secret.
- In Sendliberty, connect the Gmail/Workspace account at [Accounts](https://sendliberty.com/dashboard/accounts), create an API key at [API keys](https://sendliberty.com/dashboard/keys), then set `SL_API_KEY` and `SL_FROM` in `server/.env`. Do not send secrets through chat.
- Create a Sendliberty email template with slug `verify-email` and `{{name}}` / `{{link}}` variables for signup verification.
- Batch sends for class notices and instructor announcements may require a Sendliberty Pro subscription. Academy batches are capped at 450 recipients per request to stay within the personal Gmail limit.
- Configure Supabase Auth's site URL and redirect allowlist to include the deployed Academy `/login?verified=1` URL and any preview URLs you use.
- Lesson images and assignment PDFs are stored in private Supabase buckets. PDF uploads use short-lived signed URLs and are verified server-side (10 MB maximum).
- A module badge is earned after all its lessons are completed and every quiz in that module has a score of at least 70%. Each module badge grants 100 points; each passed quiz grants 10 points once; on-time assignment submissions grant 20 points; each active study day grants 1 point.
- The cybersecurity and networking introductions have four guided modules each, original lesson notes, custom vector cover art, and checkpoint/pop quizzes. The other tracks start with two beginner modules each. Module badges are issued automatically after the module requirements are met; whole-course certificates remain subject to staff review.
- Starter lessons link to selected public reference pages; TalkCyber360 Academy does not copy proprietary course lessons or media from other platforms. Instructors can add materials they own, have permission to use, or can link to under their license.
- After all modules in a course have badges, a course certificate request is submitted for instructor/admin review. Only approved certificates are emailed to the individual student with a PDF, downloadable in the student dashboard, and visible through a public verification link. A returned request includes the review reason and can be resubmitted.
- Module badges are immediately downloadable as PDFs and shareable through public credential verification pages. Public pages show the student's username and the credential/course details, never their email.
- Supabase Realtime is enabled by the SQL schema for shared live-update events, inbox notifications, and owner-filtered private study plans. Live updates require an active connection; clients refresh after returning to the app if they missed events. Background Web Push is not configured.
- The leaderboard podium places first in gold, second in bronze, and third in silver as requested. The leaderboard uses username-only identities and aggregates achievement points, badges, and approved certificates.

## Vercel deployment

`vercel.json` builds the Vite app, routes `/api/*` to the Express serverless function, serves frontend routes, and schedules one daily class-reminder check. Configure these project environment variables in Vercel:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CLIENT_URL` (the deployed Academy origin)
- `SL_API_KEY`
- `SL_FROM`
- `CRON_SECRET`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Keep all secret values server-side; only the Supabase URL and anon key are prefixed with `VITE_`. Vercel Hobby supports one daily cron invocation. Class notifications and email are sent when a class is scheduled; the daily job sends a follow-up reminder for sessions in the next 48 hours.

## Notifications and PWA notes

- Inbox notifications update while the app is open. Browser notification permission enables foreground pop-ups; this app does not currently register a background Web Push subscription.
- Install the app using the browser's install prompt on supported desktop/Android browsers. On iOS, use Safari's **Add to Home Screen** action.
- The downloadable Academy logo is at [`client/public/talkcyber360-academy-logo.png`](./client/public/talkcyber360-academy-logo.png).
