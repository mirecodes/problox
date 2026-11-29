-- Problox schema. Run once in the Supabase SQL editor.
-- Every row belongs to the signed-in user; row level security keeps it private.

create table if not exists public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.day_logs (
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  items      jsonb not null default '[]'::jsonb,   -- one entry per meal slot, with ingredients
  protein    numeric(6,1) not null default 0,       -- daily totals, kept for quick queries
  kcal       integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.profiles enable row level security;
alter table public.day_logs enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own logs" on public.day_logs;
create policy "own logs" on public.day_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
