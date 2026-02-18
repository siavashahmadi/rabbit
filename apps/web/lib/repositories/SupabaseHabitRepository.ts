import type { SupabaseClient } from '@supabase/supabase-js'
import type { Habit, HabitRepository, CreateHabitInput, UpdateHabitInput } from '@rabbit/shared'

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

export class SupabaseHabitRepository implements HabitRepository {
  constructor(private supabase: SupabaseClient) {}

  async getAll(): Promise<Habit[]> {
    const { data, error } = await this.supabase
      .from('habits')
      .select('*')
      .order('sort_order', { ascending: true })
    if (error) throw error
    return (data as Record<string, unknown>[]).map(mapHabit)
  }

  async create(input: CreateHabitInput): Promise<Habit> {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const { data: existing } = await this.supabase
      .from('habits')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .single()
    const nextOrder = existing ? (existing.sort_order as number) + 1 : 0
    const { data, error } = await this.supabase
      .from('habits')
      .insert({
        name: input.name,
        description: input.description,
        time_of_day: input.time,
        place: input.place,
        sort_order: nextOrder,
        user_id: user.id,
      })
      .select()
      .single()
    if (error) throw error
    return mapHabit(data as Record<string, unknown>)
  }

  async update(id: string, input: UpdateHabitInput): Promise<Habit> {
    const payload: Record<string, unknown> = {}
    if (input.name !== undefined) payload.name = input.name
    if (input.description !== undefined) payload.description = input.description
    if (input.time !== undefined) payload.time_of_day = input.time
    if (input.place !== undefined) payload.place = input.place
    if (input.sortOrder !== undefined) payload.sort_order = input.sortOrder
    const { data, error } = await this.supabase
      .from('habits')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return mapHabit(data as Record<string, unknown>)
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase.from('habits').delete().eq('id', id)
    if (error) throw error
  }

  async reorder(orderedIds: string[]): Promise<void> {
    await Promise.all(
      orderedIds.map((id, index) =>
        this.supabase.from('habits').update({ sort_order: index }).eq('id', id),
      ),
    )
  }
}
