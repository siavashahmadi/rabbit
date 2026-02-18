// Compatibility shim — delegates all operations to the typed repository layer.
// Components continue importing from 'api' unchanged while the data layer is now testable and
// replaceable (see lib/repositories/). The offline-queue logic stays here because it is
// mutation-transport concern, not a repository concern.

import type { Habit, HabitLog, CalendarEvent, DistractionLog, Phase, Reminder } from '@rabbit/shared'
import {
  habitRepo,
  habitLogRepo,
  distractionLogRepo,
  eventRepo,
  phaseRepo,
  reminderRepo,
} from './repositories'

export const api = {
  habits: {
    getAll: (): Promise<Habit[]> => habitRepo.getAll(),
    create: (input: { name: string; description?: string; time?: string; place?: string }): Promise<Habit> =>
      habitRepo.create(input),
    update: (id: string, updates: Partial<Pick<Habit, 'name' | 'description' | 'time' | 'place' | 'sortOrder'>>): Promise<Habit> =>
      habitRepo.update(id, updates),
    reorder: (orderedIds: string[]): Promise<void> => habitRepo.reorder(orderedIds),
    delete: (id: string): Promise<void> => habitRepo.delete(id),
  },

  habitLogs: {
    getByDateRange: (start: Date, end: Date): Promise<HabitLog[]> =>
      habitLogRepo.getByDateRange(start, end),
    create: async (log: { habitId: string; completedAt: Date; intensity?: number }): Promise<HabitLog> => {
      if (!navigator.onLine) {
        const { enqueue } = await import('./offline-queue')
        const { CompleteHabitCommand } = await import('./commands/CompleteHabitCommand')
        await enqueue(new CompleteHabitCommand({ habitId: log.habitId, completedAt: log.completedAt.toISOString() }))
        return {
          id: `offline-${Date.now()}`,
          habitId: log.habitId,
          completedAt: log.completedAt,
          intensity: log.intensity,
        }
      }
      return habitLogRepo.create(log)
    },
  },

  events: {
    getByDateRange: (start: Date, end: Date): Promise<CalendarEvent[]> =>
      eventRepo.getByDateRange(start, end),
    create: (input: { title: string; date: string; time?: string; place?: string; notes?: string }): Promise<CalendarEvent> =>
      eventRepo.create(input),
    delete: (id: string): Promise<void> => eventRepo.delete(id),
  },

  distractionLogs: {
    create: async (note?: string): Promise<DistractionLog> => {
      if (!navigator.onLine) {
        const { enqueue } = await import('./offline-queue')
        const { LogDistractionCommand } = await import('./commands/LogDistractionCommand')
        await enqueue(new LogDistractionCommand({ note }))
        return {
          id: `offline-${Date.now()}`,
          userId: '',
          loggedAt: new Date(),
          note,
        }
      }
      return distractionLogRepo.create({ note })
    },
    getByDate: (date: Date): Promise<number> => distractionLogRepo.countByDate(date),
  },

  phases: {
    getAll: (): Promise<Phase[]> => phaseRepo.getAll(),
    upsert: (habitId: string, type: Phase['type']): Promise<void> => phaseRepo.upsert(habitId, type),
  },

  reminders: {
    getAll: (): Promise<Reminder[]> => reminderRepo.getAll(),
  },
}
