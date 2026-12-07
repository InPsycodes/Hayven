-- Myth Debugged: point editions 01-05 at their cover illustrations.
-- The images ship with the site (public/images/myth/), so run this only after
-- the deploy that adds them is live, or the cards will show broken images.
-- Only fills covers that are still empty; a cover set in Admin is left alone.
-- Safe to run more than once.

update learning_articles
set image_url = '/images/myth/edition-' || lpad(edition::text, 2, '0') || '.webp'
where format = 'beyond-the-myths'
  and edition between 1 and 5
  and image_url is null;

-- Check: five rows, each with its cover path.
select edition, slug, image_url
from learning_articles
where format = 'beyond-the-myths'
order by edition;
