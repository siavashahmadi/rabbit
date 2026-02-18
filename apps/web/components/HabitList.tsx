import React, { useState, useMemo } from 'react'
import { Button, DatePicker, Form, Input, message, Modal, Select, Space, Segmented, TimePicker, Typography } from 'antd'
import { LeftOutlined, PlusOutlined, RightOutlined, CalendarOutlined, ClockCircleOutlined, DeleteOutlined, EnvironmentOutlined } from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { weekStart } from '@rabbit/shared'
import type { CalendarEvent, Habit, Phase } from '@rabbit/shared'
import { useHabitList, type ViewMode } from '../hooks/useHabitList'
import DailyView from './DailyView'
import MonthlyView from './MonthlyView'

const { Text } = Typography

const HabitList: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('daily')
  const [offset, setOffset] = useState(0)
  const [weekOffset, setWeekOffset] = useState(0)
  const [newHabitName, setNewHabitName] = useState('')
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [showEventModal, setShowEventModal] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [messageApi, contextHolder] = message.useMessage()
  const [editForm] = Form.useForm()
  const [eventForm] = Form.useForm()

  const hl = useHabitList({ viewMode, offset, weekOffset })

  // Week strip data
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(hl.currentWeekStart)
    d.setDate(hl.currentWeekStart.getDate() + i)
    return d
  }), [hl.currentWeekStart])

  const weekLabel = useMemo(() => {
    if (weekOffset === 0) return 'This Week'
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `${fmt(hl.currentWeekStart)} – ${fmt(hl.currentWeekEnd)}`
  }, [weekOffset, hl.currentWeekStart, hl.currentWeekEnd])

  const openEdit = (habit: Habit) => {
    setEditingHabit(habit)
    editForm.setFieldsValue({
      name: habit.name,
      time: habit.time ? dayjs(habit.time, 'HH:mm') : null,
      place: habit.place ?? '',
      phase: 'auto',
    })
  }

  const handleSaveEdit = () => {
    editForm.validateFields().then(values => {
      hl.updateHabit({
        id: editingHabit!.id,
        updates: {
          name: values.name,
          time: values.time ? (values.time as Dayjs).format('HH:mm') : undefined,
          place: values.place || undefined,
        },
      })
      if (values.phase && values.phase !== 'auto') {
        hl.upsertPhase({ habitId: editingHabit!.id, type: values.phase as Phase['type'] })
      }
      setEditingHabit(null)
    })
  }

  const openEventModal = (dateStr?: string) => {
    eventForm.resetFields()
    eventForm.setFieldsValue({ date: dayjs(dateStr ?? new Date().toISOString().slice(0, 10), 'YYYY-MM-DD') })
    setShowEventModal(true)
  }

  const handleSaveEvent = () => {
    eventForm.validateFields().then(values => {
      hl.createEvent({
        title: values.title,
        date: (values.date as Dayjs).format('YYYY-MM-DD'),
        time: values.time ? (values.time as Dayjs).format('HH:mm') : undefined,
        place: values.place || undefined,
        notes: values.notes || undefined,
      })
      setShowEventModal(false)
      eventForm.resetFields()
    })
  }

  // Month grid derived values
  const base = new Date()
  const monthBase = new Date(base.getFullYear(), base.getMonth() + offset, 1)

  return (
    <div>
      {contextHolder}

      {/* View selector */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <Segmented
          size="large"
          value={viewMode}
          onChange={val => { setViewMode(val as ViewMode); setOffset(0) }}
          options={[{ label: 'Daily', value: 'daily' }, { label: 'Monthly', value: 'monthly' }]}
        />
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 20 }}>
        <Button icon={<LeftOutlined />} type="text" onClick={() => setOffset(o => o - 1)} />
        <Text strong style={{ fontSize: 15, minWidth: 280, textAlign: 'center' }}>{hl.label}</Text>
        <Button icon={<RightOutlined />} type="text" onClick={() => setOffset(o => o + 1)} />
      </div>

      {/* Views */}
      {viewMode === 'daily' && (
        <DailyView
          habits={hl.orderedHabits}
          setOrderedHabits={hl.setOrderedHabits}
          habitLogs={hl.habitLogs}
          events={hl.events}
          recentLogs={hl.recentLogs}
          distractionCount={hl.distractionCount}
          distractionPending={hl.distractionPending}
          start={hl.start}
          isLoading={hl.isLoading}
          isCompletedOn={hl.isCompletedOn}
          onComplete={(habitId) => hl.completeHabit({ habitId, date: new Date() })}
          onEdit={openEdit}
          onDelete={(id) => hl.deleteHabit(id)}
          onStartFocus={(id) => hl.startFocus(id)}
          onLogDistraction={() => {
            hl.logDistraction()
            messageApi.info("Take a breath — you noticed it, that's the first step 💪")
          }}
          onDeleteEvent={(id) => hl.deleteEvent(id)}
          onReorder={(ids) => hl.reorderHabits(ids)}
        />
      )}
      {viewMode === 'monthly' && (
        <MonthlyView
          year={monthBase.getFullYear()}
          month={monthBase.getMonth()}
          habits={hl.orderedHabits}
          habitLogs={hl.habitLogs}
          events={hl.events}
          weekDays={weekDays}
          weekLabel={weekLabel}
          currentWeekStart={hl.currentWeekStart}
          currentWeekEnd={hl.currentWeekEnd}
          isCompletedInWeek={hl.isCompletedInWeek}
          onPrevWeek={() => setWeekOffset(o => o - 1)}
          onNextWeek={() => setWeekOffset(o => o + 1)}
          onWeekDayClick={(dayOffset) => { setViewMode('daily'); setOffset(dayOffset) }}
          isCompletedOn={hl.isCompletedOn}
          onEventClick={setSelectedEvent}
          onDeleteEvent={(id) => hl.deleteEvent(id)}
          onOpenEventModal={openEventModal}
        />
      )}

      {/* Add habit */}
      <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
        <Input
          size="large"
          placeholder="Add a habit..."
          value={newHabitName}
          onChange={e => setNewHabitName(e.target.value)}
          onPressEnter={() => { if (newHabitName.trim()) { hl.createHabit({ name: newHabitName.trim() }); setNewHabitName('') } }}
          style={{ flex: 1 }}
        />
        <Button
          type="primary" size="large" icon={<PlusOutlined />}
          loading={hl.createHabitPending}
          onClick={() => { if (newHabitName.trim()) { hl.createHabit({ name: newHabitName.trim() }); setNewHabitName('') } }}
        >
          Add Habit
        </Button>
      </div>

      {/* Edit habit modal */}
      <Modal
        title="Edit Habit" open={editingHabit !== null}
        onOk={handleSaveEdit} onCancel={() => setEditingHabit(null)}
        confirmLoading={hl.updateHabitPending} okText="Save" destroyOnHidden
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
        title="Add Event" open={showEventModal}
        onOk={handleSaveEvent} onCancel={() => setShowEventModal(false)}
        confirmLoading={hl.createEventPending} okText="Add Event" destroyOnHidden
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
        title={selectedEvent?.title} open={selectedEvent !== null}
        onCancel={() => setSelectedEvent(null)}
        footer={
          <Space>
            <Button danger onClick={() => { hl.deleteEvent(selectedEvent!.id); setSelectedEvent(null) }}>Delete</Button>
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
