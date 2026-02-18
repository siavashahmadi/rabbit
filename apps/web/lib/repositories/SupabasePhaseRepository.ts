import type { SupabaseClient } from '@supabase/supabase-js'
import type { Phase, PhaseRepository } from '@rabbit/shared'

export class SupabasePhaseRepository implements PhaseRepository {
  constructor(private supabase: SupabaseClient) {}

  async getAll(): Promise<Phase[]> {
    const { data, error } = await this.supabase.from('phases').select('*')
    if (error) throw error
    return (data as Record<string, unknown>[]).map(r => ({
      id: r.id as string,
      habitId: r.habit_id as string,
      userId: r.user_id as string,
      startDate: new Date(r.start_date as string),
      endDate: r.end_date ? new Date(r.end_date as string) : undefined,
      type: r.type as Phase['type'],
    }))
  }

  async upsert(habitId: string, type: Phase['type']): Promise<void> {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const today = new Date().toISOString().slice(0, 10)
    await this.supabase
      .from('phases')
      .update({ end_date: today })
      .eq('habit_id', habitId)
      .is('end_date', null)
    await this.supabase.from('phases').insert({
      habit_id: habitId,
      user_id: user.id,
      type,
      start_date: today,
    })
  }
}
