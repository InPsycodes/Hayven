-- Learning Center editorial formats (docs/editorial/hayven-editorial-style-guide.md,
-- section 4). Each article can be labelled with one of the five formats,
-- shown above its title. Nullable: existing articles stay unlabelled until an
-- editor assigns one. Additive only; existing policies and grants cover it.

alter table public.learning_articles
  add column format text
    check (format in ('parents-perspective', 'psychology', 'try-at-home', 'ask-the-expert', 'beyond-the-myths'));
