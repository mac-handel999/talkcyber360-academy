-- TalkCyber360 Academy — course-pack columns (additive, idempotent)
-- Safe to run on a live database: adds only new columns with defaults,
-- never renames, drops, or overwrites existing data.
-- Mirrors the additive ALTERs in schema.sql and seed-course-pack.sql.

alter table public.courses
  add column if not exists reference_links jsonb not null default '[]'::jsonb;
alter table public.courses
  add column if not exists certificate_title text;

alter table public.course_modules
  add column if not exists badge_name text;
alter table public.course_modules
  add column if not exists badge_description text;
alter table public.course_modules
  add column if not exists badge_points smallint not null default 100
  check (badge_points between 0 and 10000);

alter table public.course_lessons
  add column if not exists objectives jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists key_terms jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists illustration_svg text;
alter table public.course_lessons
  add column if not exists estimated_minutes smallint
  check (estimated_minutes is null or estimated_minutes between 1 and 600);

alter table public.course_quizzes
  add column if not exists pass_percent smallint not null default 70
  check (pass_percent between 1 and 100);
