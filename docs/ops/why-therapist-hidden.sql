-- Why a verified therapist doesn't appear in search or on a public profile.
-- READ-ONLY: only selects, changes nothing.
-- A therapist is public only when ALL five checks below are true
-- (the therapist_public_profiles view, migration 0111). Any "false" is the reason.
-- Prints no name, email or bank details: just yes/no answers.
-- To check someone else, replace the id on the last line.

select
  tp.id,
  tp.verification_status = 'verified'                as is_verified,
  public.has_payout_account(tp.id)                   as has_payout_account,
  u.status = 'active'                                as account_active,
  exists (select 1 from public.availability_slots av
          where av.therapist_id = tp.id)             as has_any_availability,
  public.has_current_insurance(tp.id)                as has_current_insurance,
  -- Context to tell a test account from a real one.
  (select count(*) from public.availability_slots av
     where av.therapist_id = tp.id and av.start_time > now()) as future_slots,
  (u.email ilike '%test%' or u.email ilike '%example%'
     or u.email ilike '%+%@%')                       as email_looks_like_test,
  u.created_at::date                                 as account_created,
  (select count(*) from public.bookings b where b.therapist_id = tp.id) as bookings_ever
from public.therapist_profiles tp
join public.users u on u.id = tp.user_id
where tp.id = 'b9eb97a2-5190-4142-81d4-a32afb31d609';
