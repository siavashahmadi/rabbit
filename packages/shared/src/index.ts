// Shared types and utilities for Rabbit app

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
