-- Run this once in the Supabase SQL editor (already applied to the live project).
create table if not exists public.progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (subject in ('math','ppr')),
  key text not null check (key in ('srs','tests','seen','weak','quizzes')),
  data jsonb not null check (pg_column_size(data) < 1000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, subject, key)
);

alter table public.progress enable row level security;
revoke all on public.progress from anon;

create policy "read own progress" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own progress" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own progress" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own progress" on public.progress for delete to authenticated using ((select auth.uid()) = user_id);

-- A signed-in user can delete only their own account; progress rows cascade.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
