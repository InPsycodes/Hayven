-- Audit 2026-10-29, F-13: a slot can be left marked booked with no booking.
-- createPendingBooking claims a slot (is_booked false -> true) and then
-- inserts the booking; if the response to the claim is lost, or the insert
-- never happens, nothing ever frees the slot and it stays unbookable.
--
-- Two parts make an automatic cleanup safe:
--
-- 1. availability_slots.held_at records when a slot was claimed. The app
--    frees a slot only when it was claimed more than 30 minutes ago (twice
--    the 15-minute payment hold) and still has no active booking, so a claim
--    that is seconds old and about to get its booking is never touched.
--
-- 2. A unique index allows at most one active booking per slot. The app
--    already claims slots with a conditional update; this makes double
--    booking impossible at the database level too, whatever the app does.
--    "Active" = pending_payment or confirmed. Completed, no-show and
--    cancelled bookings are history and may share a slot.

alter table public.availability_slots
  add column held_at timestamptz;

-- Stop with a clear message, instead of a bare unique-violation, if two
-- active bookings already share a slot. Resolve those by hand first.
do $$
declare
  dupes text;
begin
  select string_agg(availability_slot_id::text, ', ')
  into dupes
  from (
    select availability_slot_id
    from public.bookings
    where status in ('pending_payment', 'confirmed')
    group by availability_slot_id
    having count(*) > 1
  ) d;
  if dupes is not null then
    raise exception 'Slots with more than one active booking (fix these first): %', dupes;
  end if;
end
$$;

create unique index bookings_one_active_per_slot
  on public.bookings (availability_slot_id)
  where status in ('pending_payment', 'confirmed');
