import React, { useEffect, useState } from 'react'
import { Button, Space, Typography } from 'antd'
import { useFocusStore } from '../stores/focus'
import { api } from '../lib/api'
import { queryKeys } from '../lib/query-keys'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Habit } from '@rabbit/shared'

const { Text } = Typography

interface FocusCardProps {
  habits: Habit[]
}

const FocusCard: React.FC<FocusCardProps> = ({ habits }) => {
  const { habitId, customTask, startedAt, clearFocus } = useFocusStore()
  const [elapsed, setElapsed] = useState(0)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (startedAt === null) return
    const update = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [startedAt])

  const completeMutation = useMutation({
    mutationFn: () =>
      api.habitLogs.create({ habitId: habitId!, completedAt: new Date() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.habitLogs.all() })
      clearFocus()
    },
  })

  const distractMutation = useMutation({
    mutationFn: () => api.distractionLogs.create(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.distractionCount.all() })
      clearFocus()
    },
  })

  if (startedAt === null) return null

  const habit = habits.find((h) => h.id === habitId)
  const taskLabel = habit ? habit.name : customTask || 'Custom task'

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        backgroundColor: 'var(--c-surface)',
        borderLeft: '4px solid #1677ff',
        borderRadius: 8,
        padding: '12px 16px',
        marginBottom: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 2px 8px rgba(22,119,255,0.08)',
      }}
    >
      <div>
        <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Currently focusing on
        </Text>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 2 }}>
          <Text strong style={{ fontSize: 15 }}>{taskLabel}</Text>
          <Text style={{ fontSize: 20, fontWeight: 700, color: '#1677ff', fontVariantNumeric: 'tabular-nums' }}>
            {mm}:{ss}
          </Text>
        </div>
      </div>
      <Space size="small">
        {habitId && (
          <Button
            type="primary"
            size="small"
            loading={completeMutation.isPending}
            onClick={() => completeMutation.mutate()}
          >
            ✅ Done
          </Button>
        )}
        <Button
          size="small"
          danger
          loading={distractMutation.isPending}
          onClick={() => distractMutation.mutate()}
        >
          😵 Distracted
        </Button>
        <Button size="small" onClick={() => clearFocus()}>
          × Cancel
        </Button>
      </Space>
    </div>
  )
}

export default FocusCard
