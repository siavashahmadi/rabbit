// Finite State Machine for the Pomodoro timer.
// Replaces 5 useState + 3 useRef in PomodoroTimer.tsx with a single useReducer.
// All transitions are explicit — no stale-closure hacks needed.

export type PomodoroMode = 'work' | 'short' | 'long'

export const DURATIONS: Record<PomodoroMode, number> = {
  work: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
}

export interface PomodoroState {
  status: 'idle' | 'running' | 'paused' | 'awaiting_confirmation'
  mode: PomodoroMode
  timeLeft: number
  sessions: number
  pendingHabitId: string | null
}

export type PomodoroEvent =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESET' }
  | { type: 'TICK'; focusHabitId: string | null }
  | { type: 'CONFIRM_HABIT' }
  | { type: 'DISMISS_HABIT' }
  | { type: 'SET_MODE'; mode: PomodoroMode }
  | { type: 'SKIP' }

export const initialPomodoroState: PomodoroState = {
  status: 'idle',
  mode: 'work',
  timeLeft: DURATIONS.work,
  sessions: 0,
  pendingHabitId: null,
}

function nextBreakMode(sessions: number): PomodoroMode {
  return sessions % 4 === 0 ? 'long' : 'short'
}

export function pomodoroReducer(state: PomodoroState, event: PomodoroEvent): PomodoroState {
  switch (state.status) {
    case 'idle':
    case 'paused': {
      if (event.type === 'START') {
        return { ...state, status: 'running' }
      }
      if (event.type === 'RESET') {
        return { ...state, status: 'idle', timeLeft: DURATIONS[state.mode] }
      }
      if (event.type === 'SET_MODE') {
        return { ...state, status: 'idle', mode: event.mode, timeLeft: DURATIONS[event.mode] }
      }
      if (event.type === 'SKIP') {
        return applySkip(state)
      }
      return state
    }

    case 'running': {
      if (event.type === 'PAUSE') {
        return { ...state, status: 'paused' }
      }
      if (event.type === 'RESET') {
        return { ...state, status: 'idle', timeLeft: DURATIONS[state.mode] }
      }
      if (event.type === 'SET_MODE') {
        return { ...state, status: 'idle', mode: event.mode, timeLeft: DURATIONS[event.mode] }
      }
      if (event.type === 'SKIP') {
        return applySkip(state)
      }
      if (event.type === 'TICK') {
        if (state.timeLeft <= 1) {
          // Timer reached zero
          if (state.mode === 'work') {
            const sessions = state.sessions + 1
            if (event.focusHabitId) {
              // Pause and ask user to confirm habit completion
              return {
                ...state,
                status: 'awaiting_confirmation',
                timeLeft: 0,
                sessions,
                pendingHabitId: event.focusHabitId,
              }
            }
            const nextMode = nextBreakMode(sessions)
            return { status: 'idle', mode: nextMode, timeLeft: DURATIONS[nextMode], sessions, pendingHabitId: null }
          }
          // Break finished → back to work
          return { status: 'idle', mode: 'work', timeLeft: DURATIONS.work, sessions: state.sessions, pendingHabitId: null }
        }
        return { ...state, timeLeft: state.timeLeft - 1 }
      }
      return state
    }

    case 'awaiting_confirmation': {
      if (event.type === 'CONFIRM_HABIT' || event.type === 'DISMISS_HABIT') {
        const nextMode = nextBreakMode(state.sessions)
        return { status: 'idle', mode: nextMode, timeLeft: DURATIONS[nextMode], sessions: state.sessions, pendingHabitId: null }
      }
      return state
    }
  }
}

function applySkip(state: PomodoroState): PomodoroState {
  if (state.mode === 'work') {
    const sessions = state.sessions + 1
    const nextMode = nextBreakMode(sessions)
    return { status: 'idle', mode: nextMode, timeLeft: DURATIONS[nextMode], sessions, pendingHabitId: null }
  }
  return { status: 'idle', mode: 'work', timeLeft: DURATIONS.work, sessions: state.sessions, pendingHabitId: null }
}
