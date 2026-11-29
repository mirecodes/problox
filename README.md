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
3. **Google sign-in** (the only sign-in method):
   - Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** (type: Web application).
   - Authorized redirect URI: `https://YOUR-PROJECT.supabase.co/auth/v1/callback` (Supabase shows the exact value on the Google provider page).
   - Supabase → **Authentication → Providers → Google**: enable it and paste the client ID and secret.
   - Supabase → **Authentication → URL Configuration**: set the Site URL to your Vercel URL and add `http://localhost:3000` and `http://localhost:5173` to the redirect URLs.
4. Copy **Project URL** and **anon key** from **Project Settings → API** into `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

When someone signs in for the first time, logs that were saved only in their browser are copied into their account.

## Food Chat API

`api/food.ts` runs on Vercel and calls the Anthropic Messages API, so the API key never reaches the browser.

| Variable | Where | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Vercel (server) | Required for Food Chat |
| `ANTHROPIC_MODEL` | Vercel (server) | Optional, defaults to `claude-haiku-5-5` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Vercel (server) | When set, only signed-in users can call the API |
| `FOOD_DAILY_LIMIT` | Vercel (server) | Optional, Food Chat calls per user per 48-hour window (default 50) |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Vercel + `.env.local` | Browser Supabase client |

Calls are counted per user in the `food_quota` table. A window opens at the user's first call and lasts 48 hours; the first call after that opens a new window with a fresh count. The limit only applies when `SUPABASE_*` is set on the server; without it anyone can spend your API credits.

## Deploy

1. Push to GitHub.
2. Import the repo in Vercel (framework preset: Vite). `/api/food` is picked up automatically.
3. Add the environment variables above, then deploy.

## Project layout

```
api/food.ts            Edge function: Food Chat → Anthropic
api/_prompts/          Claude prompts, one file per language, plus the shared answer format
supabase/schema.sql    tables + row level security
src/data/meals.ts      meal blocks, ingredients, goals, tips, pack splits
src/data/icons.json    Microsoft Fluent Emoji SVGs (MIT)
src/i18n/              UI text: en.json (skeleton), ko/ja/zh/de/fr.json — rules in docs/i18n.md
scripts/check-i18n.mjs compares every language with English (part of npm test)
src/lib/calc.ts        targets, skip redistribution, strategy, log building
src/lib/store.ts       Supabase / localStorage storage
src/state.tsx          app state and actions
src/components/        Header, PlanTab, FoodChat, LogTab, GoalTab
```

## Notes

- Nutrition numbers are estimates for common Swiss products; packaging labels win.
- A day's picks, snacks, skips and chat reset at local midnight. The log keeps every day.
- Icons: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), MIT License.
