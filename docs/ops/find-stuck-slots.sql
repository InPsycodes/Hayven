-- READ-ONLY. Finds availability slots marked as booked that no booking is
-- holding: the "stuck slot" problem (audit F-13). Since migration 0117 the
-- app frees these automatically after 30 minutes, but only for slots claimed
-- after 0117 was applied (they carry held_at). Slots stuck before then have
-- no held_at and are listed here so they can be freed by hand.
-- Changes nothing. Run in the Supabase SQL Editor (production).

select
  s.id as slot_id,
  u.full_name as therapist,
  s.start_time,
  s.start_time < now() as in_the_past,
  s.held_at
from public.availability_slots s
join public.therapist_profiles tp on tp.id = s.therapist_id
join public.users u on u.id = tp.user_id
where s.is_booked
  and not exists (
    select 1 from public.bookings b
    where b.availability_slot_id = s.id
      and b.status in ('pending_payment', 'confirmed', 'completed', 'no_show')
  )
order by s.start_time;

-- If the list has future slots you want to free, this is the change, for the
-- owner to run deliberately after checking the list (not part of this query):
--   update public.availability_slots set is_booked = false, held_at = null
--   where id in ('<slot id>', ...);
