// Facade hook — wraps all React Query logic for the habit list.
// Components import data + callbacks from here; they never touch the cache directly.

import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/query-keys'
import { useFocusStore } from '../stores/focus'
import { toDateStr, startOfDay, endOfDay, sameDay, weekStart } from '@rabbit/shared'
import type { CalendarEvent, Habit, HabitLog, Phase } from '@rabbit/shared'

export type ViewMode = 'daily' | 'monthly'

interface UseHabitListParams {
  viewMode: ViewMode
  offset: number
  weekOffset: number
}

function getRange(
  mode: ViewMode,
  offset: number,
): { start: Date; end: Date; label: string } {
  const base = new Date()
  if (mode === 'daily') {
    const d = new Date(base)
    d.setDate(base.getDate() + offset)
    return {
      start: startOfDay(d),
      end: endOfDay(d),
      label: d.toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
      }),
    }
  }
  const b = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const s = new Date(b.getFullYear(), b.getMonth(), 1)
  const e = new Date(b.getFullYear(), b.getMonth() + 1, 0, 23, 59, 59, 999)
  return {
    start: s,
    end: e,
    label: s.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
  }
}

export function useHabitList({ viewMode, offset, weekOffset }: UseHabitListParams) {
  const queryClient = useQueryClient()
  const { setFocus } = useFocusStore()
  const [orderedHabits, setOrderedHabits] = useState<Habit[]>([])

  const { start, end, label } = useMemo(() => getRange(viewMode, offset), [viewMode, offset])
  const logsKey = useMemo(
    () => queryKeys.habitLogs.byRange(start.toISOString(), end.toISOString()),
    [start, end],
  )
  const eventsKey = useMemo(
    () => queryKeys.events.byRange(start.toISOString(), end.toISOString()),
    [start, end],
  )

  const { currentWeekStart, currentWeekEnd } = useMemo(() => {
    const today = new Date()
    const wStart = weekStart(today)
    wStart.setDate(wStart.getDate() + weekOffset * 7)
    const wEnd = new Date(wStart)
    wEnd.setDate(wStart.getDate() + 6)
    wEnd.setHours(23, 59, 59, 999)
    return { currentWeekStart: wStart, currentWeekEnd: wEnd }
  }, [weekOffset])

  const weekLogsKey = useMemo(
    () => queryKeys.habitLogs.week(currentWeekStart.toISOString(), currentWeekEnd.toISOString()),
    [currentWeekStart, currentWeekEnd],
  )

  const thirtyDaysAgo = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  // ── Queries ─────────────────────────────────────────────────────────────────

  const { data: habits, isLoading: habitsLoading } = useQuery<Habit[]>({
    queryKey: queryKeys.habits.all(),
    queryFn: api.habits.getAll,
  })

  const { data: habitLogs, isLoading: logsLoading } = useQuery<HabitLog[]>({
    queryKey: logsKey,
    queryFn: () => api.habitLogs.getByDateRange(start, end),
  })

  const { data: weekLogs } = useQuery<HabitLog[]>({
    queryKey: weekLogsKey,
    queryFn: () => api.habitLogs.getByDateRange(currentWeekStart, currentWeekEnd),
  })

  const { data: events } = useQuery<CalendarEvent[]>({
    queryKey: eventsKey,
    queryFn: () => api.events.getByDateRange(start, end),
  })

  const { data: recentLogs } = useQuery<HabitLog[]>({
    queryKey: queryKeys.habitLogs.recent30(thirtyDaysAgo.toISOString()),
    queryFn: () => api.habitLogs.getByDateRange(thirtyDaysAgo, new Date()),
  })

  const { data: distractionCount } = useQuery<number>({
    queryKey: queryKeys.distractionCount.byDate(toDateStr(new Date())),
    queryFn: () => api.distractionLogs.getByDate(new Date()),
  })

  // Keep local order in sync with server
  useEffect(() => {
    if (habits) setOrderedHabits([...habits].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)))
  }, [habits])

  // ── Mutations ────────────────────────────────────────────────────────────────

  const createHabitMutation = useMutation({
    mutationFn: (h: { name: string }) => api.habits.create(h),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.habits.all() }),
  })

  const deleteHabitMutation = useMutation({
    mutationFn: (id: string) => api.habits.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.habits.all() }),
  })

  const updateHabitMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Habit> }) =>
      api.habits.update(id, updates),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.habits.all() }),
  })

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => api.habits.reorder(ids),
  })

  const completeMutation = useMutation({
    mutationFn: ({ habitId, date }: { habitId: string; date: Date }) =>
      api.habitLogs.create({ habitId, completedAt: date }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: logsKey }),
  })

  const createEventMutation = useMutation({
    mutationFn: (e: { title: string; date: string; time?: string; place?: string; notes?: string }) =>
      api.events.create(e),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey }),
  })

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) => api.events.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey }),
  })

  const distractionMutation = useMutation({
    mutationFn: () => api.distractionLogs.create(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.distractionCount.all() }),
  })

  const upsertPhaseMutation = useMutation({
    mutationFn: ({ habitId, type }: { habitId: string; type: Phase['type'] }) =>
      api.phases.upsert(habitId, type),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.habits.all() }),
  })

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const isCompletedOn = (habitId: string, day: Date) =>
    (habitLogs ?? []).some(l => l.habitId === habitId && sameDay(new Date(l.completedAt), day))

  const isCompletedInWeek = (habitId: string, day: Date) =>
    (weekLogs ?? []).some(l => l.habitId === habitId && sameDay(new Date(l.completedAt), day))

  const eventsOnDay = (day: Date) =>
    (events ?? []).filter(e => e.date === toDateStr(day))

  return {
    // Data
    orderedHabits,
    setOrderedHabits,
    habitLogs: habitLogs ?? [],
    weekLogs: weekLogs ?? [],
    events: events ?? [],
    recentLogs: recentLogs ?? [],
    distractionCount: distractionCount ?? 0,
    isLoading: habitsLoading || logsLoading,
    // Range
    start,
    end,
    label,
    currentWeekStart,
    currentWeekEnd,
    // Helpers
    isCompletedOn,
    isCompletedInWeek,
    eventsOnDay,
    // Actions
    createHabit: createHabitMutation.mutate,
    createHabitPending: createHabitMutation.isPending,
    deleteHabit: deleteHabitMutation.mutate,
    updateHabit: updateHabitMutation.mutate,
    updateHabitPending: updateHabitMutation.isPending,
    reorderHabits: reorderMutation.mutate,
    completeHabit: completeMutation.mutate,
    createEvent: createEventMutation.mutate,
    createEventPending: createEventMutation.isPending,
    deleteEvent: deleteEventMutation.mutate,
    logDistraction: distractionMutation.mutate,
    distractionPending: distractionMutation.isPending,
    upsertPhase: upsertPhaseMutation.mutate,
    startFocus: setFocus,
  }
}
