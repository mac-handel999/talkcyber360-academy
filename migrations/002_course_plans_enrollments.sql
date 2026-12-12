-- talkcyber360 academy migration: course plans + enrollments
-- Run this in the Supabase SQL Editor AFTER schema.sql.
-- Do not edit existing schema rows.

-- course_plans: pricing plans per course, seeded from client/src/config/pricing.js.
create table if not exists public.course_plans (
  id uuid default gen_random_uuid() primary key,
  course_id uuid references public.courses(id) on delete cascade not null,
  duration_months smallint not null check (duration_months > 0),
  price_usd numeric not null check (price_usd >= 0),
  includes_exam boolean not null default false,
  exam_label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (course_id, duration_months)
);

alter table public.course_plans enable row level security;

-- course_plans: authenticated users read; instructor_admin manages.
drop policy if exists "course_plans_select" on public.course_plans;
create policy "course_plans_select" on public.course_plans
  for select using (auth.uid() is not null);

drop policy if exists "course_plans_insert" on public.course_plans;
create policy "course_plans_insert" on public.course_plans
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_plans_update" on public.course_plans;
create policy "course_plans_update" on public.course_plans
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_plans_delete" on public.course_plans;
create policy "course_plans_delete" on public.course_plans
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- Seed course_plans from the pricing config, keyed by course code.
-- Free courses (TC360-101, TC360-102) get no rows.
-- TC360-208: single 6-month plan at $300 including AWS Cloud certification exam.
-- All other courses: 3 months at $60 and 6 months at $120.
with pricing_seed(course_code, duration_months, price_usd, includes_exam, exam_label) as (
  values
    ('TC360-201', 3, 60, false, null),
    ('TC360-201', 6, 120, false, null),
    ('TC360-202', 3, 60, false, null),
    ('TC360-202', 6, 120, false, null),
    ('TC360-203', 3, 60, false, null),
    ('TC360-203', 6, 120, false, null),
    ('TC360-204', 3, 60, false, null),
    ('TC360-204', 6, 120, false, null),
    ('TC360-205', 3, 60, false, null),
    ('TC360-205', 6, 120, false, null),
    ('TC360-206', 3, 60, false, null),
    ('TC360-206', 6, 120, false, null),
    ('TC360-207', 3, 60, false, null),
    ('TC360-207', 6, 120, false, null),
    ('TC360-208', 6, 300, true, 'AWS Cloud certification exam')
)
insert into public.course_plans (course_id, duration_months, price_usd, includes_exam, exam_label, is_active)
select course.id, pricing.duration_months, pricing.price_usd, pricing.includes_exam, pricing.exam_label, true
from pricing_seed pricing
join public.courses course on course.course_code = pricing.course_code
on conflict (course_id, duration_months) do nothing;

-- enrollments: a student's enrollment in a course under a chosen plan.
create table if not exists public.enrollments (
  id uuid default gen_random_uuid() primary key,
  student_id uuid references public.profiles(id) on delete cascade not null,
  course_id uuid references public.courses(id) on delete cascade not null,
  plan_id uuid references public.course_plans(id) on delete set null,
  duration_months smallint not null check (duration_months > 0),
  price_paid_usd numeric not null check (price_paid_usd >= 0),
  status text not null default 'pending_payment'
    check (status in ('active', 'pending_payment', 'expired', 'cancelled')),
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, course_id)
);

alter table public.enrollments enable row level security;

-- enrollments: students read only their own; instructor_admin manages all.
drop policy if exists "enrollments_select" on public.enrollments;
create policy "enrollments_select" on public.enrollments
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "enrollments_insert" on public.enrollments;
create policy "enrollments_insert" on public.enrollments
  for insert with check (
    auth.uid() = student_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
  );

drop policy if exists "enrollments_update" on public.enrollments;
create policy "enrollments_update" on public.enrollments
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "enrollments_delete" on public.enrollments;
create policy "enrollments_delete" on public.enrollments
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- Track enrollment lifecycle in the realtime publication.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'enrollments'
    ) then
      execute format('alter publication supabase_realtime add table public.%I', 'enrollments');
    end if;
  end if;
end
$$;

-- Keep updated_at current on enrollment changes.
create or replace function public.set_enrollment_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_enrollment_updated_at on public.enrollments;
create trigger set_enrollment_updated_at
  before update on public.enrollments
  for each row execute procedure public.set_enrollment_updated_at();
