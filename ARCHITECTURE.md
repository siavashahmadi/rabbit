# Architecture — Rabbit

## Overview

Rabbit is a Turborepo monorepo targeting browser, iOS, and Android from a single React Native +
Expo codebase. It uses Supabase as a fully managed BaaS — no custom backend server. Row Level
Security policies at the database layer enforce data isolation so there is no risk of a missing
auth check on a hypothetical API endpoint.

## System diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                            │
│                                                                 │
│  ┌──────────────────────┐   ┌───────────────────────────────┐   │
│  │      apps/web/       │   │        apps/mobile/           │   │
│  │   React Native Web   │   │    Expo (iOS / Android)       │   │
│  │                      │   │                               │   │
│  │  components/ (UI)    │   │  components/ (UI)             │   │
│  │  hooks/useHabitList  │   │  lib/api.ts                   │   │
│  │  lib/repositories/   │   │  stores/auth.ts               │   │
│  │  lib/commands/       │   └───────────────────────────────┘   │
│  │  lib/query-keys.ts   │                                       │
│  │  lib/pomodoro-machine│                                       │
│  │  stores/ (Zustand)   │                                       │
│  └──────────┬───────────┘                                       │
│             │                                                   │
│  ┌──────────▼─────────────────────────────────────────────┐     │
│  │                  packages/shared                        │     │
│  │  TypeScript types + repository interfaces + date-utils  │     │
│  │  (compiled to ESM dist/ — imported as @rabbit/shared)   │     │
│  └─────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
                              │
                 HTTPS / Supabase JS Client
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                          Supabase                               │
│                                                                 │
│  ┌──────────────┐  ┌─────────────────────────────────────────┐  │
│  │     Auth     │  │            PostgreSQL + RLS             │  │
│  │  (JWT)       │  │                                         │  │
│  └──────────────┘  │  habits · habit_logs · phases           │  │
│                    │  events · distraction_logs · reminders   │  │
│  ┌──────────────┐  └─────────────────────────────────────────┘  │
│  │  Realtime    │                                               │
│  │  (planned)   │                                               │
│  └──────────────┘                                               │
└─────────────────────────────────────────────────────────────────┘
```

## File structure

```
rabbit/
├── apps/
│   ├── web/
│   │   ├── App.tsx                     # auth gate, QueryClientProvider, SW, OfflineBanner
│   │   ├── components/
│   │   │   ├── HabitList.tsx           # orchestrator + modals (~272 lines)
│   │   │   ├── DailyView.tsx           # props-only daily view
│   │   │   ├── MonthlyView.tsx         # props-only calendar grid
│   │   │   ├── WeekStrip.tsx           # props-only week completion strip
│   │   │   ├── PomodoroTimer.tsx       # FSM-driven Pomodoro (useReducer)
│   │   │   └── FocusCard.tsx           # sticky focus session card
│   │   ├── hooks/
│   │   │   └── useHabitList.ts         # Facade hook — all queries + mutations
│   │   ├── lib/
│   │   │   ├── api.ts                  # thin shim → repositories
│   │   │   ├── query-keys.ts           # typed query key factory
│   │   │   ├── pomodoro-machine.ts     # Pomodoro FSM reducer
│   │   │   ├── offline-queue.ts        # IndexedDB queue (Command-based flush)
│   │   │   ├── supabase.ts             # Supabase client
│   │   │   ├── repositories/           # Repository pattern
│   │   │   │   ├── index.ts            # singleton instances
│   │   │   │   ├── SupabaseHabitRepository.ts
│   │   │   │   ├── SupabaseHabitLogRepository.ts
│   │   │   │   ├── SupabaseDistractionLogRepository.ts
│   │   │   │   ├── SupabaseEventRepository.ts
│   │   │   │   ├── SupabasePhaseRepository.ts
│   │   │   │   └── SupabaseReminderRepository.ts
│   │   │   └── commands/               # Command pattern (offline queue)
│   │   │       ├── types.ts
│   │   │       ├── registry.ts
│   │   │       ├── CompleteHabitCommand.ts
│   │   │       └── LogDistractionCommand.ts
│   │   ├── stores/
│   │   │   ├── auth.ts                 # Zustand — typed auth state
│   │   │   └── focus.ts                # Zustand persist — focus session
│   │   └── public/
│   │       └── sw.js                   # Service worker
│   └── mobile/                         # iOS / Android (Expo)
├── packages/
│   └── shared/src/
│       ├── index.ts                    # types + repository interfaces + input types
│       └── date-utils.ts               # shared date helpers
└── supabase/
    └── schema.sql                      # PostgreSQL schema + RLS policies
```

## State management

| Layer | Tool | What lives here |
|---|---|---|
| Server state | TanStack React Query | All Supabase data — habits, logs, events, phases |
| Client state | Zustand | Auth session, current focus session |
| Offline mutations | IndexedDB + Command queue | Queued completions / distractions when offline |

React Query owns all cache keys via a typed factory (`lib/query-keys.ts`). Mutations call
`queryClient.invalidateQueries` using the same factory — a typo is now a compile-time error, not
a silent cache miss.

## Design patterns

### Repository (`lib/repositories/`)
Each Supabase table has a typed repository implementing an interface from `@rabbit/shared`.
`api.ts` is a thin compatibility shim that delegates to singleton repository instances. Benefits:
- Single mapper per entity (no copy-pasted `mapHabit` functions)
- Interfaces in `packages/shared` make the data layer testable and mockable
- Enables the Decorator pattern for future E2EE (swap `SupabaseHabitRepository` with `EncryptedHabitRepository` at login — no component changes)

### Command (`lib/commands/`)
Every offline-capable mutation is a self-contained `OfflineCommand` with `execute()` and
`serialize()`. The flush loop calls `deserializeCommand(item.type, item.payload)` and awaits
`cmd.execute()`. Adding a new offline mutation = one new file. Zero changes to queue
infrastructure (Open/Closed Principle).

### Finite State Machine (`lib/pomodoro-machine.ts`)
The Pomodoro timer uses `useReducer` with an explicit state machine instead of multiple
`useState` + `useRef` hooks to escape stale closures. States: `idle | running | paused |
awaiting_confirmation`. The reducer is a pure function — testable without React.

### Facade — Custom Hook (`hooks/useHabitList.ts`)
All React Query logic (9 queries, 9 mutations, cache invalidation) is encapsulated in
`useHabitList`. `HabitList.tsx` dropped from 901 → 272 lines. Sub-components (`DailyView`,
`MonthlyView`, `WeekStrip`) receive props only — they have no knowledge of the cache.

## Key decisions

### No custom backend server
Clients talk directly to Supabase. RLS enforces security at the database layer. Complex
server-side work (push notifications, scheduled jobs) uses Supabase Edge Functions (Deno).
Trade-off: no API versioning or rate limiting layer — acceptable at current scale.

### Monorepo with `packages/shared`
Repository interfaces, input types, domain types, and date utilities live in `packages/shared`
and are consumed by both `apps/web` and `apps/mobile`. No published npm package needed —
Turborepo workspace protocol handles linking. `tsc` runs across all packages in dependency order.

### Offline-first PWA
A service worker caches static assets (cache-first) and proxies Supabase requests
(network-first). Failed mutations are stored as `QueuedItem` records in IndexedDB.
On reconnection, `flushQueue()` deserializes each item into a typed Command and replays it.

## Scaling considerations

- **Analytics queries**: Currently hit `habit_logs` directly. At scale → PostgreSQL materialized
  view + `pg_cron` refresh (CQRS read model, planned in Tier 3).
- **API gateway**: Direct client→Supabase works for a small team. A gateway would add rate
  limiting, request validation, and versioning without touching the client.
- **E2EE**: The Repository pattern enables an `EncryptedHabitRepository` decorator (PBKDF2 +
  AES-GCM) that wraps the Supabase implementation. No component changes required.
