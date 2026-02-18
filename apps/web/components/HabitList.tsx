import React, { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  message,
  Modal,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  TimePicker,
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
  LeftOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  RightOutlined,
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { api } from '../lib/api'
import type { CalendarEvent, Habit, HabitLog, Phase } from '@rabbit/shared'
import { useFocusStore } from '../stores/focus'
import FocusCard from './FocusCard'

const { Text } = Typography

type ViewMode = 'daily' | 'monthly'

// ─── Habit color palette ─────────────────────────────────────────────────────

const HABIT_COLORS = [
  '#FF6B6B', // coral
  '#4ECDC4', // teal
  '#45B7D1', // sky blue
  '#96CEB4', // sage
  '#F7DC6F', // golden
  '#BB8FCE', // lavender
  '#FF8B94', // rose
  '#88D8B0', // mint
  '#FFCC5C', // amber
  '#6BCFCF', // aqua
]

function habitColor(habitId: string): string {
  const sum = habitId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return HABIT_COLORS[sum % HABIT_COLORS.length]
}

// ─── Date helpers ────────────────────────────────────────────────────────────

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function startOfDay(d: Date): Date {
  const r = new Date(d); r.setHours(0, 0, 0, 0); return r
}
function endOfDay(d: Date): Date {
  const r = new Date(d); r.setHours(23, 59, 59, 999); return r
}
function weekStart(d: Date): Date {
  const r = new Date(d)
  const day = r.getDay()
  r.setDate(r.getDate() + (day === 0 ? -6 : 1 - day))
  r.setHours(0, 0, 0, 0)
  return r
}

function getRange(mode: ViewMode, offset: number): { start: Date; end: Date; label: string } {
  const base = new Date()
  if (mode === 'daily') {
    const d = new Date(base); d.setDate(base.getDate() + offset)
    return {
      start: startOfDay(d), end: endOfDay(d),
      label: d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    }
  }
  const b = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const s = new Date(b.getFullYear(), b.getMonth(), 1)
  const e = new Date(b.getFullYear(), b.getMonth() + 1, 0, 23, 59, 59, 999)
  return { start: s, end: e, label: s.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

// ─── Phase detection ─────────────────────────────────────────────────────────

function detectPhase(habitId: string, logs: HabitLog[], days = 14): Phase['type'] | null {
  const cutoff = Date.now() - days * 86_400_000
  const relevant = logs.filter(
    (l) => l.habitId === habitId && new Date(l.completedAt).getTime() > cutoff,
  )
  // Need at least 7 days of history to show a phase badge
  const allForHabit = logs.filter((l) => l.habitId === habitId)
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

// ─── Sortable habit row ───────────────────────────────────────────────────────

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
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
        marginBottom: 8,
      }}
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
        {/* Drag handle */}
        <span
          {...attributes}
          {...listeners}
          style={{ cursor: 'grab', color: '#d9d9d9', marginRight: 10, display: 'flex', alignItems: 'center', touchAction: 'none' }}
        >
          <HolderOutlined style={{ fontSize: 16 }} />
        </span>

        {/* Checkbox */}
        <Checkbox
          checked={done}
          disabled={done}
          onChange={() => { if (!done) onComplete() }}
          style={{ marginRight: 12 }}
        />

        {/* Name + meta */}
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

// ─── Main component ───────────────────────────────────────────────────────────

const HabitList: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('daily')
  const [offset, setOffset] = useState(0)
  const [weekOffset, setWeekOffset] = useState(0)
  const [newHabitName, setNewHabitName] = useState('')
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [showEventModal, setShowEventModal] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [orderedHabits, setOrderedHabits] = useState<Habit[]>([])
  const [messageApi, contextHolder] = message.useMessage()

  const { setFocus } = useFocusStore()

  const [editForm] = Form.useForm()
  const [eventForm] = Form.useForm()
  const queryClient = useQueryClient()

  const { start, end, label } = useMemo(() => getRange(viewMode, offset), [viewMode, offset])
  const logsKey = ['habitLogs', start.toISOString(), end.toISOString()]
  const eventsKey = ['events', start.toISOString(), end.toISOString()]

  // Current week range — tracks weekOffset so the strip is navigable
  const { currentWeekStart, currentWeekEnd } = useMemo(() => {
    const today = new Date()
    const wStart = weekStart(today)
    wStart.setDate(wStart.getDate() + weekOffset * 7)
    const wEnd = new Date(wStart)
    wEnd.setDate(wStart.getDate() + 6)
    wEnd.setHours(23, 59, 59, 999)
    return { currentWeekStart: wStart, currentWeekEnd: wEnd }
  }, [weekOffset])

  const weekLogsKey = useMemo(
    () => ['habitLogs', 'week', currentWeekStart.toISOString(), currentWeekEnd.toISOString()],
    [currentWeekStart, currentWeekEnd],
  )

  const { data: habits, isLoading: habitsLoading } = useQuery<Habit[]>({
    queryKey: ['habits'],
    queryFn: api.habits.getAll,
  })

  const { data: habitLogs, isLoading: logsLoading } = useQuery<HabitLog[]>({
    queryKey: logsKey,
    queryFn: () => api.habitLogs.getByDateRange(start, end),
  })

  // Independent week query so month navigation doesn't refetch the strip
  const { data: weekLogs } = useQuery<HabitLog[]>({
    queryKey: weekLogsKey,
    queryFn: () => api.habitLogs.getByDateRange(currentWeekStart, currentWeekEnd),
  })

  const { data: events } = useQuery<CalendarEvent[]>({
    queryKey: eventsKey,
    queryFn: () => api.events.getByDateRange(start, end),
  })

  // 30-day logs for phase detection (independent of navigation)
  const thirtyDaysAgo = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 30); d.setHours(0, 0, 0, 0); return d }, [])
  const { data: recentLogs } = useQuery<HabitLog[]>({
    queryKey: ['habitLogs', 'recent30', thirtyDaysAgo.toISOString()],
    queryFn: () => api.habitLogs.getByDateRange(thirtyDaysAgo, new Date()),
  })

  // Today's distraction count
  const { data: distractionCount } = useQuery<number>({
    queryKey: ['distractionCount', toDateStr(new Date())],
    queryFn: () => api.distractionLogs.getByDate(new Date()),
  })

  // Keep ordered list in sync with server data
  useEffect(() => {
    if (habits) setOrderedHabits([...habits].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)))
  }, [habits])

  const createHabitMutation = useMutation({
    mutationFn: (h: { name: string }) => api.habits.create(h),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['habits'] }); setNewHabitName('') },
  })

  const deleteHabitMutation = useMutation({
    mutationFn: (id: string) => api.habits.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['habits'] }),
  })

  const updateHabitMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Habit> }) => api.habits.update(id, updates),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['habits'] }); setEditingHabit(null) },
  })

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => api.habits.reorder(ids),
  })

  const completeMutation = useMutation({
    mutationFn: ({ habitId, date }: { habitId: string; date: Date }) =>
      api.habitLogs.create({ habitId, completedAt: date }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: logsKey }),
  })

  const createEventMutation = useMutation({
    mutationFn: (e: { title: string; date: string; time?: string; place?: string; notes?: string }) =>
      api.events.create(e),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: eventsKey }); setShowEventModal(false); eventForm.resetFields() },
  })

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) => api.events.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey }),
  })

  const distractionMutation = useMutation({
    mutationFn: () => api.distractionLogs.create(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['distractionCount'] })
      messageApi.info("Take a breath — you noticed it, that's the first step 💪")
    },
  })

  const upsertPhaseMutation = useMutation({
    mutationFn: ({ habitId, type }: { habitId: string; type: Phase['type'] }) =>
      api.phases.upsert(habitId, type),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['habits'] }),
  })

  const dndSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const isCompletedOn = (habitId: string, day: Date) =>
    (habitLogs ?? []).some(l => l.habitId === habitId && sameDay(new Date(l.completedAt), day))

  const isCompletedInWeek = (habitId: string, day: Date) =>
    (weekLogs ?? []).some(l => l.habitId === habitId && sameDay(new Date(l.completedAt), day))

  const eventsOnDay = (day: Date) =>
    (events ?? []).filter(e => e.date === toDateStr(day))

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const oldIdx = orderedHabits.findIndex(h => h.id === active.id)
    const newIdx = orderedHabits.findIndex(h => h.id === over.id)
    const reordered = arrayMove(orderedHabits, oldIdx, newIdx)
    setOrderedHabits(reordered)
    reorderMutation.mutate(reordered.map(h => h.id))
  }

  const openEdit = (habit: Habit) => {
    setEditingHabit(habit)
    const detectedPhase = recentLogs ? detectPhase(habit.id, recentLogs) : null
    editForm.setFieldsValue({
      name: habit.name,
      time: habit.time ? dayjs(habit.time, 'HH:mm') : null,
      place: habit.place ?? '',
      phase: detectedPhase ?? 'auto',
    })
  }

  const handleSaveEdit = () => {
    editForm.validateFields().then(values => {
      updateHabitMutation.mutate({
        id: editingHabit!.id,
        updates: {
          name: values.name,
          time: values.time ? (values.time as Dayjs).format('HH:mm') : undefined,
          place: values.place || undefined,
        },
      })
      if (values.phase && values.phase !== 'auto') {
        upsertPhaseMutation.mutate({ habitId: editingHabit!.id, type: values.phase as Phase['type'] })
      }
    })
  }

  const openEventModal = (dateStr?: string) => {
    eventForm.resetFields()
    eventForm.setFieldsValue({ date: dayjs(dateStr ?? toDateStr(new Date()), 'YYYY-MM-DD') })
    setShowEventModal(true)
  }

  const handleSaveEvent = () => {
    eventForm.validateFields().then(values => {
      createEventMutation.mutate({
        title: values.title,
        date: (values.date as Dayjs).format('YYYY-MM-DD'),
        time: values.time ? (values.time as Dayjs).format('HH:mm') : undefined,
        place: values.place || undefined,
        notes: values.notes || undefined,
      })
    })
  }

  // ── Daily view ─────────────────────────────────────────────────────────────

  const renderDaily = () => {
    const dayEvents = eventsOnDay(start)
    return (
      <div>
        {/* Focus card — shows when a focus session is active */}
        <FocusCard habits={orderedHabits} />

        {/* Distraction button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <Button
            size="large"
            loading={distractionMutation.isPending}
            onClick={() => distractionMutation.mutate()}
            style={{
              backgroundColor: '#fff1f0',
              borderColor: '#ffa39e',
              color: '#cf1322',
              borderRadius: 20,
              fontWeight: 500,
            }}
          >
            😵 I got distracted
            {distractionCount != null && distractionCount > 0 && (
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
                <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => deleteEventMutation.mutate(ev.id)} />
              </div>
            ))}
          </div>
        )}

        {habitsLoading || logsLoading
          ? <Spin style={{ display: 'block', textAlign: 'center', paddingTop: 32 }} />
          : orderedHabits.length === 0
            ? <Text type="secondary" style={{ display: 'block', textAlign: 'center', marginTop: 32 }}>No habits yet. Add one below!</Text>
            : (
              <DndContext sensors={dndSensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={handleDragEnd}>
                <SortableContext items={orderedHabits.map(h => h.id)} strategy={verticalListSortingStrategy}>
                  {orderedHabits.map(habit => (
                    <SortableRow
                      key={habit.id}
                      habit={habit}
                      done={isCompletedOn(habit.id, start)}
                      phase={recentLogs ? detectPhase(habit.id, recentLogs) : null}
                      onComplete={() => completeMutation.mutate({ habitId: habit.id, date: new Date() })}
                      onEdit={() => openEdit(habit)}
                      onDelete={() => deleteHabitMutation.mutate(habit.id)}
                      onStartFocus={() => setFocus(habit.id)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )
        }
      </div>
    )
  }

  // ── Monthly view (with embedded week strip) ─────────────────────────────────

  const renderMonthly = () => {
    const base = new Date()
    const year = new Date(base.getFullYear(), base.getMonth() + offset, 1).getFullYear()
    const month = new Date(base.getFullYear(), base.getMonth() + offset, 1).getMonth()
    const today = new Date()

    // ── Week strip data ──────────────────────────────────────────────────────
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(currentWeekStart); d.setDate(currentWeekStart.getDate() + i); return d
    })
    const DAY_ABBREVS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    const fmtShort = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const weekLabel = weekOffset === 0
      ? 'This Week'
      : `${fmtShort(currentWeekStart)} – ${fmtShort(currentWeekEnd)}`

    // ── Month grid data ─────────────────────────────────────────────────────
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

    const DAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

    return (
      <div>
        {/* ── Week strip ─────────────────────────────────────────────────────── */}
        <div style={{
          backgroundColor: 'var(--c-surface)', borderRadius: 8, border: '1px solid var(--c-border)',
          padding: '14px 16px', marginBottom: 16,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Button icon={<LeftOutlined />} type="text" size="small" onClick={() => setWeekOffset(o => o - 1)} />
            <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>
              {weekLabel}
            </Text>
            <Button icon={<RightOutlined />} type="text" size="small" onClick={() => setWeekOffset(o => o + 1)} />
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {weekDays.map((day, i) => {
              const isToday = sameDay(day, today)
              const completedInDay = orderedHabits.filter(h => isCompletedInWeek(h.id, day))
              const dayOffset = Math.round((day.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

              return (
                <div
                  key={i}
                  onClick={() => { setViewMode('daily'); setOffset(dayOffset) }}
                  style={{
                    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
                    cursor: 'pointer', padding: '6px 4px', borderRadius: 8,
                    transition: 'background 0.15s',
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
                    fontWeight: isToday ? 700 : 400,
                    fontSize: 13, marginBottom: 8,
                  }}>
                    {day.getDate()}
                  </div>
                  {/* Stacked colored bars */}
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

        {/* ── Full month grid ─────────────────────────────────────────────────── */}
        <div style={{ backgroundColor: 'var(--c-surface)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--c-border)' }}>
          {/* Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--c-border)' }}>
            <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--c-text-3)' }}>
              <span><Badge color="#fa8c16" /> Event</span>
            </div>
            <Button size="small" icon={<PlusOutlined />} onClick={() => openEventModal()}>Add Event</Button>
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
                const dayEvs = day ? eventsOnDay(day) : []
                const completedHabits = day ? orderedHabits.filter(h => isCompletedOn(h.id, day)) : []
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
                      minHeight: 100,
                      padding: '6px 8px',
                      borderRight: di < 6 ? '1px solid var(--c-border)' : 'none',
                      backgroundColor: cellBg,
                    }}
                  >
                    {day && (
                      <>
                        {/* Date number */}
                        <div style={{ marginBottom: 4 }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 24, height: 24, borderRadius: '50%', fontSize: 13, fontWeight: isToday ? 700 : 400,
                            backgroundColor: isToday ? '#1677ff' : 'transparent',
                            color: isToday ? 'white' : isCurrentMonth ? 'var(--c-text)' : 'var(--c-text-3)',
                          }}>
                            {day.getDate()}
                          </span>
                        </div>

                        {/* Event chips */}
                        {dayEvs.map(ev => (
                          <div
                            key={ev.id}
                            onClick={() => setSelectedEvent(ev)}
                            style={{
                              backgroundColor: '#fff3e0', border: '1px solid #ffcc80',
                              borderRadius: 4, padding: '2px 6px', marginBottom: 3,
                              fontSize: 11, fontWeight: 500, color: '#e65100',
                              cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                              display: 'flex', alignItems: 'center', gap: 4,
                            }}
                          >
                            <CalendarOutlined style={{ fontSize: 10, flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {ev.time ? `${ev.time} ` : ''}{ev.title}
                            </span>
                          </div>
                        ))}

                        {/* Stacked colored bars per completed habit */}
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

        {/* ── Legend ─────────────────────────────────────────────────────────── */}
        {orderedHabits.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12, padding: '4px 0' }}>
            {orderedHabits.map(h => (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{
                  width: 10, height: 10, borderRadius: '50%',
                  backgroundColor: habitColor(h.id), flexShrink: 0,
                }} />
                <Text style={{ fontSize: 12, color: 'var(--c-text-2)' }}>{h.name}</Text>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div>
      {contextHolder}
      {/* View selector */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <Segmented
          size="large"
          value={viewMode}
          onChange={val => { setViewMode(val as ViewMode); setOffset(0) }}
          options={[
            { label: 'Daily', value: 'daily' },
            { label: 'Monthly', value: 'monthly' },
          ]}
        />
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 20 }}>
        <Button icon={<LeftOutlined />} type="text" onClick={() => setOffset(o => o - 1)} />
        <Text strong style={{ fontSize: 15, minWidth: 280, textAlign: 'center' }}>{label}</Text>
        <Button icon={<RightOutlined />} type="text" onClick={() => setOffset(o => o + 1)} />
      </div>

      {/* Content */}
      {viewMode === 'daily' && renderDaily()}
      {viewMode === 'monthly' && renderMonthly()}

      {/* Add habit */}
      <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
        <Input
          size="large"
          placeholder="Add a habit..."
          value={newHabitName}
          onChange={e => setNewHabitName(e.target.value)}
          onPressEnter={() => { if (newHabitName.trim()) createHabitMutation.mutate({ name: newHabitName.trim() }) }}
          style={{ flex: 1 }}
        />
        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          loading={createHabitMutation.isPending}
          onClick={() => { if (newHabitName.trim()) createHabitMutation.mutate({ name: newHabitName.trim() }) }}
        >
          Add Habit
        </Button>
      </div>

      {/* Edit habit modal */}
      <Modal
        title="Edit Habit"
        open={editingHabit !== null}
        onOk={handleSaveEdit}
        onCancel={() => setEditingHabit(null)}
        confirmLoading={updateHabitMutation.isPending}
        okText="Save"
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input autoFocus />
          </Form.Item>
          <Form.Item name="time" label="Time (optional)">
            <TimePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="place" label="Place (optional)">
            <Input placeholder="e.g. Gym, Kitchen…" />
          </Form.Item>
          <Form.Item name="phase" label="Phase override">
            <Select style={{ width: '100%' }}>
              <Select.Option value="auto">Auto-detect</Select.Option>
              <Select.Option value="hyperfixation">🔥 Hyperfixation</Select.Option>
              <Select.Option value="drop-off">📉 Drop-off</Select.Option>
              <Select.Option value="normal">✓ Normal</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Add event modal */}
      <Modal
        title="Add Event"
        open={showEventModal}
        onOk={handleSaveEvent}
        onCancel={() => setShowEventModal(false)}
        confirmLoading={createEventMutation.isPending}
        okText="Add Event"
        destroyOnHidden
      >
        <Form form={eventForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="title" label="Title" rules={[{ required: true, message: 'Title is required' }]}>
            <Input autoFocus placeholder="Doctor appointment, dinner…" />
          </Form.Item>
          <Form.Item name="date" label="Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="time" label="Time (optional)">
            <TimePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="place" label="Place (optional)">
            <Input placeholder="e.g. Clinic, Restaurant…" />
          </Form.Item>
          <Form.Item name="notes" label="Notes (optional)">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Event detail modal */}
      <Modal
        title={selectedEvent?.title}
        open={selectedEvent !== null}
        onCancel={() => setSelectedEvent(null)}
        footer={
          <Space>
            <Button
              danger
              onClick={() => { deleteEventMutation.mutate(selectedEvent!.id); setSelectedEvent(null) }}
            >
              Delete
            </Button>
            <Button type="primary" onClick={() => setSelectedEvent(null)}>Close</Button>
          </Space>
        }
      >
        {selectedEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <CalendarOutlined style={{ color: '#fa8c16' }} />
              <Text>{selectedEvent.date}</Text>
            </div>
            {selectedEvent.time && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <ClockCircleOutlined style={{ color: 'var(--c-text-3)' }} />
                <Text>{selectedEvent.time}</Text>
              </div>
            )}
            {selectedEvent.place && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <EnvironmentOutlined style={{ color: 'var(--c-text-3)' }} />
                <Text>{selectedEvent.place}</Text>
              </div>
            )}
            {selectedEvent.notes && (
              <div style={{ marginTop: 8, padding: 12, backgroundColor: 'var(--c-bg)', borderRadius: 6 }}>
                <Text type="secondary" style={{ whiteSpace: 'pre-wrap' }}>{selectedEvent.notes}</Text>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default HabitList
