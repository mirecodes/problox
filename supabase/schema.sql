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

-- Food Chat rate limit: /api/food calls bump_food_calls() with the user's token before each Claude call.
-- No policies on purpose: users can't read or reset their counter, only bump it through the function.
create table if not exists public.food_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  date    date not null,
  n       integer not null default 0,
  primary key (user_id, date)
);
alter table public.food_calls enable row level security;

create or replace function public.bump_food_calls() returns integer
language sql security definer set search_path = public as $$
  insert into food_calls (user_id, date, n) values (auth.uid(), (now() at time zone 'Europe/Zurich')::date, 1)
  on conflict (user_id, date) do update set n = food_calls.n + 1
  returning n;
$$;
revoke execute on function public.bump_food_calls() from public, anon;
grant execute on function public.bump_food_calls() to authenticated;
