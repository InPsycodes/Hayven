-- Clinic workspace, step 1 (2026-12-28): clinics get members, invites and
-- their own supervisors.
--
-- Until now a clinic was an admin-only commercial record (0111): a name,
-- commission terms, a bank account, and therapist_profiles.clinic_id
-- pointing therapists at it for payouts. Nobody at the clinic could log in.
--
-- What this adds:
--
-- 1. A new account type, 'clinic', for an owner or manager who isn't a
--    therapist. Signup can't create one (handle_new_user, 0029, only
--    accepts parent/therapist); only the invite acceptance code sets it,
--    through the service role.
-- 2. clinic_members: who belongs to which clinic, and whether they own it
--    or supervise there. One person can belong to several clinics and keep
--    their own practice. The payout link (therapist_profiles.clinic_id) is
--    unchanged and still set only by Hayven admins.
-- 3. clinic_invites: email invites with a hashed, expiring token.
-- 4. Clinic-scoped supervision. supervisor_assignments.clinic_id says which
--    clinic a supervision belongs to (null = granted platform-wide by a
--    Hayven admin, exactly as before). therapist_child_assignments.clinic_id
--    says which clinic a child's care with that therapist belongs to. A
--    clinic supervisor only reaches children whose assignment carries the
--    same clinic, never the therapist's private clients.
--
-- Owners never get clinical access. The owner pages read counts and names
-- through the service role after checking membership in code; no RLS
-- policy here grants an owner anything on clinical tables.
--
-- Existing behaviour is unchanged: every existing supervisor_assignments row
-- has clinic_id null, so is_supervised_child() returns what it did before.
--
-- Run in the Supabase SQL Editor. The enum value is added first and isn't
-- used anywhere else in this file, so the script can run as one batch.

-- ---------------------------------------------------------------------------
-- 1. Account type
-- ---------------------------------------------------------------------------

alter type public.user_role add value if not exists 'clinic';

-- ---------------------------------------------------------------------------
-- 2. Members
-- ---------------------------------------------------------------------------

create table public.clinic_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  is_owner boolean not null default false,
  is_supervisor boolean not null default false,
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by uuid references public.users(id) on delete set null
);
create unique index clinic_members_active_uniq
  on public.clinic_members (clinic_id, user_id) where status = 'active';
create index clinic_members_user_active on public.clinic_members (user_id) where status = 'active';

alter table public.clinic_members enable row level security;
revoke all on public.clinic_members from anon, authenticated;
-- A signed-in user can see their own memberships (the session uses this to
-- open the supervisor portal to clinic supervisors). Everything else,
-- including every write, goes through server code with the service role.
create policy "members view own memberships" on public.clinic_members
  for select using (user_id = auth.uid());
grant select on public.clinic_members to authenticated;
grant all privileges on public.clinic_members to service_role;

-- ---------------------------------------------------------------------------
-- 3. Invites
-- ---------------------------------------------------------------------------

create table public.clinic_invites (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  is_owner boolean not null default false,
  is_supervisor boolean not null default false,
  -- "Supervised by" chosen when inviting; applied on acceptance.
  supervisor_user_id uuid references public.users(id) on delete set null,
  -- sha256 of the token in the emailed link. The token itself is never stored.
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.users(id) on delete set null
);
create unique index clinic_invites_pending_uniq
  on public.clinic_invites (clinic_id, email) where status = 'pending';

-- Server-only, like clinics (0111): RLS on, no policies, no client grants.
alter table public.clinic_invites enable row level security;
revoke all on public.clinic_invites from anon, authenticated;
grant all privileges on public.clinic_invites to service_role;

-- ---------------------------------------------------------------------------
-- 4. Clinic scope on supervision and on children's care
-- ---------------------------------------------------------------------------

alter table public.supervisor_assignments
  add column if not exists clinic_id uuid references public.clinics(id) on delete cascade;
create index if not exists supervisor_assignments_clinic
  on public.supervisor_assignments (clinic_id) where status = 'active';

alter table public.therapist_child_assignments
  add column if not exists clinic_id uuid references public.clinics(id) on delete set null;
create index if not exists therapist_child_assignments_clinic
  on public.therapist_child_assignments (clinic_id) where status = 'active';

-- Which clinic a child's care belongs to is never the caller's choice.
-- Parents, therapists and supervisors insert assignment rows through the API
-- (0011, 0034, 0062); for them the clinic is always the therapist's payout
-- clinic at that moment, whatever they sent. Only the service role (server
-- code) or the SQL Editor may set it explicitly, and no API caller may
-- change it afterwards. Same reasoning as 0037's reassignment guard: a
-- caller who could set this would pull a child into a clinic supervisor's
-- view.
create function public.guard_assignment_clinic()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_api_caller boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if v_api_caller or new.clinic_id is null then
      new.clinic_id := (select tp.clinic_id from public.therapist_profiles tp where tp.id = new.therapist_id);
    end if;
  elsif v_api_caller and new.clinic_id is distinct from old.clinic_id then
    raise exception 'clinic_id cannot be changed on an assignment.';
  end if;
  return new;
end;
$$;

create trigger guard_therapist_child_assignment_clinic
  before insert or update on public.therapist_child_assignments
  for each row execute procedure public.guard_assignment_clinic();

-- Backfill: care with a therapist who is already a clinic's (payout link)
-- belongs to that clinic.
update public.therapist_child_assignments tca
set clinic_id = tp.clinic_id
from public.therapist_profiles tp
where tp.id = tca.therapist_id
  and tp.clinic_id is not null
  and tca.clinic_id is null;

-- Backfill: therapists already linked to a clinic become its members.
insert into public.clinic_members (clinic_id, user_id)
select tp.clinic_id, tp.user_id
from public.therapist_profiles tp
where tp.clinic_id is not null
  and not exists (
    select 1 from public.clinic_members cm
    where cm.clinic_id = tp.clinic_id and cm.user_id = tp.user_id and cm.status = 'active'
  );

-- Same body as 0095, plus the clinic condition: a platform-wide supervision
-- (clinic_id null) reaches every child of the therapist, as before; a
-- clinic supervision only reaches care that belongs to that clinic.
create or replace function public.is_supervised_child(p_child_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.therapist_child_assignments tca
    join public.supervisor_assignments sa on sa.therapist_id = tca.therapist_id
    join public.users u on u.id = auth.uid()
    where tca.child_id = p_child_id
      and tca.status = 'active'
      and sa.supervisor_id = auth.uid()
      and sa.status = 'active'
      and (sa.clinic_id is null or sa.clinic_id = tca.clinic_id)
      and u.status = 'active'
  );
$$;

-- Does the caller supervise this therapist for care belonging to this
-- clinic (or platform-wide)? Used for the assignment rows themselves.
create function public.is_supervisor_of_assignment(p_therapist_id uuid, p_clinic_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.supervisor_assignments sa
    join public.users u on u.id = auth.uid()
    where sa.supervisor_id = auth.uid()
      and sa.therapist_id = p_therapist_id
      and sa.status = 'active'
      and (sa.clinic_id is null or sa.clinic_id = p_clinic_id)
      and u.status = 'active'
  );
$$;
grant execute on function public.is_supervisor_of_assignment(uuid, uuid) to authenticated, service_role;

-- Platform-wide supervision only (granted by a Hayven admin).
create function public.is_platform_supervisor_of_therapist(p_therapist_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.supervisor_assignments sa
    join public.users u on u.id = auth.uid()
    where sa.supervisor_id = auth.uid()
      and sa.therapist_id = p_therapist_id
      and sa.status = 'active'
      and sa.clinic_id is null
      and u.status = 'active'
  );
$$;
grant execute on function public.is_platform_supervisor_of_therapist(uuid) to authenticated, service_role;

-- The four supervisor policies on therapist_child_assignments (0032, 0034,
-- 0035) checked is_supervisor_of_therapist(therapist_id), which would let a
-- clinic supervisor see and end the therapist's private clients' rows.
-- Read, update and delete now follow the row's clinic. Creating rows stays
-- with platform supervisors: a clinic supervisor could otherwise attach any
-- booked child to a clinic therapist and so into the clinic.
alter policy "supervisor views team assignments" on public.therapist_child_assignments
  using (public.is_supervisor_of_assignment(therapist_id, clinic_id));

alter policy "supervisor updates team assignments" on public.therapist_child_assignments
  using (public.is_supervisor_of_assignment(therapist_id, clinic_id))
  with check (public.is_supervisor_of_assignment(therapist_id, clinic_id));

alter policy "supervisor deletes team assignments" on public.therapist_child_assignments
  using (public.is_supervisor_of_assignment(therapist_id, clinic_id));

alter policy "supervisor assigns team therapist to existing client" on public.therapist_child_assignments
  with check (
    public.is_platform_supervisor_of_therapist(therapist_id)
    and public.child_has_confirmed_booking(child_id)
  );
