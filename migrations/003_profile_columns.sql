-- TalkCyber360 Academy migration 003: profile columns
-- Adds avatar_url and bio to public.profiles for the /profile page.
-- Idempotent: columns are added only if missing.

alter table public.profiles
  add column if not exists avatar_url text;

alter table public.profiles
  add column if not exists bio text;

comment on column public.profiles.avatar_url is 'URL of the user''s uploaded avatar image.';
comment on column public.profiles.bio is 'Short public bio shown on the profile page.';

-- Make the new columns visible to PostGREST immediately.
notify pgrst, 'reload schema';
