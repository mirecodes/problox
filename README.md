# Problox

Plan protein and calories one meal block at a time. Pick a block for each meal slot, see protein and kcal fill two rings, and keep a daily log.

- **Plan** — dashboard (date, quote, goal, protein and kcal rings), meal slots with eat/skip, workout-time tips, Food Chat, menu cards, pack splits
- **Log** — today's rings and meal breakdown, 14-day protein and kcal history (read-only; computed from the Plan tab)
- **Goals** — body inputs, strategy recommendation (lean bulk / bulk / cut), daily targets and expected monthly change
- Korean / English, light / dark, CSV / JSON export

Stack: Vite + React 19 + TypeScript, Supabase (auth + Postgres), a Vercel Edge Function for Food Chat.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # UI only, on http://localhost:5173
```

Without Supabase values the app still runs and keeps everything in the browser (localStorage).
Food Chat needs the API function, so use Vercel's dev server for that:

```bash
npx vercel dev               # UI + /api/food together
```

## Supabase setup

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste `supabase/schema.sql`, run it. This creates `profiles` and `day_logs` with row level security (each user sees only their own rows).
3. **Authentication → URL Configuration**: add your site URL (and `http://localhost:3000` / `http://localhost:5173` for dev) to the redirect URLs. Sign-in uses email magic links.
4. Copy **Project URL** and **anon key** from **Project Settings → API** into `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

When someone signs in for the first time, logs that were saved only in their browser are copied into their account.

## Food Chat API

`api/food.ts` runs on Vercel and calls the Anthropic Messages API, so the API key never reaches the browser.

| Variable | Where | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Vercel (server) | Required for Food Chat |
| `ANTHROPIC_MODEL` | Vercel (server) | Optional, defaults to `claude-haiku-5-5` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Vercel (server) | When set, only signed-in users can call the API |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Vercel + `.env.local` | Browser Supabase client |

There is no rate limiting yet. Keep `SUPABASE_*` set on the server so anonymous visitors can't spend your API credits.

## Deploy

1. Push to GitHub.
2. Import the repo in Vercel (framework preset: Vite). `/api/food` is picked up automatically.
3. Add the environment variables above, then deploy.

## Project layout

```
api/food.ts            Edge function: Food Chat → Anthropic
supabase/schema.sql    tables + row level security
src/data/meals.ts      meal blocks, ingredients, goals, tips, pack splits
src/data/icons.json    Microsoft Fluent Emoji SVGs (MIT)
src/i18n.ts            Korean → English translation (Korean is the source language)
src/lib/calc.ts        targets, skip redistribution, strategy, log building
src/lib/store.ts       Supabase / localStorage storage
src/state.tsx          app state and actions
src/components/        Header, PlanTab, FoodChat, LogTab, GoalTab
```

## Notes

- Nutrition numbers are estimates for common Swiss products; packaging labels win.
- A day's picks, snacks, skips and chat reset at local midnight. The log keeps every day.
- Icons: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), MIT License.
