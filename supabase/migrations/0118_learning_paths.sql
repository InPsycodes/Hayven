-- Learning Center v2, phase 2: Learning Paths. A path is an ordered series
-- of existing parent articles for one situation ("speech at age 2"), so a
-- worried parent follows steps instead of picking from a list. Paths reuse
-- articles rather than holding their own text: every step is an article
-- that already went through clinical review.
--
-- Access mirrors learning_articles (0057) for the content and
-- learning_lesson_progress (0059) for progress: published paths are public
-- (logged-out parents can follow one), progress is private to its user.
-- Grants are explicit because Supabase's default privileges differ between
-- projects (production still grants ALL on new tables; see 0114).

create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  -- The developmental stage the path is for (values as in 0115); null = any.
  stage text check (stage in ('infant', 'toddler', 'preschool', 'school')),
  -- Short "what you're noticing" label for the picker, e.g. "their speech".
  concern text not null,
  status learning_content_status not null default 'draft',
  published_at timestamptz,
  created_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.learning_paths (status);

create table public.learning_path_steps (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  article_id uuid not null references public.learning_articles(id) on delete cascade,
  sort_order int not null default 0,
  -- One line on why this step matters, shown under its title.
  note text,
  created_at timestamptz not null default now(),
  unique (path_id, article_id)
);
create index on public.learning_path_steps (path_id, sort_order);

-- Completion is a row that exists or doesn't, as for lessons (0059).
create table public.learning_path_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  step_id uuid not null references public.learning_path_steps(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (user_id, step_id)
);
create index on public.learning_path_progress (user_id);

alter table public.learning_paths enable row level security;
alter table public.learning_path_steps enable row level security;
alter table public.learning_path_progress enable row level security;

create policy "anyone can read published learning paths" on public.learning_paths
  for select using (status = 'published');
create policy "admins manage all learning paths" on public.learning_paths
  for all using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

create policy "anyone can read steps of published paths" on public.learning_path_steps
  for select using (
    exists (select 1 from public.learning_paths p where p.id = learning_path_steps.path_id and p.status = 'published')
  );
create policy "admins manage all learning path steps" on public.learning_path_steps
  for all using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

create policy "user manages own path progress" on public.learning_path_progress
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "admins view all path progress" on public.learning_path_progress
  for select using (public.current_user_role() = 'admin');

revoke all on public.learning_paths, public.learning_path_steps, public.learning_path_progress from anon, authenticated;
grant select on public.learning_paths to anon, authenticated;
grant select on public.learning_path_steps to anon, authenticated;
grant select, insert, delete on public.learning_path_progress to authenticated;
grant all privileges on public.learning_paths, public.learning_path_steps, public.learning_path_progress to service_role;
