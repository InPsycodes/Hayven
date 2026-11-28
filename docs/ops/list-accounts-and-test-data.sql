-- READ-ONLY. Lists every account on the platform with a summary of what is
-- attached to it, and marks the ones that look like test accounts, so the
-- owner can decide what to remove before real families arrive. Changes
-- nothing. Run in the Supabase SQL Editor (production).
--
-- "looks_like_test" is only a hint: plus-addresses (name+tag@...), the word
-- "test" or "QA", and accounts recorded as test data in earlier sessions
-- (Teresa John, "Ada Test", "Test Parent"). Check each one yourself.

with acct as (
  select
    u.id,
    u.role,
    u.full_name,
    u.email,
    u.status,
    u.created_at::date as created,
    (u.email ilike '%+%@%'
      or u.email ilike '%test%' or u.full_name ilike '%test%'
      or u.email ilike '%qa%@%' or u.full_name ilike 'qa %'
      or u.full_name ilike 'teresa john%') as looks_like_test
  from public.users u
),
tp as (
  select tp.id as therapist_profile_id, tp.user_id, tp.verification_status
  from public.therapist_profiles tp
)
select
  a.looks_like_test,
  a.role,
  a.full_name,
  a.email,
  a.status,
  a.created,
  tp.verification_status,
  (select count(*) from public.children c where c.parent_id = a.id) as children,
  (select count(*) from public.bookings b where b.parent_id = a.id or b.therapist_id = tp.therapist_profile_id) as bookings,
  (select string_agg(distinct b.status::text, ', ') from public.bookings b
     where b.parent_id = a.id or b.therapist_id = tp.therapist_profile_id) as booking_statuses,
  (select count(*) from public.payments p
     join public.bookings b on b.id = p.booking_id
     where b.parent_id = a.id or b.therapist_id = tp.therapist_profile_id) as payments,
  (select coalesce(sum(p.amount), 0) from public.payments p
     join public.bookings b on b.id = p.booking_id
     where b.parent_id = a.id or b.therapist_id = tp.therapist_profile_id) as payments_naira,
  (select count(*) from public.therapist_earnings e where e.therapist_id = tp.therapist_profile_id) as earnings,
  (select coalesce(sum(e.net_amount), 0) from public.therapist_earnings e where e.therapist_id = tp.therapist_profile_id) as earnings_naira,
  (select count(*) from public.therapy_sessions s
     join public.children c on c.id = s.child_id
     where c.parent_id = a.id or s.therapist_id = tp.therapist_profile_id) as sessions,
  (select count(*) from public.reports r
     join public.therapy_sessions s on s.id = r.session_id
     join public.children c on c.id = s.child_id
     where c.parent_id = a.id or s.therapist_id = tp.therapist_profile_id) as reports
from acct a
left join tp on tp.user_id = a.id
order by a.looks_like_test desc, a.role, a.created;
