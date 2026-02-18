// Shared types, input shapes, repository interfaces, and date utilities for Rabbit app

export * from './date-utils'

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Habit {
  id: string;
  userId: string;
  name: string;
  description?: string;
  time?: string;      // e.g. "09:00"
  place?: string;     // e.g. "Gym"
  sortOrder?: number;
  createdAt: Date;
}

export interface HabitLog {
  id: string;
  habitId: string;
  completedAt: Date;
  intensity?: number; // 1-10, optional
}

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  date: string;       // YYYY-MM-DD
  time?: string;      // e.g. "14:00"
  place?: string;
  notes?: string;
  createdAt: Date;
}

export interface Reminder {
  id: string;
  habitId: string;
  userId: string;
  scheduledAt: Date;
  sentAt?: Date;
}

export interface DistractionLog {
  id: string;
  userId: string;
  loggedAt: Date;
  note?: string;
}

export interface Phase {
  id: string;
  habitId: string;
  userId: string;
  startDate: Date;
  endDate?: Date;
  type: 'hyperfixation' | 'drop-off' | 'normal';
}

// ─── Input types ──────────────────────────────────────────────────────────────

export interface CreateHabitInput {
  name: string;
  description?: string;
  time?: string;
  place?: string;
}

export interface UpdateHabitInput {
  name?: string;
  description?: string;
  time?: string;
  place?: string;
  sortOrder?: number;
}

export interface CreateHabitLogInput {
  habitId: string;
  completedAt: Date;
  intensity?: number;
}

export interface CreateEventInput {
  title: string;
  date: string;
  time?: string;
  place?: string;
  notes?: string;
}

export interface CreateDistractionInput {
  note?: string;
}

// ─── Repository interfaces ────────────────────────────────────────────────────

export interface HabitRepository {
  getAll(): Promise<Habit[]>;
  create(input: CreateHabitInput): Promise<Habit>;
  update(id: string, input: UpdateHabitInput): Promise<Habit>;
  delete(id: string): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;
}

export interface HabitLogRepository {
  getByDateRange(start: Date, end: Date): Promise<HabitLog[]>;
  create(input: CreateHabitLogInput): Promise<HabitLog>;
}

export interface EventRepository {
  getByDateRange(start: Date, end: Date): Promise<CalendarEvent[]>;
  create(input: CreateEventInput): Promise<CalendarEvent>;
  delete(id: string): Promise<void>;
}

export interface DistractionLogRepository {
  create(input: CreateDistractionInput): Promise<DistractionLog>;
  countByDate(date: Date): Promise<number>;
}

export interface PhaseRepository {
  getAll(): Promise<Phase[]>;
  upsert(habitId: string, type: Phase['type']): Promise<void>;
}

export interface ReminderRepository {
  getAll(): Promise<Reminder[]>;
}
