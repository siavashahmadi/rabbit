import type { SupabaseClient } from '@supabase/supabase-js'
import type { DistractionLog, DistractionLogRepository, CreateDistractionInput } from '@rabbit/shared'

export class SupabaseDistractionLogRepository implements DistractionLogRepository {
  constructor(private supabase: SupabaseClient) {}

  async create(input: CreateDistractionInput): Promise<DistractionLog> {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const payload: Record<string, unknown> = { user_id: user.id }
    if (input.note) payload.note = input.note
    const { data, error } = await this.supabase
      .from('distraction_logs')
      .insert(payload)
      .select()
      .single()
    if (error) throw error
    const r = data as Record<string, unknown>
    return {
      id: r.id as string,
      userId: r.user_id as string,
      loggedAt: new Date(r.logged_at as string),
      note: (r.note as string) ?? undefined,
    }
  }

  async countByDate(date: Date): Promise<number> {
    const start = new Date(date)
    start.setHours(0, 0, 0, 0)
    const end = new Date(date)
    end.setHours(23, 59, 59, 999)
    const { count, error } = await this.supabase
      .from('distraction_logs')
      .select('*', { count: 'exact', head: true })
      .gte('logged_at', start.toISOString())
      .lte('logged_at', end.toISOString())
    if (error) throw error
    return count ?? 0
  }
}
