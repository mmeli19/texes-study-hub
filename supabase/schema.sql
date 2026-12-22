-- Run this once in the Supabase SQL editor.
create table if not exists public.progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (subject in ('math','ppr')),
  key text not null check (key in ('srs','tests','seen','weak','quizzes')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, subject, key)
);

alter table public.progress enable row level security;

create policy "read own progress" on public.progress
  for select using (auth.uid() = user_id);
create policy "insert own progress" on public.progress
  for insert with check (auth.uid() = user_id);
create policy "update own progress" on public.progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own progress" on public.progress
  for delete using (auth.uid() = user_id);

-- If you ran an earlier version of this file, run this once to allow section quizzes:
-- alter table public.progress drop constraint if exists progress_key_check;
-- alter table public.progress add constraint progress_key_check check (key in ('srs','tests','seen','weak','quizzes'));
