# TalkCyber360 Academy

TalkCyber360 Academy is a React + Node.js assignment portal built with Supabase for authentication, role-based access, and private PDF storage.

## Stack

- Frontend: React + Vite + CSS
- Backend: Node.js + Express
- Auth + DB + Storage: Supabase (Postgres, Auth, private storage bucket)

## Prerequisites

- Node.js 18+
- A Supabase project

## Setup

1. Copy the client env file:
   ```bash
   cp client/.env.example client/.env
   ```

2. Copy the server env file:
   ```bash
   cp server/.env.example server/.env
   ```

3. Fill in the values from your Supabase project:
   - `client/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`
   - `server/.env`: `PORT`, `CLIENT_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

4. Run the database schema in Supabase SQL Editor using `schema.sql`.
   If the project was already initialized, run the updated script again to
   apply the submission grading columns, private PDF bucket limits, and
   backend-only write policies.

5. Install dependencies:
   ```bash
   npm install
   ```

6. Start the app:
   ```bash
   npm run dev
   ```

7. Open the client in your browser, usually at `http://localhost:5173`.

## Important notes

- The `SUPABASE_SERVICE_ROLE_KEY` belongs only in the server `.env` file.
- PDFs are uploaded through the authenticated backend, limited to 10 MB, and
  stored in the private `assignments` bucket. The backend checks the extension,
  MIME type, and PDF signature before saving a submission.
- Instructors and admins can grade submissions through the protected backend
  endpoint. Promote trusted staff accounts in Supabase SQL Editor; signup always
  creates student profiles.
- The backend verifies user roles from `profiles` and issues short-lived signed
  URLs only to the submission owner or staff.
