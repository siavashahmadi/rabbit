import React, { useEffect, useRef, useState } from 'react'
import { Button, Modal, Segmented, Select, Space, Typography } from 'antd'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Habit } from '@rabbit/shared'
import { useFocusStore } from '../stores/focus'

const { Title, Text } = Typography

type Mode = 'work' | 'short' | 'long'

const DURATIONS: Record<Mode, number> = {
  work: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
}

const LABELS: Record<Mode, string> = {
  work: 'Focus',
  short: 'Short Break',
  long: 'Long Break',
}

const COLORS: Record<Mode, string> = {
  work: '#1677ff',
  short: '#52c41a',
  long: '#722ed1',
}

const R = 80
const CIRCUMFERENCE = 2 * Math.PI * R

const PomodoroTimer: React.FC = () => {
  const [mode, setMode] = useState<Mode>('work')
  const [timeLeft, setTimeLeft] = useState(DURATIONS.work)
  const [running, setRunning] = useState(false)
  const [sessions, setSessions] = useState(0)
  const [pendingCompleteHabitId, setPendingCompleteHabitId] = useState<string | null>(null)

  const { habitId: focusHabitId, setFocus, clearFocus } = useFocusStore()
  const queryClient = useQueryClient()

  const { data: habits } = useQuery<Habit[]>({
    queryKey: ['habits'],
    queryFn: api.habits.getAll,
  })

  const completeMutation = useMutation({
    mutationFn: (habitId: string) =>
      api.habitLogs.create({ habitId, completedAt: new Date() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habitLogs'] })
      setPendingCompleteHabitId(null)
    },
  })

  const distractionMutation = useMutation({
    mutationFn: () => api.distractionLogs.create(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['distractionCount'] })
      setRunning(false)
    },
  })

  // Refs so interval always sees current values
  const modeRef = useRef(mode)
  const timeLeftRef = useRef(timeLeft)
  const sessionsRef = useRef(sessions)
  useEffect(() => { modeRef.current = mode }, [mode])
  useEffect(() => { timeLeftRef.current = timeLeft }, [timeLeft])
  useEffect(() => { sessionsRef.current = sessions }, [sessions])

  useEffect(() => {
    if (!running) return
    const interval = setInterval(() => {
      const next = timeLeftRef.current - 1
      if (next <= 0) {
        setRunning(false)
        const currentMode = modeRef.current
        if (currentMode === 'work') {
          const ns = sessionsRef.current + 1
          setSessions(ns)
          // Offer to mark linked habit as done
          if (focusHabitId) {
            setPendingCompleteHabitId(focusHabitId)
          }
          const nextMode: Mode = ns % 4 === 0 ? 'long' : 'short'
          modeRef.current = nextMode
          setMode(nextMode)
          setTimeLeft(DURATIONS[nextMode])
          timeLeftRef.current = DURATIONS[nextMode]
        } else {
          modeRef.current = 'work'
          setMode('work')
          setTimeLeft(DURATIONS.work)
          timeLeftRef.current = DURATIONS.work
        }
      } else {
        setTimeLeft(next)
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [running, focusHabitId])

  const switchMode = (m: Mode) => {
    setRunning(false)
    setMode(m)
    setTimeLeft(DURATIONS[m])
  }

  const reset = () => {
    setRunning(false)
    setTimeLeft(DURATIONS[mode])
  }

  const skip = () => {
    if (mode === 'work') {
      const ns = sessions + 1
      setSessions(ns)
      switchMode(ns % 4 === 0 ? 'long' : 'short')
    } else {
      switchMode('work')
    }
  }

  const pendingHabit = habits?.find((h) => h.id === pendingCompleteHabitId)

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const ss = String(timeLeft % 60).padStart(2, '0')
  const progress = timeLeft / DURATIONS[mode]
  const offset = CIRCUMFERENCE * (1 - progress)
  const color = COLORS[mode]

  const incompleteHabits = habits?.filter((h) => h.id) ?? []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 20px' }}>
      <Title level={3} style={{ marginBottom: 16 }}>Pomodoro Timer</Title>

      {/* Working on select */}
      <div style={{ width: '100%', maxWidth: 340, marginBottom: 32 }}>
        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
          Working on:
        </Text>
        <Select
          style={{ width: '100%' }}
          placeholder="Select a habit (optional)"
          allowClear
          value={focusHabitId ?? undefined}
          onChange={(val) => {
            if (val) setFocus(val as string)
            else clearFocus()
          }}
          options={[
            ...incompleteHabits.map((h) => ({ label: h.name, value: h.id })),
          ]}
        />
      </div>

      <Segmented
        size="large"
        value={mode}
        onChange={val => switchMode(val as Mode)}
        options={[
          { label: 'Work (25m)', value: 'work' },
          { label: 'Short Break (5m)', value: 'short' },
          { label: 'Long Break (15m)', value: 'long' },
        ]}
        style={{ marginBottom: 48 }}
      />

      {/* Progress ring */}
      <div style={{ position: 'relative', width: 220, height: 220, marginBottom: 32 }}>
        <svg width="220" height="220" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="110" cy="110" r={R} fill="none" stroke="#f0f0f0" strokeWidth="12" />
          <circle
            cx="110" cy="110" r={R}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.8s ease' }}
          />
        </svg>
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{ fontSize: 36, fontWeight: 700, lineHeight: 1, color }}>
            {mm}:{ss}
          </Text>
          <Text type="secondary" style={{ marginTop: 6, fontSize: 14 }}>
            {LABELS[mode]}
          </Text>
        </div>
      </div>

      {/* Session dots */}
      <Space size={10} style={{ marginBottom: 8 }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{
            width: 14, height: 14, borderRadius: '50%',
            backgroundColor: i < (sessions % 4) ? COLORS.work : 'var(--c-border)',
            transition: 'background-color 0.3s',
          }} />
        ))}
      </Space>
      <Text type="secondary" style={{ marginBottom: 40 }}>
        Session {(sessions % 4) + 1} of 4
      </Text>

      {/* Controls */}
      <Space size="middle">
        <Button size="large" onClick={reset}>Reset</Button>
        <Button
          type="primary"
          size="large"
          onClick={() => setRunning(r => !r)}
          style={{ minWidth: 130, backgroundColor: color, borderColor: color }}
        >
          {running ? 'Pause' : 'Start'}
        </Button>
        <Button size="large" onClick={skip}>Skip</Button>
      </Space>

      {/* Distraction ghost button */}
      {mode === 'work' && (
        <Button
          type="text"
          size="small"
          loading={distractionMutation.isPending}
          onClick={() => distractionMutation.mutate()}
          style={{ marginTop: 24, color: '#8c8c8c' }}
        >
          😵 I got distracted
        </Button>
      )}

      {/* Session-complete modal */}
      <Modal
        title="Focus session complete! 🎉"
        open={pendingCompleteHabitId !== null}
        onOk={() => pendingHabit && completeMutation.mutate(pendingHabit.id)}
        onCancel={() => setPendingCompleteHabitId(null)}
        confirmLoading={completeMutation.isPending}
        okText="Yes, mark as done"
        cancelText="Not yet"
      >
        {pendingHabit && (
          <Text>Mark <Text strong>{pendingHabit.name}</Text> as done for today?</Text>
        )}
      </Modal>
    </div>
  )
}

export default PomodoroTimer
