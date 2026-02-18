# Rabbit 🐇

> ADHD-focused habit tracking — built around how your brain actually works.

Most habit apps punish inconsistency with broken streaks and guilt. Rabbit takes a different approach: it tracks your **phase** — hyperfixation, drop-off, or normal — and treats every pattern as valid data, not failure.

---

## Features

- **Daily & monthly views** — log completions, see your history at a glance
- **Phase auto-detection** — automatically identifies hyperfixation, drop-off, and normal cycles from your last 14 days of data
- **"I'm Distracted" button** — tap when you notice you've lost focus; noticing is the skill
- **Focus card** — start a timed focus session on any habit; elapsed timer persists across refreshes
- **Pomodoro timer** — link a focus session to a specific habit; get a completion prompt when the session ends
- **Offline-first PWA** — works with no internet; completions queue in IndexedDB and sync when you're back online
- **Dark mode** — follows your system preference automatically, with a manual override

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo |
| Frontend | React Native + Expo (web, iOS, Android from one codebase) |
| UI | Ant Design 5 + React Native Web |
| State | Zustand (client) + TanStack React Query (server) |
| Backend | Supabase (PostgreSQL + Auth + Row Level Security) |
| Language | TypeScript (strict) |
| Offline | Service Worker + IndexedDB |

---

## Project Structure

```
rabbit/
├── apps/
│   ├── web/          # Browser app (primary)
│   └── mobile/       # iOS / Android (Expo)
├── packages/
│   └── shared/       # Shared TypeScript types
└── supabase/
    └── schema.sql    # PostgreSQL schema + RLS policies
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- A [Supabase](https://supabase.com) project (free tier works)

### 1. Clone and install

```bash
git clone https://github.com/siavashahmadi/rabbit.git
cd rabbit
npm install
```

### 2. Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Run `supabase/schema.sql` in the Supabase SQL editor to create all tables and RLS policies
3. Copy your project URL and anon key from **Project Settings → API**

### 3. Configure environment variables

```bash
cp apps/web/.env.example apps/web/.env
```

Edit `apps/web/.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 4. Run the web app

```bash
cd apps/web
npm run web
```

Or from the root to run everything in watch mode:

```bash
npm run dev
```

---

## Available Commands

### Root
```bash
npm run dev       # Start all packages in watch mode
npm run build     # Build all packages
npm run lint      # Lint all packages
npm run format    # Format with Prettier
```

### `apps/web/`
```bash
npm run web       # Run in browser
npm run ios       # Run on iOS simulator
npm run android   # Run on Android emulator
```

### `packages/shared/`
```bash
npm run build     # Compile TypeScript types to dist/
npm run dev       # Watch mode
```

> **Note:** After modifying `packages/shared/src/index.ts`, run `npm run build` inside `packages/shared/` before running the apps.

---

## Database Schema

All tables enforce `auth.uid() = user_id` via Row Level Security — users can only ever read and write their own data.

| Table | Purpose |
|---|---|
| `habits` | Core habit records |
| `habit_logs` | Completion events with optional intensity (1–10) |
| `phases` | Phase periods (hyperfixation / drop-off / normal) with date ranges |
| `distraction_logs` | Timestamped distraction events |
| `reminders` | Scheduled notifications |
| `events` | One-off calendar events |

---

## 🔭 Future Roadmap

1. **Real-time body doubling** — shared focus rooms using Supabase Realtime presence API
2. **AI-assisted phase prediction** — detect upcoming drop-off phases before they happen using time-series analysis
3. **End-to-end encrypted data** — client-side AES-GCM encryption; Supabase never sees raw habit data
4. **Push notifications** — Web Push API + VAPID + Supabase Edge Function scheduler
5. **Data portability** — export to CSV, JSON, or iCal (.ics) entirely client-side
6. **Webhooks + integrations** — outbound webhooks on completion events; Zapier / Make.com compatible
7. **Mobile widgets** — home screen widget for one-tap logging (iOS / Android via Expo)
8. **Analytics pipeline** — completion heatmaps, phase duration histograms, correlation analysis via PostgreSQL materialized views

---

## Contributing

Pull requests are welcome. For major changes, open an issue first to discuss what you'd like to change.

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "feat: add your feature"`
4. Push and open a PR

### Code Style

- TypeScript strict mode throughout
- Prettier: single quotes, semicolons, trailing commas, print width 80, tab width 2
- Run `npm run lint` and `npm run format` before committing

---

## License

MIT
