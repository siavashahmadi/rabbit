# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Rabbit** is an ADHD-focused habit tracking SaaS platform built as a Turborepo monorepo targeting iOS, Android, and Web from a single React Native + Expo codebase. The key differentiator is phase-based tracking (hyperfixation, drop-off, normal) instead of streak punishment systems.

## Commands

### Root (run from `/Users/sia/Desktop/rabbit`)
```bash
npm run dev       # Start all packages in watch mode
npm run build     # Build all packages via Turborepo
npm run lint      # Lint all packages
npm run format    # Format all code with Prettier
```

### Web app (from `apps/web/`)
```bash
npm run web       # Run in browser via Expo
npm run ios       # Run on iOS simulator
npm run android   # Run on Android emulator
npm run start     # Start Expo dev server
```

### Mobile app (from `apps/mobile/`)
```bash
npm run web       # Run in browser via Expo
npm run ios       # Run on iOS simulator
npm run android   # Run on Android emulator
```

### Shared package (from `packages/shared/`)
```bash
npm run build     # Compile TypeScript to dist/
npm run dev       # Watch mode compilation
```

> Tests are not yet implemented (`npm test` exits with error).

## Architecture

### Monorepo Structure
- `apps/web/` — React Native Web app (browser)
- `apps/mobile/` — Expo mobile app (iOS/Android)
- `packages/shared/` — Shared TypeScript types consumed by both apps
- `supabase/schema.sql` — PostgreSQL schema with RLS policies

Both apps have nearly identical structure (`App.tsx`, `components/`, `lib/`, `stores/`) but with platform-specific implementations where needed (e.g., auth token storage).

### Key Files
| File | Purpose |
|------|---------|
| `apps/web/App.tsx` | Root: auth gate → HabitList |
| `apps/web/components/HabitList.tsx` | Main UI (421 lines) — habit CRUD, logging, history modal |
| `apps/web/lib/api.ts` | API abstraction over Supabase (`api.habits.*`, `api.habitLogs.*`, `api.phases.*`, `api.reminders.*`) |
| `apps/web/lib/supabase.ts` | Supabase client initialization |
| `apps/web/stores/auth.ts` | Zustand store for auth state |
| `packages/shared/src/index.ts` | Canonical type definitions (`Habit`, `HabitLog`, `Phase`, `Reminder`) |
| `supabase/schema.sql` | DB schema with RLS (users own their data) |

### State Management
- **Zustand** — client/UI state (auth session, user info)
- **TanStack React Query** — server state (habits, logs, reminders, phases) with cache invalidation after mutations

### Backend
- **Supabase** — PostgreSQL + Auth + RLS. All tables enforce `auth.uid() = user_id` via Row Level Security policies. No backend server; the client talks directly to Supabase.
- **Auth**: Web uses browser storage; Mobile uses `expo-secure-store` for encrypted token storage.

### Database Tables
- `habits` — core habit records
- `habit_logs` — completion events with `intensity` (1–10)
- `phases` — phase periods (`hyperfixation | drop-off | normal`) with date ranges
- `reminders` — scheduled notifications with `sent_at` tracking

### Type Sharing
`packages/shared` compiles to `dist/` (ESM). Both apps import from `@rabbit/shared`. Always update shared types here, then rebuild with `npm run build` in that package.

## Code Style
- **TypeScript strict mode** across all packages
- **Prettier**: single quotes, semicolons, trailing commas (all), print width 80, tab width 2
- **ESLint**: recommended + TypeScript rules + Prettier enforcement
- Environment variables use `EXPO_PUBLIC_` prefix (required for Expo client-side exposure)
