-- Learning Center v2: the details the redesigned /learn needs to organise
-- articles and show who stands behind them. Additive only: every column is
-- nullable or has a default, and the existing read policies and grants
-- (0057, 0113) already cover new columns, so nothing about access changes.
--
-- body (jsonb) is untouched: it may now hold block objects as well as
-- paragraph strings, which is a shape change only the app cares about
-- (src/lib/learning/blocks.ts). Existing rows stay valid as they are.

alter table public.learning_articles
  -- Which "Where would you like to start?" card the article sits under.
  add column start_point text
    check (start_point in ('development', 'conditions', 'activities', 'support')),
  -- Developmental stages the article is written for; empty means any age.
  add column stages text[] not null default '{}'
    check (stages <@ array['infant', 'toddler', 'preschool', 'school']::text[]),
  -- The reviewer's credentials and registration, shown beside reviewed_by.
  add column reviewer_credentials text,
  add column reviewed_on date,
  add column next_review_on date,
  -- Plain-text citations, in display order ("references" is reserved in SQL).
  add column sources jsonb not null default '[]'::jsonb
    check (jsonb_typeof(sources) = 'array');

-- Starting points and stages for the articles already published, so the new
-- landing page is organised from day one. Editors can change any of these in
-- /admin/learning; a slug that doesn't exist simply updates nothing.
update public.learning_articles as a
set start_point = v.start_point, stages = v.stages
from (values
  ('child-not-talking-as-much', 'development', array['toddler']),
  ('signs-of-autism-early-childhood', 'development', array['infant', 'toddler']),
  ('sensory-overload-what-it-looks-like', 'conditions', array['toddler', 'preschool']),
  ('dyslexia-warning-signs', 'conditions', array['preschool', 'school']),
  ('adhd-or-just-a-lot-of-energy', 'conditions', array['preschool', 'school']),
  ('supporting-dyslexic-child-nigerian-school', 'conditions', array['school']),
  ('sensory-friendly-routine-at-home', 'activities', array['toddler', 'preschool', 'school']),
  ('adhd-strategies-that-work-at-home', 'activities', array['preschool', 'school']),
  ('after-autism-screening-next-steps', 'support', array['toddler', 'preschool']),
  ('talking-to-your-child-about-therapy', 'support', array['preschool', 'school']),
  ('first-therapy-session-what-to-expect', 'support', array[]::text[]),
  ('finding-verified-therapists-lagos', 'support', array[]::text[]),
  ('how-payments-work-on-hayven', 'support', array[]::text[])
) as v(slug, start_point, stages)
where a.slug = v.slug;
