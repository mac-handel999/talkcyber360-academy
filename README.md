# TalkCyber360 Academy

TalkCyber360 Academy is a responsive, installable cybersecurity learning platform with student and instructor portals, Supabase authentication and storage, and a Vercel serverless API.

## Features

- Branded, responsive landing page and sign-in/sign-up experience with light and dark themes.
- Self-paced courses organized into modules and lessons, including written materials, resource links, and images.
- Instructor course authoring, assignments, PDF submissions, grading, and feedback.
- Module quizzes and pop-up quizzes with server-side answer grading and up to three attempts by default.
- Private student study plans, shared Microsoft Teams class schedules, student notification inbox, and memo announcements.
- Username-only leaderboards for recent activity, on-time submissions, learning streaks, and completed modules.
- Installable PWA for supported desktop and mobile browsers.
- Sendliberty transactional email for verification and class/announcement reminders.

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

4. In the Supabase SQL Editor, run [`schema.sql`](./schema.sql). It creates/updates the course, quiz, activity, schedule, notification, and storage schema. Existing staff roles are migrated to `instructor_admin`; new signups receive the student role.

5. Install dependencies and start both the frontend and API:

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
