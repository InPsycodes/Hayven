-- Therapist waiting list: therapists the team contacts are sent to /join,
-- leave their details, and are invited to apply when their group opens.
--
-- Written only by the server (joinTherapistWaitlist, rate-limited) and by
-- admin actions, both through the service-role client. Admins can also read
-- and update it under RLS. No anon or authenticated grants, so the list
-- (names, emails, phone numbers) can't be read or enumerated through the
-- public API. One row per email.
--
-- "Applied" isn't stored: the admin page shows it when a therapist account
-- with the same email exists, so it can't drift from the real sign-up.
--
-- Additive only: a new table, no change to existing data.

create table public.therapist_waitlist (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null unique check (char_length(email) <= 254),
  -- E.164, e.g. +2348030000000.
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  profession text not null check (profession in (
    'speech', 'occupational', 'physio', 'psychology', 'educational_psychology',
    'behaviour', 'counselling', 'other'
  )),
  -- A PROFESSIONAL_BODIES value, or 'not_registered'.
  professional_body text not null check (professional_body in (
    'mrtb', 'npa', 'nacp', 'anep', 'cpcn', 'other', 'not_registered'
  )),
  state text not null check (char_length(state) <= 40),
  years_in_practice text not null check (years_in_practice in ('under_2', '2_5', '6_10', 'over_10')),
  session_mode text not null check (session_mode in ('online', 'in_person', 'both')),
  referred_by text check (char_length(referred_by) <= 200),
  consent_at timestamptz not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'invited', 'not_now')),
  notes text check (char_length(notes) <= 2000),
  contacted_at timestamptz,
  invited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.therapist_waitlist (status, created_at desc);

alter table public.therapist_waitlist enable row level security;

create policy "admins manage therapist waitlist" on public.therapist_waitlist
  for all using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

revoke all on public.therapist_waitlist from anon, authenticated;
grant all privileges on public.therapist_waitlist to service_role;
