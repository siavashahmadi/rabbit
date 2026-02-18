import React from 'react'
import {
  Badge,
  Button,
  Checkbox,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import {
  CalendarOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  HolderOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'
import { useState } from 'react'
import { sameDay } from '@rabbit/shared'
import type { CalendarEvent, Habit, HabitLog, Phase } from '@rabbit/shared'
import FocusCard from './FocusCard'
import { habitColor } from './WeekStrip'

const { Text } = Typography

function detectPhase(habitId: string, logs: HabitLog[], days = 14): Phase['type'] | null {
  const cutoff = Date.now() - days * 86_400_000
  const relevant = logs.filter(l => l.habitId === habitId && new Date(l.completedAt).getTime() > cutoff)
  const allForHabit = logs.filter(l => l.habitId === habitId)
  if (allForHabit.length < 3) return null
  const rate = relevant.length / days
  if (rate >= 0.7) return 'hyperfixation'
  if (rate <= 0.25) return 'drop-off'
  return 'normal'
}

const PHASE_COLORS: Record<Phase['type'], string> = {
  hyperfixation: 'orange',
  'drop-off': 'red',
  normal: 'default',
}

const PHASE_LABELS: Record<Phase['type'], string> = {
  hyperfixation: '🔥 Hyperfixation',
  'drop-off': '📉 Drop-off',
  normal: '✓ Normal',
}

// ── SortableRow ───────────────────────────────────────────────────────────────

interface RowProps {
  habit: Habit
  done: boolean
  phase: Phase['type'] | null
  onComplete: () => void
  onEdit: () => void
  onDelete: () => void
  onStartFocus: () => void
}

const SortableRow: React.FC<RowProps> = ({ habit, done, phase, onComplete, onEdit, onDelete, onStartFocus }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  const [hovered, setHovered] = useState(false)

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.45 : 1, marginBottom: 8 }}
    >
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: 'flex', alignItems: 'center',
          backgroundColor: 'var(--c-surface)', borderRadius: 8,
          border: '1px solid var(--c-border)', padding: '10px 14px',
        }}
      >
        <span
          {...attributes}
          {...listeners}
          style={{ cursor: 'grab', color: '#d9d9d9', marginRight: 10, display: 'flex', alignItems: 'center', touchAction: 'none' }}
        >
          <HolderOutlined style={{ fontSize: 16 }} />
        </span>

        <Checkbox
          checked={done}
          disabled={done}
          onChange={() => { if (!done) onComplete() }}
          style={{ marginRight: 12 }}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={{
              fontSize: 15,
              color: done ? 'var(--c-text-3)' : 'var(--c-text)',
              textDecoration: done ? 'line-through' : 'none',
            }}>
              {habit.name}
            </Text>
            {phase && (
              <Tag color={PHASE_COLORS[phase]} style={{ fontSize: 11, lineHeight: '18px', padding: '0 6px' }}>
                {PHASE_LABELS[phase]}
              </Tag>
            )}
          </div>
          {(habit.time || habit.place) && (
            <div style={{ display: 'flex', gap: 12, marginTop: 3 }}>
              {habit.time && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <ClockCircleOutlined style={{ marginRight: 3 }} />{habit.time}
                </Text>
              )}
              {habit.place && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <EnvironmentOutlined style={{ marginRight: 3 }} />{habit.place}
                </Text>
              )}
            </div>
          )}
        </div>

        {done && <CheckOutlined style={{ color: '#52c41a', marginRight: 8, fontSize: 14 }} />}

        <Tooltip title="Start Focus">
          <Button
            type="text" size="small" icon={<PlayCircleOutlined />} onClick={onStartFocus}
            style={{ opacity: hovered ? 1 : 0, pointerEvents: hovered ? 'auto' : 'none', color: '#1677ff', transition: 'opacity 0.15s' }}
          />
        </Tooltip>
        <Tooltip title="Edit">
          <Button
            type="text" size="small" icon={<EditOutlined />} onClick={onEdit}
            style={{ opacity: hovered ? 1 : 0, pointerEvents: hovered ? 'auto' : 'none', color: 'var(--c-text-2)', transition: 'opacity 0.15s' }}
          />
        </Tooltip>
        <Tooltip title="Delete">
          <Button
            type="text" size="small" icon={<DeleteOutlined />} onClick={onDelete}
            style={{ opacity: hovered ? 1 : 0, pointerEvents: hovered ? 'auto' : 'none', color: 'var(--c-text-2)', transition: 'opacity 0.15s' }}
          />
        </Tooltip>
      </div>
    </div>
  )
}

// ── DailyView ─────────────────────────────────────────────────────────────────

interface DailyViewProps {
  habits: Habit[]
  setOrderedHabits: (habits: Habit[]) => void
  habitLogs: HabitLog[]
  events: CalendarEvent[]
  recentLogs: HabitLog[]
  distractionCount: number
  distractionPending: boolean
  start: Date
  isLoading: boolean
  isCompletedOn: (habitId: string, day: Date) => boolean
  onComplete: (habitId: string) => void
  onEdit: (habit: Habit) => void
  onDelete: (habitId: string) => void
  onStartFocus: (habitId: string) => void
  onLogDistraction: () => void
  onDeleteEvent: (eventId: string) => void
  onReorder: (ids: string[]) => void
}

const DailyView: React.FC<DailyViewProps> = ({
  habits,
  setOrderedHabits,
  recentLogs,
  distractionCount,
  distractionPending,
  start,
  isLoading,
  isCompletedOn,
  onComplete,
  onEdit,
  onDelete,
  onStartFocus,
  onLogDistraction,
  onDeleteEvent,
  onReorder,
  events,
}) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const oldIdx = habits.findIndex(h => h.id === active.id)
    const newIdx = habits.findIndex(h => h.id === over.id)
    const reordered = arrayMove(habits, oldIdx, newIdx)
    setOrderedHabits(reordered)
    onReorder(reordered.map(h => h.id))
  }

  const dayEvents = events.filter(e => e.date === `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`)

  return (
    <div>
      <FocusCard habits={habits} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <Button
          size="large"
          loading={distractionPending}
          onClick={onLogDistraction}
          style={{
            backgroundColor: '#fff1f0', borderColor: '#ffa39e',
            color: '#cf1322', borderRadius: 20, fontWeight: 500,
          }}
        >
          😵 I got distracted
          {distractionCount > 0 && (
            <span style={{ marginLeft: 6, opacity: 0.7 }}>· {distractionCount} today</span>
          )}
        </Button>
      </div>

      {dayEvents.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Events
          </Text>
          {dayEvents.map(ev => (
            <div key={ev.id} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: '#fff7e6', border: '1px solid #ffd591',
              borderRadius: 8, padding: '8px 14px', marginTop: 6,
            }}>
              <Space>
                <CalendarOutlined style={{ color: '#fa8c16' }} />
                <Text strong style={{ color: '#d46b08' }}>{ev.title}</Text>
                {ev.time && <Text type="secondary" style={{ fontSize: 12 }}><ClockCircleOutlined style={{ marginRight: 3 }} />{ev.time}</Text>}
                {ev.place && <Text type="secondary" style={{ fontSize: 12 }}><EnvironmentOutlined style={{ marginRight: 3 }} />{ev.place}</Text>}
              </Space>
              <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => onDeleteEvent(ev.id)} />
            </div>
          ))}
        </div>
      )}

      {isLoading
        ? <Spin style={{ display: 'block', textAlign: 'center', paddingTop: 32 }} />
        : habits.length === 0
          ? <Text type="secondary" style={{ display: 'block', textAlign: 'center', marginTop: 32 }}>No habits yet. Add one below!</Text>
          : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={handleDragEnd}>
              <SortableContext items={habits.map(h => h.id)} strategy={verticalListSortingStrategy}>
                {habits.map(habit => (
                  <SortableRow
                    key={habit.id}
                    habit={habit}
                    done={isCompletedOn(habit.id, start)}
                    phase={recentLogs.length > 0 ? detectPhase(habit.id, recentLogs) : null}
                    onComplete={() => onComplete(habit.id)}
                    onEdit={() => onEdit(habit)}
                    onDelete={() => onDelete(habit.id)}
                    onStartFocus={() => onStartFocus(habit.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )
      }
    </div>
  )
}

export default DailyView
