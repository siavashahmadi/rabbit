// Singleton repository instances wired to the shared Supabase client.
// Import from here everywhere — never instantiate repositories directly in components.

import { supabase } from '../supabase'
import { SupabaseHabitRepository } from './SupabaseHabitRepository'
import { SupabaseHabitLogRepository } from './SupabaseHabitLogRepository'
import { SupabaseDistractionLogRepository } from './SupabaseDistractionLogRepository'
import { SupabaseEventRepository } from './SupabaseEventRepository'
import { SupabasePhaseRepository } from './SupabasePhaseRepository'
import { SupabaseReminderRepository } from './SupabaseReminderRepository'

export const habitRepo = new SupabaseHabitRepository(supabase)
export const habitLogRepo = new SupabaseHabitLogRepository(supabase)
export const distractionLogRepo = new SupabaseDistractionLogRepository(supabase)
export const eventRepo = new SupabaseEventRepository(supabase)
export const phaseRepo = new SupabasePhaseRepository(supabase)
export const reminderRepo = new SupabaseReminderRepository(supabase)
