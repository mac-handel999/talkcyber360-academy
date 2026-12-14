-- TalkCyber360 Academy migration 004: registered_students table
-- Offline payment + registration flow. Staff-only table.

create table if not exists public.registered_students (
  id uuid primary key default gen_random_uuid(),
  reg_no text not null unique,
  full_name text not null,
  email text,
  course_id uuid not null references public.courses(id) on delete cascade,
  plan_id uuid references public.course_plans(id) on delete set null,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid')),
  payment_reference text,
  amount_paid numeric(10,2),
  currency text default 'USD',
  registered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);

create index if not exists idx_registered_students_reg_no on public.registered_students(reg_no);
create index if not exists idx_registered_students_course on public.registered_students(course_id);

alter table public.registered_students enable row level security;

-- Staff only: read
drop policy if exists "registered_students_select_staff" on public.registered_students;
create policy "registered_students_select_staff" on public.registered_students
  for select using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor_admin', 'instructor', 'admin')
    )
  );

-- Staff only: insert
drop policy if exists "registered_students_insert_staff" on public.registered_students;
create policy "registered_students_insert_staff" on public.registered_students
  for insert with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor_admin', 'instructor', 'admin')
    )
  );

-- Staff only: update
drop policy if exists "registered_students_update_staff" on public.registered_students;
create policy "registered_students_update_staff" on public.registered_students
  for update using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor_admin', 'instructor', 'admin')
    )
  );

-- Staff only: delete
drop policy if exists "registered_students_delete_staff" on public.registered_students;
create policy "registered_students_delete_staff" on public.registered_students
  for delete using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role in ('instructor_admin', 'instructor', 'admin')
    )
  );

notify pgrst, 'reload schema';
