// Typed query key factory — single source of truth for all TanStack Query cache keys.
// Use these everywhere instead of raw string arrays to prevent silent cache-miss bugs.

export const queryKeys = {
  habits: {
    all: () => ['habits'] as const,
  },
  habitLogs: {
    all: () => ['habitLogs'] as const,
    byRange: (start: string, end: string) => ['habitLogs', start, end] as const,
    week: (start: string, end: string) => ['habitLogs', 'week', start, end] as const,
    recent30: (since: string) => ['habitLogs', 'recent30', since] as const,
  },
  events: {
    byRange: (start: string, end: string) => ['events', start, end] as const,
  },
  distractionCount: {
    all: () => ['distractionCount'] as const,
    byDate: (date: string) => ['distractionCount', date] as const,
  },
} as const
