import { supabase } from './supabase'
import type { Habit, HabitLog, CalendarEvent, Phase, Reminder } from '@rabbit/shared'

function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function mapHabit(r: Record<string, unknown>): Habit {
  return {
    id: r.id as string,
    userId: r.user_id as string,
    name: r.name as string,
    description: (r.description as string) ?? undefined,
    time: (r.time_of_day as string) ?? undefined,
    place: (r.place as string) ?? undefined,
    sortOrder: (r.sort_order as number) ?? 0,
    createdAt: new Date(r.created_at as string),
  }
}

function mapLog(r: Record<string, unknown>): HabitLog {
  return {
    id: r.id as string,
    habitId: r.habit_id as string,
    completedAt: new Date(r.completed_at as string),
    intensity: (r.intensity as number) ?? undefined,
  }
}

export const api = {
  habits: {
    getAll: async (): Promise<Habit[]> => {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .order('sort_order', { ascending: true })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(mapHabit)
    },
    create: async (habit: { name: string; description?: string; time?: string; place?: string }): Promise<Habit> => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')
      const { data: existing } = await supabase.from('habits').select('sort_order').order('sort_order', { ascending: false }).limit(1).single()
      const nextOrder = existing ? (existing.sort_order as number) + 1 : 0
      const { data, error } = await supabase
        .from('habits')
        .insert({ name: habit.name, description: habit.description, time_of_day: habit.time, place: habit.place, sort_order: nextOrder, user_id: user.id })
        .select()
        .single()
      if (error) throw error
      return mapHabit(data as Record<string, unknown>)
    },
    update: async (id: string, updates: Partial<Pick<Habit, 'name' | 'description' | 'time' | 'place'>>): Promise<Habit> => {
      const payload: Record<string, unknown> = {}
      if (updates.name !== undefined) payload.name = updates.name
      if (updates.description !== undefined) payload.description = updates.description
      if (updates.time !== undefined) payload.time_of_day = updates.time
      if (updates.place !== undefined) payload.place = updates.place
      const { data, error } = await supabase.from('habits').update(payload).eq('id', id).select().single()
      if (error) throw error
      return mapHabit(data as Record<string, unknown>)
    },
    delete: async (id: string): Promise<void> => {
      const { error } = await supabase.from('habits').delete().eq('id', id)
      if (error) throw error
    },
  },

  habitLogs: {
    getByDateRange: async (start: Date, end: Date): Promise<HabitLog[]> => {
      const { data, error } = await supabase
        .from('habit_logs')
        .select('*')
        .gte('completed_at', start.toISOString())
        .lte('completed_at', end.toISOString())
      if (error) throw error
      return (data as Record<string, unknown>[]).map(mapLog)
    },
    create: async (log: { habitId: string; completedAt: Date; intensity?: number }): Promise<HabitLog> => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')
      const payload: Record<string, unknown> = {
        habit_id: log.habitId,
        completed_at: log.completedAt.toISOString(),
        user_id: user.id,
      }
      if (log.intensity !== undefined) payload.intensity = log.intensity
      const { data, error } = await supabase.from('habit_logs').insert(payload).select().single()
      if (error) throw error
      return mapLog(data as Record<string, unknown>)
    },
  },

  events: {
    getByDateRange: async (start: Date, end: Date): Promise<CalendarEvent[]> => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .gte('date', toDateStr(start))
        .lte('date', toDateStr(end))
        .order('date', { ascending: true })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(r => ({
        id: r.id as string,
        userId: r.user_id as string,
        title: r.title as string,
        date: r.date as string,
        time: (r.time_of_day as string) ?? undefined,
        place: (r.place as string) ?? undefined,
        notes: (r.notes as string) ?? undefined,
        createdAt: new Date(r.created_at as string),
      }))
    },
    create: async (event: { title: string; date: string; time?: string; place?: string; notes?: string }): Promise<CalendarEvent> => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')
      const { data, error } = await supabase
        .from('events')
        .insert({ title: event.title, date: event.date, time_of_day: event.time, place: event.place, notes: event.notes, user_id: user.id })
        .select()
        .single()
      if (error) throw error
      return {
        id: (data as Record<string, unknown>).id as string,
        userId: (data as Record<string, unknown>).user_id as string,
        title: (data as Record<string, unknown>).title as string,
        date: (data as Record<string, unknown>).date as string,
        createdAt: new Date((data as Record<string, unknown>).created_at as string),
      }
    },
    delete: async (id: string): Promise<void> => {
      const { error } = await supabase.from('events').delete().eq('id', id)
      if (error) throw error
    },
  },

  phases: {
    getAll: async (): Promise<Phase[]> => {
      const { data, error } = await supabase.from('phases').select('*')
      if (error) throw error
      return (data as Record<string, unknown>[]).map(r => ({
        id: r.id as string,
        habitId: r.habit_id as string,
        userId: r.user_id as string,
        startDate: new Date(r.start_date as string),
        endDate: r.end_date ? new Date(r.end_date as string) : undefined,
        type: r.type as Phase['type'],
      }))
    },
  },

  reminders: {
    getAll: async (): Promise<Reminder[]> => {
      const { data, error } = await supabase.from('reminders').select('*')
      if (error) throw error
      return (data as Record<string, unknown>[]).map(r => ({
        id: r.id as string,
        habitId: r.habit_id as string,
        userId: r.user_id as string,
        scheduledAt: new Date(r.scheduled_at as string),
        sentAt: r.sent_at ? new Date(r.sent_at as string) : undefined,
      }))
    },
  },
}
