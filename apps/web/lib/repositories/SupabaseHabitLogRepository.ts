import type { SupabaseClient } from '@supabase/supabase-js'
import type { HabitLog, HabitLogRepository, CreateHabitLogInput } from '@rabbit/shared'

function mapLog(r: Record<string, unknown>): HabitLog {
  return {
    id: r.id as string,
    habitId: r.habit_id as string,
    completedAt: new Date(r.completed_at as string),
    intensity: (r.intensity as number) ?? undefined,
  }
}

export class SupabaseHabitLogRepository implements HabitLogRepository {
  constructor(private supabase: SupabaseClient) {}

  async getByDateRange(start: Date, end: Date): Promise<HabitLog[]> {
    const { data, error } = await this.supabase
      .from('habit_logs')
      .select('*')
      .gte('completed_at', start.toISOString())
      .lte('completed_at', end.toISOString())
    if (error) throw error
    return (data as Record<string, unknown>[]).map(mapLog)
  }

  async create(input: CreateHabitLogInput): Promise<HabitLog> {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const payload: Record<string, unknown> = {
      habit_id: input.habitId,
      completed_at: input.completedAt.toISOString(),
      user_id: user.id,
    }
    if (input.intensity !== undefined) payload.intensity = input.intensity
    const { data, error } = await this.supabase
      .from('habit_logs')
      .insert(payload)
      .select()
      .single()
    if (error) throw error
    return mapLog(data as Record<string, unknown>)
  }
}
