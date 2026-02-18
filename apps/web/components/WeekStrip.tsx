import React from 'react'
import { Button, Typography } from 'antd'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { sameDay } from '@rabbit/shared'
import type { Habit } from '@rabbit/shared'

const { Text } = Typography

const HABIT_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#F7DC6F',
  '#BB8FCE', '#FF8B94', '#88D8B0', '#FFCC5C', '#6BCFCF',
]

function habitColor(habitId: string): string {
  const sum = habitId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return HABIT_COLORS[sum % HABIT_COLORS.length]
}

const DAY_ABBREVS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface WeekStripProps {
  weekDays: Date[]
  weekLabel: string
  habits: Habit[]
  isCompletedInWeek: (habitId: string, day: Date) => boolean
  onDayClick: (dayOffset: number) => void
  onPrevWeek: () => void
  onNextWeek: () => void
}

const WeekStrip: React.FC<WeekStripProps> = ({
  weekDays,
  weekLabel,
  habits,
  isCompletedInWeek,
  onDayClick,
  onPrevWeek,
  onNextWeek,
}) => {
  const today = new Date()

  return (
    <div style={{
      backgroundColor: 'var(--c-surface)', borderRadius: 8,
      border: '1px solid var(--c-border)', padding: '14px 16px', marginBottom: 16,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Button icon={<LeftOutlined />} type="text" size="small" onClick={onPrevWeek} />
        <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>
          {weekLabel}
        </Text>
        <Button icon={<RightOutlined />} type="text" size="small" onClick={onNextWeek} />
      </div>

      <div style={{ display: 'flex', gap: 4 }}>
        {weekDays.map((day, i) => {
          const isToday = sameDay(day, today)
          const completedInDay = habits.filter(h => isCompletedInWeek(h.id, day))
          const dayOffset = Math.round((day.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

          return (
            <div
              key={i}
              onClick={() => onDayClick(dayOffset)}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
                cursor: 'pointer', padding: '6px 4px', borderRadius: 8, transition: 'background 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.backgroundColor = 'var(--c-border)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.backgroundColor = 'transparent' }}
            >
              <Text style={{ fontSize: 10, color: 'var(--c-text-3)', fontWeight: 600, marginBottom: 5, letterSpacing: 0.3 }}>
                {DAY_ABBREVS[i]}
              </Text>
              <div style={{
                width: 30, height: 30, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                backgroundColor: isToday ? '#1677ff' : 'transparent',
                color: isToday ? 'white' : 'var(--c-text)',
                fontWeight: isToday ? 700 : 400, fontSize: 13, marginBottom: 8,
              }}>
                {day.getDate()}
              </div>
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 6 }}>
                {completedInDay.length > 0
                  ? completedInDay.map(h => (
                    <div
                      key={h.id}
                      style={{ height: 4, borderRadius: 2, backgroundColor: habitColor(h.id), width: '100%' }}
                    />
                  ))
                  : <div style={{ height: 4, borderRadius: 2, backgroundColor: 'var(--c-border)', width: '100%' }} />
                }
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default WeekStrip
export { habitColor }
