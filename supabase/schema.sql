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
  plan       jsonb,                                  -- today's picks, snacks, skips, chat cards and chat (cross-device sync)
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
-- for projects created before cross-device sync
alter table public.day_logs add column if not exists plan jsonb;
-- one readable line of what was eaten, e.g. "아침: 셰이크 세트 (프로틴 1스쿱, 바나나 1개) / 점심: …"
alter table public.day_logs add column if not exists foods text;

-- newer Supabase projects don't expose new tables to the API roles, so grant the signed-in role access explicitly;
-- row-level security below still limits every user to their own rows. anon gets nothing.
grant select, insert, update, delete on public.day_logs, public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.day_logs enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own logs" on public.day_logs;
create policy "own logs" on public.day_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Food Chat rate limit: /api/food calls bump_food_calls() with the user's token before each Claude call.
-- A window opens at the user's first call and lasts 48 hours; the first call after it closes opens a new one.
-- No policies on purpose: users can't read or reset their counter, only bump it through the function.
drop function if exists public.bump_food_calls();
drop function if exists public.bump_food_calls(text);
drop table if exists public.food_calls; -- the older per-calendar-day counter
create table if not exists public.food_quota (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null default now(),
  n            integer not null default 0
);
alter table public.food_quota enable row level security;

-- returns how many calls this window has used, including this one
create or replace function public.bump_food_calls() returns integer
language sql security definer set search_path = public as $$
  insert into food_quota (user_id, window_start, n) values (auth.uid(), now(), 1)
  on conflict (user_id) do update set
    window_start = case when food_quota.window_start <= now() - interval '48 hours' then now() else food_quota.window_start end,
    n            = case when food_quota.window_start <= now() - interval '48 hours' then 1 else food_quota.n + 1 end
  returning n;
$$;
revoke execute on function public.bump_food_calls() from public, anon;
grant execute on function public.bump_food_calls() to authenticated;
