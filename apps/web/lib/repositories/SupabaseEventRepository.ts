import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalendarEvent, EventRepository, CreateEventInput } from '@rabbit/shared'

function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function mapEvent(r: Record<string, unknown>): CalendarEvent {
  return {
    id: r.id as string,
    userId: r.user_id as string,
    title: r.title as string,
    date: r.date as string,
    time: (r.time_of_day as string) ?? undefined,
    place: (r.place as string) ?? undefined,
    notes: (r.notes as string) ?? undefined,
    createdAt: new Date(r.created_at as string),
  }
}

export class SupabaseEventRepository implements EventRepository {
  constructor(private supabase: SupabaseClient) {}

  async getByDateRange(start: Date, end: Date): Promise<CalendarEvent[]> {
    const { data, error } = await this.supabase
      .from('events')
      .select('*')
      .gte('date', toDateStr(start))
      .lte('date', toDateStr(end))
      .order('date', { ascending: true })
    if (error) throw error
    return (data as Record<string, unknown>[]).map(mapEvent)
  }

  async create(input: CreateEventInput): Promise<CalendarEvent> {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const { data, error } = await this.supabase
      .from('events')
      .insert({
        title: input.title,
        date: input.date,
        time_of_day: input.time,
        place: input.place,
        notes: input.notes,
        user_id: user.id,
      })
      .select()
      .single()
    if (error) throw error
    return mapEvent(data as Record<string, unknown>)
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase.from('events').delete().eq('id', id)
    if (error) throw error
  }
}
