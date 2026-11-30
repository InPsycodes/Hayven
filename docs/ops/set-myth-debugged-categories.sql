-- Categories for Myth Debugged editions 01, 02, 04 and 05.
--
-- None of the existing parent categories fit (Autism, ADHD, Dyslexia,
-- Sensory processing, Getting started, Lagos resources), so this adds two:
--   Speech and language        -> editions 01, 04, 05
--   Parenting and behaviour    -> edition 02
-- Edition 03 already has Autism.
--
-- A new category only shows as a topic on /learn once it has a published
-- article, so nothing appears to parents until the editions are published.
-- Safe to run twice. Only touches the four editions' category_id.

begin;

insert into public.learning_categories (name, audience, sort_order)
select v.name, 'parent', coalesce((select max(sort_order) from public.learning_categories where audience = 'parent'), 0) + v.n
from (values ('Speech and language', 1), ('Parenting and behaviour', 2)) as v(name, n)
on conflict (name, audience) do nothing;

update public.learning_articles as a
set category_id = c.id
from public.learning_categories as c
where c.audience = 'parent'
  and (
    (c.name = 'Speech and language' and a.slug in (
      'myth-debugged-01-boys-late-talkers',
      'myth-debugged-04-cartoons-teach-talking',
      'myth-debugged-05-outgrow-stammer'))
    or (c.name = 'Parenting and behaviour' and a.slug = 'myth-debugged-02-spare-the-rod')
  );

commit;

-- Check: all five should now have a category.
select a.edition, a.slug, c.name as category, a.status
from public.learning_articles as a
left join public.learning_categories as c on c.id = a.category_id
where a.format = 'beyond-the-myths'
order by a.edition;
