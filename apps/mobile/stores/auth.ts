import { create } from 'zustand'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => {
  // Initialize auth state listener
  supabase.auth.onAuthStateChange((event, session) => {
    set({ user: session?.user ?? null, session, loading: false })
  })

  // Get initial session
  supabase.auth.getSession().then(({ data: { session } }) => {
    set({ user: session?.user ?? null, session, loading: false })
  })

  return {
    user: null,
    session: null,
    loading: true,
    signIn: async (email, password) => {
      set({ loading: true })
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        set({ loading: false })
        throw error
      }
      // State will be updated by onAuthStateChange
    },
    signUp: async (email, password) => {
      set({ loading: true })
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        set({ loading: false })
        throw error
      }
      // State will be updated by onAuthStateChange
    },
    signOut: async () => {
      set({ loading: true })
      const { error } = await supabase.auth.signOut()
      if (error) {
        set({ loading: false })
        throw error
      }
      // State will be updated by onAuthStateChange
    }
  }
})
