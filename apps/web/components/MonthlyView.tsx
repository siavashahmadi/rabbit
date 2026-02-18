import React from 'react'
import { Badge, Button, Tooltip, Typography } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { sameDay, toDateStr } from '@rabbit/shared'
import type { CalendarEvent, Habit, HabitLog } from '@rabbit/shared'
import WeekStrip, { habitColor } from './WeekStrip'

const { Text } = Typography

const DAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface MonthlyViewProps {
  year: number
  month: number
  habits: Habit[]
  habitLogs: HabitLog[]
  events: CalendarEvent[]
  // Week strip
  weekDays: Date[]
  weekLabel: string
  currentWeekStart: Date
  currentWeekEnd: Date
  isCompletedInWeek: (habitId: string, day: Date) => boolean
  onPrevWeek: () => void
  onNextWeek: () => void
  onWeekDayClick: (dayOffset: number) => void
  // Month grid
  isCompletedOn: (habitId: string, day: Date) => boolean
  onEventClick: (event: CalendarEvent) => void
  onDeleteEvent: (eventId: string) => void
  onOpenEventModal: (dateStr?: string) => void
}

const MonthlyView: React.FC<MonthlyViewProps> = ({
  year,
  month,
  habits,
  habitLogs,
  events,
  weekDays,
  weekLabel,
  isCompletedInWeek,
  onPrevWeek,
  onNextWeek,
  onWeekDayClick,
  isCompletedOn,
  onEventClick,
  onDeleteEvent,
  onOpenEventModal,
}) => {
  const today = new Date()

  // Build month grid
  const firstDow = new Date(year, month, 1).getDay()
  const startPad = firstDow === 0 ? 6 : firstDow - 1
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (Date | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (Date | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))

  return (
    <div>
      <WeekStrip
        weekDays={weekDays}
        weekLabel={weekLabel}
        habits={habits}
        isCompletedInWeek={isCompletedInWeek}
        onDayClick={onWeekDayClick}
        onPrevWeek={onPrevWeek}
        onNextWeek={onNextWeek}
      />

      <div style={{ backgroundColor: 'var(--c-surface)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--c-border)' }}>
        {/* Toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--c-border)' }}>
          <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--c-text-3)' }}>
            <span><Badge color="#fa8c16" /> Event</span>
          </div>
          <Button size="small" icon={<PlusOutlined />} onClick={() => onOpenEventModal()}>Add Event</Button>
        </div>

        {/* Day-of-week headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid var(--c-border)' }}>
          {DAY_HEADERS.map(d => (
            <div key={d} style={{ padding: '8px 0', textAlign: 'center', fontSize: 12, fontWeight: 600, color: 'var(--c-text-3)' }}>
              {d}
            </div>
          ))}
        </div>

        {/* Weeks */}
        {weeks.map((week, wi) => (
          <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: wi < weeks.length - 1 ? '1px solid #f0f0f0' : 'none' }}>
            {week.map((day, di) => {
              const isToday = day ? sameDay(day, today) : false
              const isCurrentMonth = day ? day.getMonth() === month : false
              const dayEvs = day ? events.filter(e => e.date === toDateStr(day)) : []
              const completedHabits = day ? habits.filter(h => isCompletedOn(h.id, day)) : []
              const firstCompleted = completedHabits[0]
              const cellBg = isToday
                ? 'var(--c-today-bg)'
                : firstCompleted
                  ? `${habitColor(firstCompleted.id)}18`
                  : 'var(--c-surface)'

              return (
                <div
                  key={di}
                  style={{
                    minHeight: 100, padding: '6px 8px',
                    borderRight: di < 6 ? '1px solid var(--c-border)' : 'none',
                    backgroundColor: cellBg,
                  }}
                >
                  {day && (
                    <>
                      <div style={{ marginBottom: 4 }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: 24, height: 24, borderRadius: '50%', fontSize: 13,
                          fontWeight: isToday ? 700 : 400,
                          backgroundColor: isToday ? '#1677ff' : 'transparent',
                          color: isToday ? 'white' : isCurrentMonth ? 'var(--c-text)' : 'var(--c-text-3)',
                        }}>
                          {day.getDate()}
                        </span>
                      </div>

                      {dayEvs.map(ev => (
                        <div
                          key={ev.id}
                          onClick={() => onEventClick(ev)}
                          style={{
                            backgroundColor: '#fff3e0', border: '1px solid #ffcc80',
                            borderRadius: 4, padding: '2px 6px', marginBottom: 3,
                            fontSize: 11, fontWeight: 500, color: '#e65100',
                            cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            display: 'flex', alignItems: 'center', gap: 4,
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ev.time ? `${ev.time} ` : ''}{ev.title}
                          </span>
                        </div>
                      ))}

                      {completedHabits.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                          {completedHabits.map(h => (
                            <Tooltip key={h.id} title={h.name}>
                              <div style={{
                                height: 5, borderRadius: 2,
                                backgroundColor: habitColor(h.id),
                                width: '100%', cursor: 'default',
                              }} />
                            </Tooltip>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      {habits.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12, padding: '4px 0' }}>
          {habits.map(h => (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: habitColor(h.id), flexShrink: 0 }} />
              <Text style={{ fontSize: 12, color: 'var(--c-text-2)' }}>{h.name}</Text>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default MonthlyView
