-- talkcyber360 academy schema
-- Run this in the Supabase SQL Editor.

-- profiles: one row per auth user, with a role
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  username text unique,
  student_reg_no text unique,
  role text not null default 'student' check (role in ('student', 'instructor_admin', 'instructor', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists username text;
alter table public.profiles
  add column if not exists student_reg_no text;

create unique index if not exists profiles_username_unique
  on public.profiles(username) where username is not null;
create unique index if not exists profiles_student_reg_no_unique
  on public.profiles(student_reg_no) where student_reg_no is not null;

-- Migrate the earlier split staff roles to the unified instructor_admin role.
alter table public.profiles
  drop constraint if exists profiles_role_check;
update public.profiles
set role = 'instructor_admin'
where role in ('instructor', 'admin');

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'instructor_admin'));

-- Courses can contain multiple assignments.
create table if not exists public.courses (
  id uuid default gen_random_uuid() primary key,
  course_code text not null unique,
  course_name text not null,
  description text not null default '',
  level text not null default 'Beginner',
  estimated_hours smallint not null default 4 check (estimated_hours between 1 and 200),
  thumbnail_url text,
  instructor_id uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.courses
  add column if not exists description text not null default '';
alter table public.courses
  add column if not exists level text not null default 'Beginner';
alter table public.courses
  add column if not exists estimated_hours smallint not null default 4
  check (estimated_hours between 1 and 200);
alter table public.courses
  add column if not exists thumbnail_url text;
alter table public.courses
  add column if not exists reference_links jsonb not null default '[]'::jsonb;
alter table public.courses
  add column if not exists certificate_title text;

create table if not exists public.course_pricing (
  id uuid default gen_random_uuid() primary key,
  course_id uuid references public.courses(id) on delete cascade not null,
  duration_months smallint not null check (duration_months > 0),
  price_usd numeric not null check (price_usd >= 0),
  certification_exam text,
  created_at timestamptz not null default now(),
  unique (course_id, duration_months)
);

-- Assignments and submissions are defined before leaderboard functions reference them.
create table if not exists public.assignments (
  id uuid default gen_random_uuid() primary key,
  course_id uuid references public.courses(id) on delete cascade,
  title text not null,
  description text,
  due_date date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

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

alter table public.assignments
  add column if not exists due_date date;
alter table public.assignments
  add column if not exists course_id uuid references public.courses(id) on delete cascade;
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

-- Course lessons are self-paced; students track their own completion.
create table if not exists public.course_lessons (
  id uuid default gen_random_uuid() primary key,
  course_id uuid references public.courses(id) on delete cascade not null,
  title text not null,
  content text not null default '',
  resource_url text,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists course_lessons_course_order_idx
  on public.course_lessons(course_id, sort_order, created_at);

create table if not exists public.course_modules (
  id uuid default gen_random_uuid() primary key,
  course_id uuid references public.courses(id) on delete cascade not null,
  title text not null,
  description text,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);

create index if not exists course_modules_course_order_idx
  on public.course_modules(course_id, sort_order, created_at);

alter table public.course_lessons
  add column if not exists module_id uuid references public.course_modules(id) on delete set null;
alter table public.course_lessons
  add column if not exists image_path text;
alter table public.course_lessons
  add column if not exists image_alt text;
alter table public.course_lessons
  add column if not exists objectives jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists key_terms jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists illustration_svg text;
alter table public.course_lessons
  add column if not exists estimated_minutes smallint
  check (estimated_minutes is null or estimated_minutes between 1 and 600);
alter table public.course_modules
  add column if not exists badge_name text;
alter table public.course_modules
  add column if not exists badge_description text;
alter table public.course_modules
  add column if not exists badge_points smallint not null default 100
  check (badge_points between 0 and 10000);

create table if not exists public.course_lesson_progress (
  lesson_id uuid references public.course_lessons(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  completed_at timestamptz not null default now(),
  primary key (lesson_id, student_id)
);

create table if not exists public.course_quizzes (
  id uuid default gen_random_uuid() primary key,
  module_id uuid references public.course_modules(id) on delete cascade not null,
  title text not null,
  description text,
  is_pop_quiz boolean not null default false,
  max_attempts smallint not null default 3 check (max_attempts between 1 and 10),
  created_at timestamptz not null default now()
);
alter table public.course_quizzes
  add column if not exists is_pop_quiz boolean not null default false;
alter table public.course_quizzes
  add column if not exists pass_percent smallint not null default 70
  check (pass_percent between 1 and 100);

create table if not exists public.course_quiz_questions (
  id uuid default gen_random_uuid() primary key,
  quiz_id uuid references public.course_quizzes(id) on delete cascade not null,
  prompt text not null,
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 6),
  correct_index smallint not null check (
    correct_index >= 0 and correct_index < jsonb_array_length(choices)
  ),
  explanation text,
  sort_order integer not null default 0 check (sort_order >= 0)
);

create index if not exists course_quiz_questions_order_idx
  on public.course_quiz_questions(quiz_id, sort_order);

create table if not exists public.course_quiz_attempts (
  id uuid default gen_random_uuid() primary key,
  quiz_id uuid references public.course_quizzes(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  answers jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now()
);

create table if not exists public.module_badges (
  id uuid default gen_random_uuid() primary key,
  public_id uuid not null default gen_random_uuid() unique,
  module_id uuid references public.course_modules(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  earned_at timestamptz not null default now(),
  unique (module_id, student_id)
);

create table if not exists public.course_certificates (
  id uuid default gen_random_uuid() primary key,
  public_id uuid not null default gen_random_uuid() unique,
  course_id uuid references public.courses(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'issuing', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create index if not exists course_certificates_review_idx
  on public.course_certificates(status, created_at);

create table if not exists public.academy_point_events (
  id uuid default gen_random_uuid() primary key,
  student_id uuid references public.profiles(id) on delete cascade not null,
  event_type text not null check (
    event_type in ('module_badge', 'quiz_pass', 'on_time_assignment', 'active_day')
  ),
  source_key text not null,
  points integer not null check (points > 0),
  created_at timestamptz not null default now(),
  unique (student_id, event_type, source_key)
);

create index if not exists academy_point_events_student_idx
  on public.academy_point_events(student_id, created_at desc);

create table if not exists public.academy_live_events (
  id uuid default gen_random_uuid() primary key,
  topic text not null,
  created_at timestamptz not null default now()
);

create index if not exists academy_live_events_created_idx
  on public.academy_live_events(created_at desc);

create or replace function public.submit_course_quiz_attempt(
  p_quiz_id uuid,
  p_student_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  quiz_row public.course_quizzes%rowtype;
  question_row record;
  question_total integer;
  attempt_total integer;
  choice_index integer;
  correct_total integer := 0;
  result_answers jsonb := '[]'::jsonb;
  saved_attempt public.course_quiz_attempts%rowtype;
begin
  select * into quiz_row
  from public.course_quizzes
  where id = p_quiz_id
  for update;

  if not found then
    raise exception 'QUIZ_NOT_FOUND';
  end if;
  if jsonb_typeof(p_answers) <> 'array' then
    raise exception 'INVALID_QUIZ_ANSWERS';
  end if;

  select count(*) into question_total
  from public.course_quiz_questions
  where quiz_id = p_quiz_id;

  if question_total = 0
    or jsonb_array_length(p_answers) <> question_total
    or (
      select count(distinct answer->>'question_id')
      from jsonb_array_elements(p_answers) as submitted_answers(answer)
    ) <> question_total
    or exists (
      select 1
      from jsonb_array_elements(p_answers) as submitted_answers(answer)
      where coalesce(answer->>'choice_index', '') !~ '^[0-5]$'
    )
    or exists (
      select 1
      from jsonb_array_elements(p_answers) as submitted_answers(answer)
      where not exists (
        select 1
        from public.course_quiz_questions question
        where question.id::text = answer->>'question_id'
          and question.quiz_id = p_quiz_id
      )
    )
  then
    raise exception 'INVALID_QUIZ_ANSWERS';
  end if;

  select count(*) into attempt_total
  from public.course_quiz_attempts
  where quiz_id = p_quiz_id and student_id = p_student_id;
  if attempt_total >= quiz_row.max_attempts then
    raise exception 'QUIZ_ATTEMPTS_EXHAUSTED';
  end if;

  for question_row in
    select id, choices, correct_index, explanation
    from public.course_quiz_questions
    where quiz_id = p_quiz_id
    order by sort_order, id
  loop
    select (answer->>'choice_index')::integer into choice_index
    from jsonb_array_elements(p_answers) as submitted_answers(answer)
    where answer->>'question_id' = question_row.id::text;

    if choice_index is null
      or choice_index < 0
      or choice_index >= jsonb_array_length(question_row.choices)
    then
      raise exception 'INVALID_QUIZ_ANSWERS';
    end if;

    if choice_index = question_row.correct_index then
      correct_total := correct_total + 1;
    end if;

    result_answers := result_answers || jsonb_build_array(jsonb_build_object(
      'question_id', question_row.id,
      'choice_index', choice_index,
      'correct', choice_index = question_row.correct_index,
      'correct_index', question_row.correct_index,
      'explanation', question_row.explanation
    ));
  end loop;

  insert into public.course_quiz_attempts (
    quiz_id, student_id, score, total_questions, answers
  ) values (
    p_quiz_id, p_student_id, correct_total, question_total, result_answers
  )
  returning * into saved_attempt;

  return to_jsonb(saved_attempt);
end;
$$;

revoke all on function public.submit_course_quiz_attempt(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.submit_course_quiz_attempt(uuid, uuid, jsonb) to service_role;

create index if not exists course_quiz_attempts_student_quiz_idx
  on public.course_quiz_attempts(student_id, quiz_id, submitted_at desc);

create table if not exists public.personal_study_schedule (
  id uuid default gen_random_uuid() primary key,
  student_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  notes text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists personal_study_schedule_student_start_idx
  on public.personal_study_schedule(student_id, starts_at);

create table if not exists public.class_sessions (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  teams_url text,
  created_by uuid references public.profiles(id) on delete set null,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists class_sessions_start_idx on public.class_sessions(starts_at);

create table if not exists public.academy_announcements (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  body text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  class_session_id uuid references public.class_sessions(id) on delete cascade,
  announcement_id uuid references public.academy_announcements(id) on delete cascade,
  module_badge_id uuid references public.module_badges(id) on delete cascade,
  certificate_id uuid references public.course_certificates(id) on delete cascade,
  title text not null,
  body text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, class_session_id),
  unique (profile_id, announcement_id)
);

alter table public.notifications
  add column if not exists module_badge_id uuid references public.module_badges(id) on delete cascade;
alter table public.notifications
  add column if not exists certificate_id uuid references public.course_certificates(id) on delete cascade;
create unique index if not exists notifications_profile_badge_unique
  on public.notifications(profile_id, module_badge_id);
create unique index if not exists notifications_profile_certificate_unique
  on public.notifications(profile_id, certificate_id);

create index if not exists notifications_profile_created_idx
  on public.notifications(profile_id, created_at desc);

create table if not exists public.student_activity (
  student_id uuid references public.profiles(id) on delete cascade not null,
  activity_date date not null default current_date,
  primary key (student_id, activity_date)
);

create index if not exists student_activity_date_idx on public.student_activity(activity_date);

create or replace function public.track_student_learning_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.student_activity (student_id, activity_date)
  values (new.student_id, current_date)
  on conflict (student_id, activity_date) do nothing;
  return new;
end;
$$;

drop trigger if exists track_lesson_completion_activity on public.course_lesson_progress;
create trigger track_lesson_completion_activity
  after insert on public.course_lesson_progress
  for each row execute procedure public.track_student_learning_activity();

drop trigger if exists track_quiz_attempt_activity on public.course_quiz_attempts;
create trigger track_quiz_attempt_activity
  after insert on public.course_quiz_attempts
  for each row execute procedure public.track_student_learning_activity();

create or replace function public.evaluate_course_awards(
  p_student_id uuid,
  p_course_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  module_row record;
  badge_id uuid;
  certificate_id uuid;
  badges_awarded integer := 0;
  certificate_submitted boolean := false;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_student_id and role = 'student'
  ) then
    raise exception 'STUDENT_NOT_FOUND';
  end if;
  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception 'COURSE_NOT_FOUND';
  end if;

  for module_row in
    select module.id, module.title
    from public.course_modules module
    where module.course_id = p_course_id
      and exists (
        select 1 from public.course_lessons lesson
        where lesson.module_id = module.id
      )
      and not exists (
        select 1
        from public.course_lessons lesson
        where lesson.module_id = module.id
          and not exists (
            select 1 from public.course_lesson_progress progress
            where progress.lesson_id = lesson.id
              and progress.student_id = p_student_id
          )
      )
      and not exists (
        select 1
        from public.course_quizzes quiz
        where quiz.module_id = module.id
          and (
            not exists (
              select 1 from public.course_quiz_questions question
              where question.quiz_id = quiz.id
            )
            or not exists (
              select 1
              from public.course_quiz_attempts attempt
              where attempt.quiz_id = quiz.id
                and attempt.student_id = p_student_id
                and attempt.score * 100 >= attempt.total_questions * 70
            )
          )
      )
  loop
    insert into public.module_badges (module_id, student_id)
    values (module_row.id, p_student_id)
    on conflict (module_id, student_id) do nothing
    returning id into badge_id;

    if badge_id is not null then
      badges_awarded := badges_awarded + 1;
      insert into public.academy_point_events (student_id, event_type, source_key, points)
      values (p_student_id, 'module_badge', module_row.id::text, 100)
      on conflict (student_id, event_type, source_key) do nothing;
      insert into public.notifications (
        profile_id, module_badge_id, title, body, link
      ) values (
        p_student_id,
        badge_id,
        'Module badge earned',
        'You completed ' || module_row.title || ' and earned a new cybersecurity badge.',
        '/dashboard#credentials'
      )
      on conflict (profile_id, module_badge_id) do nothing;
    end if;
    badge_id := null;
  end loop;

  insert into public.academy_point_events (student_id, event_type, source_key, points)
  select p_student_id, 'quiz_pass', quiz.id::text, 10
  from public.course_quizzes quiz
  where quiz.module_id in (
    select id from public.course_modules where course_id = p_course_id
  )
    and exists (
      select 1
      from public.course_quiz_attempts attempt
      where attempt.quiz_id = quiz.id
        and attempt.student_id = p_student_id
        and attempt.score * 100 >= attempt.total_questions * 70
    )
  on conflict (student_id, event_type, source_key) do nothing;

  if exists (select 1 from public.course_modules where course_id = p_course_id)
    and not exists (
      select 1
      from public.course_modules module
      where module.course_id = p_course_id
        and not exists (
          select 1 from public.module_badges badge
          where badge.module_id = module.id
            and badge.student_id = p_student_id
        )
    )
  then
    insert into public.course_certificates (course_id, student_id)
    values (p_course_id, p_student_id)
    on conflict (course_id, student_id) do update
      set status = 'pending_review',
          reviewed_by = null,
          reviewed_at = null,
          rejection_reason = null
      where public.course_certificates.status = 'rejected'
    returning id into certificate_id;

    if certificate_id is not null then
      certificate_submitted := true;
      insert into public.notifications (
        profile_id, certificate_id, title, body, link
      ) values (
        p_student_id,
        certificate_id,
        'Course certificate awaiting review',
        'Your course completion has been submitted for staff assessment and approval.',
        '/dashboard#credentials'
      )
      on conflict (profile_id, certificate_id) do update
        set title = excluded.title,
            body = excluded.body,
            link = excluded.link,
            read_at = null;
    end if;
  end if;

  return jsonb_build_object(
    'badges_awarded', badges_awarded,
    'certificate_submitted', certificate_submitted
  );
end;
$$;

revoke all on function public.evaluate_course_awards(uuid, uuid) from public, anon, authenticated;
grant execute on function public.evaluate_course_awards(uuid, uuid) to service_role;

create or replace function public.award_daily_activity_point()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.academy_point_events (student_id, event_type, source_key, points)
  values (new.student_id, 'active_day', new.activity_date::text, 1)
  on conflict (student_id, event_type, source_key) do nothing;
  return new;
end;
$$;

drop trigger if exists award_daily_activity_point on public.student_activity;
create trigger award_daily_activity_point
  after insert on public.student_activity
  for each row execute procedure public.award_daily_activity_point();

create or replace function public.award_on_time_submission_point()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.academy_point_events (student_id, event_type, source_key, points)
  select new.student_id, 'on_time_assignment', new.id::text, 20
  from public.assignments assignment
  where assignment.id = new.assignment_id
    and assignment.due_date is not null
    and new.submitted_at < (assignment.due_date + 1)::timestamptz
  on conflict (student_id, event_type, source_key) do nothing;
  return new;
end;
$$;

drop trigger if exists award_on_time_submission_point on public.submissions;
create trigger award_on_time_submission_point
  after insert on public.submissions
  for each row execute procedure public.award_on_time_submission_point();

create or replace function public.publish_academy_live_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.academy_live_events (topic)
  values (tg_table_name);
  delete from public.academy_live_events
  where created_at < now() - interval '14 days';
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.publish_academy_live_event() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'courses', 'course_modules', 'course_lessons', 'course_quizzes',
    'course_quiz_attempts', 'course_lesson_progress', 'assignments',
    'submissions', 'class_sessions', 'academy_announcements',
    'module_badges', 'course_certificates', 'academy_point_events'
  ]
  loop
    execute format('drop trigger if exists academy_live_event on public.%I', table_name);
    execute format(
      'create trigger academy_live_event after insert or update or delete on public.%I for each row execute procedure public.publish_academy_live_event()',
      table_name
    );
  end loop;
end;
$$;

create or replace function public.get_academy_leaderboard()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with students as (
    select id, username
    from public.profiles
    where role = 'student' and username is not null
  ),
  point_scores as (
    select student_id, coalesce(sum(points), 0)::integer as value
    from public.academy_point_events
    group by student_id
  ),
  badge_scores as (
    select student_id, count(*)::integer as value
    from public.module_badges
    group by student_id
  ),
  certificate_scores as (
    select student_id, count(*)::integer as value
    from public.course_certificates
    where status = 'approved'
    group by student_id
  ),
  overall_scores as (
    select s.username,
      coalesce(points.value, 0)::integer as points,
      coalesce(badges.value, 0)::integer as badges,
      coalesce(certificates.value, 0)::integer as certificates
    from students s
    left join point_scores points on points.student_id = s.id
    left join badge_scores badges on badges.student_id = s.id
    left join certificate_scores certificates on certificates.student_id = s.id
  ),
  active_scores as (
    select s.id, s.username, count(a.activity_date)::integer as value
    from students s
    left join public.student_activity a
      on a.student_id = s.id and a.activity_date >= current_date - 29
    group by s.id, s.username
  ),
  on_time_scores as (
    select s.id, s.username, count(assignment.id)::integer as value
    from students s
    left join public.submissions sub on sub.student_id = s.id
    left join public.assignments assignment on assignment.id = sub.assignment_id
      and assignment.due_date is not null
      and sub.submitted_at < (assignment.due_date + 1)::timestamptz
    group by s.id, s.username
  ),
  activity_ranked as (
    select student_id, activity_date,
      row_number() over (partition by student_id order by activity_date desc) as day_rank
    from public.student_activity
    where activity_date >= current_date - 364 and activity_date <= current_date
  ),
  latest_activity as (
    select student_id, max(activity_date) as latest_date
    from public.student_activity
    where activity_date >= current_date - 1 and activity_date <= current_date
    group by student_id
  ),
  streak_scores as (
    select s.id, s.username, count(r.activity_date)::integer as value
    from students s
    left join latest_activity latest on latest.student_id = s.id
    left join activity_ranked r on r.student_id = s.id
      and latest.latest_date is not null
      and r.activity_date = latest.latest_date - (r.day_rank::integer - 1)
    group by s.id, s.username
  ),
  module_totals as (
    select module.id, count(lesson.id)::integer as total_lessons
    from public.course_modules module
    join public.course_lessons lesson on lesson.module_id = module.id
    group by module.id
  ),
  module_completion as (
    select progress.student_id, lesson.module_id, count(*)::integer as completed_lessons
    from public.course_lesson_progress progress
    join public.course_lessons lesson on lesson.id = progress.lesson_id
    group by progress.student_id, lesson.module_id
  ),
  learning_scores as (
    select s.id, s.username, count(module_totals.id)::integer as value
    from students s
    left join module_completion completion on completion.student_id = s.id
    left join module_totals on module_totals.id = completion.module_id
      and module_totals.total_lessons = completion.completed_lessons
    group by s.id, s.username
  )
  select jsonb_build_object(
    'overall', coalesce((
      select jsonb_agg(jsonb_build_object(
        'username', ranked.username,
        'points', ranked.points,
        'badges', ranked.badges,
        'certificates', ranked.certificates
      ) order by ranked.points desc, ranked.username)
      from (
        select username, points, badges, certificates
        from overall_scores
        where points > 0 or badges > 0 or certificates > 0
        order by points desc, username
        limit 20
      ) ranked
    ), '[]'::jsonb),
    'active', coalesce((
      select jsonb_agg(jsonb_build_object('username', ranked.username, 'value', ranked.value)
        order by ranked.value desc, ranked.username)
      from (select username, value from active_scores where value > 0 order by value desc, username limit 10) ranked
    ), '[]'::jsonb),
    'on_time', coalesce((
      select jsonb_agg(jsonb_build_object('username', ranked.username, 'value', ranked.value)
        order by ranked.value desc, ranked.username)
      from (select username, value from on_time_scores where value > 0 order by value desc, username limit 10) ranked
    ), '[]'::jsonb),
    'streaks', coalesce((
      select jsonb_agg(jsonb_build_object('username', ranked.username, 'value', ranked.value)
        order by ranked.value desc, ranked.username)
      from (select username, value from streak_scores where value > 0 order by value desc, username limit 10) ranked
    ), '[]'::jsonb),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object('username', ranked.username, 'value', ranked.value)
        order by ranked.value desc, ranked.username)
      from (select username, value from learning_scores where value > 0 order by value desc, username limit 10) ranked
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_academy_leaderboard() from public, anon;
grant execute on function public.get_academy_leaderboard() to authenticated;
revoke all on function public.track_student_learning_activity() from public, anon, authenticated;

-- auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, username, student_reg_no, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'username', ''),
    nullif(new.raw_user_meta_data->>'student_reg_no', ''),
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
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.course_lessons enable row level security;
alter table public.course_lesson_progress enable row level security;
alter table public.course_quizzes enable row level security;
alter table public.course_quiz_questions enable row level security;
alter table public.course_quiz_attempts enable row level security;
alter table public.personal_study_schedule enable row level security;
alter table public.class_sessions enable row level security;
alter table public.academy_announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.student_activity enable row level security;
alter table public.module_badges enable row level security;
alter table public.course_certificates enable row level security;
alter table public.academy_point_events enable row level security;
alter table public.academy_live_events enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

-- profiles: users can read their own, instructors/admins can read all
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update" on public.profiles;
-- Role changes are performed by a trusted administrator, not through the client.

-- Courses: staff manage; authenticated users read.
drop policy if exists "courses_select" on public.courses;
create policy "courses_select" on public.courses
  for select using (true);

drop policy if exists "courses_insert" on public.courses;
create policy "courses_insert" on public.courses
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "courses_update" on public.courses;
create policy "courses_update" on public.courses
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "courses_delete" on public.courses;
create policy "courses_delete" on public.courses
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- Course pricing: authenticated users read; staff manage.
alter table public.course_pricing enable row level security;

drop policy if exists "course_pricing_select" on public.course_pricing;
create policy "course_pricing_select" on public.course_pricing
  for select using (true);

drop policy if exists "course_pricing_insert" on public.course_pricing;
create policy "course_pricing_insert" on public.course_pricing
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_pricing_update" on public.course_pricing;
create policy "course_pricing_update" on public.course_pricing
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_pricing_delete" on public.course_pricing;
create policy "course_pricing_delete" on public.course_pricing
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_modules_select" on public.course_modules;
create policy "course_modules_select" on public.course_modules
  for select using (auth.uid() is not null);

drop policy if exists "course_modules_insert" on public.course_modules;
create policy "course_modules_insert" on public.course_modules
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_modules_update" on public.course_modules;
create policy "course_modules_update" on public.course_modules
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_modules_delete" on public.course_modules;
create policy "course_modules_delete" on public.course_modules
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_lessons_select" on public.course_lessons;
create policy "course_lessons_select" on public.course_lessons
  for select using (auth.uid() is not null);

drop policy if exists "course_quizzes_select" on public.course_quizzes;
create policy "course_quizzes_select" on public.course_quizzes
  for select using (auth.uid() is not null);

drop policy if exists "course_quizzes_insert" on public.course_quizzes;
create policy "course_quizzes_insert" on public.course_quizzes
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_quizzes_update" on public.course_quizzes;
create policy "course_quizzes_update" on public.course_quizzes
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_quizzes_delete" on public.course_quizzes;
create policy "course_quizzes_delete" on public.course_quizzes
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- Correct answers remain private to server-side grading.
drop policy if exists "course_quiz_questions_select" on public.course_quiz_questions;
drop policy if exists "course_quiz_questions_insert" on public.course_quiz_questions;
drop policy if exists "course_quiz_questions_update" on public.course_quiz_questions;
drop policy if exists "course_quiz_questions_delete" on public.course_quiz_questions;

drop policy if exists "course_quiz_attempts_select" on public.course_quiz_attempts;
create policy "course_quiz_attempts_select" on public.course_quiz_attempts
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "course_quiz_attempts_insert" on public.course_quiz_attempts;
drop policy if exists "course_quiz_attempts_update" on public.course_quiz_attempts;
drop policy if exists "course_quiz_attempts_delete" on public.course_quiz_attempts;

drop policy if exists "personal_study_schedule_select" on public.personal_study_schedule;
create policy "personal_study_schedule_select" on public.personal_study_schedule
  for select using (auth.uid() = student_id);
drop policy if exists "personal_study_schedule_insert" on public.personal_study_schedule;
create policy "personal_study_schedule_insert" on public.personal_study_schedule
  for insert with check (
    auth.uid() = student_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
  );
drop policy if exists "personal_study_schedule_update" on public.personal_study_schedule;
create policy "personal_study_schedule_update" on public.personal_study_schedule
  for update using (auth.uid() = student_id) with check (auth.uid() = student_id);
drop policy if exists "personal_study_schedule_delete" on public.personal_study_schedule;
create policy "personal_study_schedule_delete" on public.personal_study_schedule
  for delete using (auth.uid() = student_id);

drop policy if exists "class_sessions_select" on public.class_sessions;
create policy "class_sessions_select" on public.class_sessions
  for select using (auth.uid() is not null);
drop policy if exists "class_sessions_insert" on public.class_sessions;
create policy "class_sessions_insert" on public.class_sessions
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "class_sessions_update" on public.class_sessions;
create policy "class_sessions_update" on public.class_sessions
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "class_sessions_delete" on public.class_sessions;
create policy "class_sessions_delete" on public.class_sessions
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "academy_announcements_select" on public.academy_announcements;
create policy "academy_announcements_select" on public.academy_announcements
  for select using (auth.uid() is not null);
drop policy if exists "academy_announcements_insert" on public.academy_announcements;
create policy "academy_announcements_insert" on public.academy_announcements
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "academy_announcements_update" on public.academy_announcements;
drop policy if exists "academy_announcements_delete" on public.academy_announcements;

drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications
  for select using (auth.uid() = profile_id);
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
drop policy if exists "notifications_insert" on public.notifications;
drop policy if exists "notifications_delete" on public.notifications;

drop policy if exists "student_activity_select" on public.student_activity;
drop policy if exists "student_activity_insert" on public.student_activity;
drop policy if exists "student_activity_update" on public.student_activity;
drop policy if exists "student_activity_delete" on public.student_activity;

drop policy if exists "module_badges_select" on public.module_badges;
create policy "module_badges_select" on public.module_badges
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "course_certificates_select" on public.course_certificates;
create policy "course_certificates_select" on public.course_certificates
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );
drop policy if exists "academy_point_events_select" on public.academy_point_events;
create policy "academy_point_events_select" on public.academy_point_events
  for select using (auth.uid() = student_id);
drop policy if exists "academy_live_events_select" on public.academy_live_events;
create policy "academy_live_events_select" on public.academy_live_events
  for select using (auth.uid() is not null);
drop policy if exists "academy_live_events_insert" on public.academy_live_events;
drop policy if exists "academy_live_events_update" on public.academy_live_events;
drop policy if exists "academy_live_events_delete" on public.academy_live_events;

drop policy if exists "course_lessons_insert" on public.course_lessons;
create policy "course_lessons_insert" on public.course_lessons
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_lessons_update" on public.course_lessons;
create policy "course_lessons_update" on public.course_lessons
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_lessons_delete" on public.course_lessons;
create policy "course_lessons_delete" on public.course_lessons
  for delete using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_lesson_progress_select" on public.course_lesson_progress;
create policy "course_lesson_progress_select" on public.course_lesson_progress
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "course_lesson_progress_insert" on public.course_lesson_progress;
create policy "course_lesson_progress_insert" on public.course_lesson_progress
  for insert with check (
    auth.uid() = student_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
  );

drop policy if exists "course_lesson_progress_update" on public.course_lesson_progress;

drop policy if exists "course_lesson_progress_delete" on public.course_lesson_progress;
create policy "course_lesson_progress_delete" on public.course_lesson_progress
  for delete using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- assignments: instructors/admins can insert; everyone can read
drop policy if exists "assignments_insert" on public.assignments;
create policy "assignments_insert" on public.assignments
  for insert with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "assignments_select" on public.assignments;
create policy "assignments_select" on public.assignments
  for select using (true);

drop policy if exists "assignments_update" on public.assignments;
create policy "assignments_update" on public.assignments
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- Submission writes are backend-only; the server validates ownership and uploads.
drop policy if exists "submissions_insert" on public.submissions;

drop policy if exists "submissions_select" on public.submissions;
create policy "submissions_select" on public.submissions
  for select using (
    auth.uid() = student_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

drop policy if exists "submissions_update" on public.submissions;
create policy "submissions_update" on public.submissions
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor_admin')
  );

-- storage bucket for assignment PDFs (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assignments', 'assignments', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-media', 'course-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

grant select on public.academy_live_events to authenticated;

do $$
declare
  realtime_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach realtime_table in array array['academy_live_events', 'notifications', 'personal_study_schedule']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = realtime_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', realtime_table);
      end if;
    end loop;
  end if;
end;
$$;

-- Uploads and downloads go through the backend, which uses the service-role key.
drop policy if exists "assignments_upload" on storage.objects;

drop policy if exists "assignments_read" on storage.objects;

-- promote the first instructor after signup
-- update public.profiles set role = 'instructor_admin' where email = 'you@example.com';