-- Myth Debugged, the Learning Center's myth-busting series (format
-- 'beyond-the-myths', 0116). Adds what an edition needs on top of a normal
-- article, and a private inbox for parents' myth suggestions.
--
-- Additive: new nullable columns on learning_articles are covered by its
-- existing policies and grants (0057, 0113).

alter table public.learning_articles
  -- One of the five fixed verdicts (docs/editorial/hayven-editorial-style-guide.md).
  add column verdict text
    check (verdict in ('true', 'false', 'misleading', 'unsupported', 'depends')),
  -- The one or two sentences shown under the verdict stamp.
  add column verdict_note text,
  -- The "Myth or Fact?" question shown before the article: same shape as a
  -- body "check" block ({question, options: [{text, correct}], why}).
  add column quiz jsonb
    check (quiz is null or jsonb_typeof(quiz) = 'object'),
  -- Edition number within the series, for ordering and "Edition 01" labels.
  add column edition smallint check (edition > 0);

-- Parents' suggestions for the next myth to investigate. Written only by the
-- server (rate-limited, length-checked) through the service-role client;
-- read only by admins. No anon or authenticated access at all: suggestions
-- are free text from the public and may contain personal details despite
-- the form's warning.
create table public.myth_suggestions (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 5 and 500),
  status text not null default 'new' check (status in ('new', 'shortlisted', 'used', 'dismissed')),
  created_at timestamptz not null default now()
);
create index on public.myth_suggestions (status, created_at desc);

alter table public.myth_suggestions enable row level security;

create policy "admins manage myth suggestions" on public.myth_suggestions
  for all using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

revoke all on public.myth_suggestions from anon, authenticated;
grant all privileges on public.myth_suggestions to service_role;
