import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from './stores/auth'
import HabitList from './components/HabitList'

const queryClient = new QueryClient()

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 32,
    width: '90%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  brandRow: {
    alignItems: 'center',
    marginBottom: 32,
  },
  brand: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1677ff',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    color: '#8c8c8c',
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e8e8e8',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#141414',
    backgroundColor: '#fafafa',
    marginBottom: 12,
  },
  inputFocused: {
    borderColor: '#1677ff',
  },
  primaryBtn: {
    backgroundColor: '#1677ff',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  primaryBtnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  switchBtn: {
    alignItems: 'center',
  },
  switchText: {
    color: '#1677ff',
    fontSize: 14,
  },
  error: {
    color: '#ff4d4f',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
})

const AppContent = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignIn, setIsSignIn] = useState(true)
  const [error, setError] = useState('')
  const [emailFocused, setEmailFocused] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)
  const { user, loading, signIn, signUp } = useAuthStore()

  const handleSubmit = async () => {
    if (!email || !password) return
    setError('')
    try {
      if (isSignIn) {
        await signIn(email, password)
      } else {
        await signUp(email, password)
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed')
    }
  }

  if (loading) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator size="large" color="#1677ff" />
      </View>
    )
  }

  if (!user) {
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>Rabbit</Text>
            <Text style={styles.tagline}>ADHD-Focused Habit Tracking</Text>
          </View>

          <TextInput
            placeholder="Email"
            placeholderTextColor="#bfbfbf"
            value={email}
            onChangeText={setEmail}
            style={[styles.input, emailFocused && styles.inputFocused]}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
          <TextInput
            placeholder="Password"
            placeholderTextColor="#bfbfbf"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={[styles.input, passwordFocused && styles.inputFocused]}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
            onSubmitEditing={handleSubmit}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>{isSignIn ? 'Sign In' : 'Sign Up'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.switchBtn} onPress={() => setIsSignIn(!isSignIn)}>
            <Text style={styles.switchText}>
              {isSignIn ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    )
  }

  return <HabitList />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  )
}
