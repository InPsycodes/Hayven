-- Therapist badges: stop claiming "Member in Good Standing".
-- Good standing with the professional body isn't checked during verification
-- (the admin checklist leaves it unticked), so badges say what was checked:
-- "Verified MRTB credentials" instead of "Verified MRTB Member in Good Standing".
-- New approvals already use the new wording; this fixes the ones saved before.
-- Changes only the label text. Safe to run more than once.

-- 1. Preview: what will change.
select id, verified_badge_label as current_label,
       replace(verified_badge_label, ' Member in Good Standing', ' credentials') as new_label
from therapist_profiles
where verified_badge_label like '% Member in Good Standing';

-- 2. Apply.
update therapist_profiles
set verified_badge_label = replace(verified_badge_label, ' Member in Good Standing', ' credentials'),
    updated_at = now()
where verified_badge_label like '% Member in Good Standing';

-- 3. Check: should return no rows.
select id, verified_badge_label
from therapist_profiles
where verified_badge_label ilike '%good standing%';
