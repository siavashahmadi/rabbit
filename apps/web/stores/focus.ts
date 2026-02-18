import { create } from 'zustand'

interface FocusStore {
  habitId: string | null
  customTask: string
  startedAt: number | null
  setFocus: (habitId: string | null, customTask?: string) => void
  clearFocus: () => void
}

const STORAGE_KEY = 'rabbit-focus'

function loadStored(): Partial<FocusStore> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveStored(state: Pick<FocusStore, 'habitId' | 'customTask' | 'startedAt'>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

const stored = loadStored()

export const useFocusStore = create<FocusStore>((set) => ({
  habitId: stored.habitId ?? null,
  customTask: stored.customTask ?? '',
  startedAt: stored.startedAt ?? null,
  setFocus: (habitId, customTask = '') => {
    const next = { habitId, customTask, startedAt: Date.now() }
    saveStored(next)
    set(next)
  },
  clearFocus: () => {
    const next = { habitId: null, customTask: '', startedAt: null }
    saveStored(next)
    set(next)
  },
}))
