-- talkcyber360 academy schema
-- Run this in the Supabase SQL Editor.

-- profiles: one row per auth user, with a role
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  created_at timestamptz not null default now()
);

-- assignments created by instructors
create table if not exists public.assignments (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  due_date date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- submissions: one per student per assignment
create table if not exists public.submissions (
  id uuid default gen_random_uuid() primary key,
  assignment_id uuid references public.assignments(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  file_path text not null,
  status text not null default 'pending' check (status in ('pending', 'graded')),
  grade numeric(5,2),
  feedback text,
  graded_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  unique (assignment_id, student_id)
);

-- Bring existing installations up to date with the current app model.
alter table public.assignments
  add column if not exists due_date date;

alter table public.submissions
  add column if not exists graded_by uuid references public.profiles(id) on delete set null;

alter table public.submissions
  alter column grade type numeric(5,2)
  using nullif(btrim(grade::text), '')::numeric;

alter table public.submissions
  drop constraint if exists submissions_grade_range;
alter table public.submissions
  add constraint submissions_grade_range
  check (grade is null or (grade >= 0 and grade <= 100));

-- auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

-- profiles: users can read their own, instructors/admins can read all
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  );

drop policy if exists "profiles_update" on public.profiles;
-- Role changes are performed by a trusted administrator, not through the client.

-- assignments: instructors/admins can insert; everyone can read
drop policy if exists "assignments_insert" on public.assignments;
create policy "assignments_insert" on public.assignments
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  );

drop policy if exists "assignments_select" on public.assignments;
create policy "assignments_select" on public.assignments
  for select using (true);

drop policy if exists "assignments_update" on public.assignments;
create policy "assignments_update" on public.assignments
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  );

-- Submission writes are backend-only; the server validates ownership and uploads.
drop policy if exists "submissions_insert" on public.submissions;

drop policy if exists "submissions_select" on public.submissions;
create policy "submissions_select" on public.submissions
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  );

drop policy if exists "submissions_update" on public.submissions;
create policy "submissions_update" on public.submissions
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('instructor', 'admin'))
  );

-- storage bucket for assignment PDFs (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assignments', 'assignments', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

-- Uploads and downloads go through the backend, which uses the service-role key.
drop policy if exists "assignments_upload" on storage.objects;

drop policy if exists "assignments_read" on storage.objects;

-- promote the first instructor after signup
-- update public.profiles set role = 'instructor' where email = 'you@example.com';