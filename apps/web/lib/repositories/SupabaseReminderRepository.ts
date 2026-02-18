import type { SupabaseClient } from '@supabase/supabase-js'
import type { Reminder, ReminderRepository } from '@rabbit/shared'

export class SupabaseReminderRepository implements ReminderRepository {
  constructor(private supabase: SupabaseClient) {}

  async getAll(): Promise<Reminder[]> {
    const { data, error } = await this.supabase.from('reminders').select('*')
    if (error) throw error
    return (data as Record<string, unknown>[]).map(r => ({
      id: r.id as string,
      habitId: r.habit_id as string,
      userId: r.user_id as string,
      scheduledAt: new Date(r.scheduled_at as string),
      sentAt: r.sent_at ? new Date(r.sent_at as string) : undefined,
    }))
  }
}
