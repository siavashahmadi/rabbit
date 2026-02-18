import React, { useMemo, useState } from 'react'
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuthStore } from '../stores/auth'
import type { Habit, HabitLog } from '@rabbit/shared'

type ViewMode = 'daily' | 'weekly' | 'monthly'

// --- Palette ---
const C = {
  primary: '#1677ff',
  primaryLight: '#e6f0ff',
  bg: '#f5f7fa',
  white: '#ffffff',
  text: '#141414',
  textSecondary: '#8c8c8c',
  border: '#e8e8e8',
  success: '#52c41a',
  danger: '#ff4d4f',
  dangerLight: '#fff1f0',
}

// --- Date helpers ---

function startOfDay(d: Date): Date {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

function endOfDay(d: Date): Date {
  const r = new Date(d)
  r.setHours(23, 59, 59, 999)
  return r
}

function getWeekStart(d: Date): Date {
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const r = new Date(d)
  r.setDate(d.getDate() + diff)
  r.setHours(0, 0, 0, 0)
  return r
}

function getDateRange(mode: ViewMode, offset: number): { start: Date; end: Date; label: string } {
  const base = new Date()

  if (mode === 'daily') {
    const d = new Date(base)
    d.setDate(base.getDate() + offset)
    const label = d.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    return { start: startOfDay(d), end: endOfDay(d), label }
  }

  if (mode === 'weekly') {
    const weekBase = new Date(base)
    weekBase.setDate(base.getDate() + offset * 7)
    const wStart = getWeekStart(weekBase)
    const wEnd = new Date(wStart)
    wEnd.setDate(wStart.getDate() + 6)
    wEnd.setHours(23, 59, 59, 999)
    const fmt: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
    const label = `${wStart.toLocaleDateString('en-US', fmt)} – ${wEnd.toLocaleDateString('en-US', fmt)}`
    return { start: wStart, end: wEnd, label }
  }

  const monthBase = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const mStart = new Date(monthBase.getFullYear(), monthBase.getMonth(), 1)
  const mEnd = new Date(monthBase.getFullYear(), monthBase.getMonth() + 1, 0, 23, 59, 59, 999)
  const label = mStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return { start: mStart, end: mEnd, label }
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

// --- Styles ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerBrand: { fontSize: 20, fontWeight: '700', color: C.primary },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerEmail: { fontSize: 12, color: C.textSecondary, maxWidth: 160 },
  signOutBtn: { padding: 4 },
  content: { flex: 1, padding: 16 },
  viewTabs: {
    flexDirection: 'row',
    backgroundColor: C.white,
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  viewTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewTabActive: { backgroundColor: C.primary },
  viewTabText: { fontSize: 14, fontWeight: '500', color: C.textSecondary },
  viewTabTextActive: { color: C.white },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  navBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: C.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  navLabel: { fontSize: 15, fontWeight: '600', color: C.text, flex: 1, textAlign: 'center' },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.border,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: C.success, borderColor: C.success },
  habitName: { flex: 1, fontSize: 16, color: C.text },
  habitNameDone: { color: C.textSecondary, textDecorationLine: 'line-through' },
  habitActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { padding: 6, borderRadius: 6 },
  emptyText: {
    textAlign: 'center',
    color: C.textSecondary,
    fontSize: 15,
    marginTop: 32,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
  },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    backgroundColor: C.white,
    color: C.text,
  },
  addBtn: {
    backgroundColor: C.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: C.white, fontWeight: '600', fontSize: 15 },
  // Weekly grid
  weekGrid: { backgroundColor: C.white, borderRadius: 12, overflow: 'hidden' },
  weekHeaderRow: { flexDirection: 'row', backgroundColor: '#fafafa', borderBottomWidth: 1, borderBottomColor: C.border },
  weekHeaderHabit: { width: 120, padding: 10 },
  weekHeaderDay: { width: 44, alignItems: 'center', padding: 10 },
  weekHeaderDayText: { fontSize: 11, color: C.textSecondary, fontWeight: '600' },
  weekHeaderDateText: { fontSize: 13, fontWeight: '700', color: C.text },
  weekRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.border, alignItems: 'center' },
  weekHabitName: { width: 120, padding: 10, fontSize: 13, color: C.text, fontWeight: '500' },
  weekCell: { width: 44, alignItems: 'center', justifyContent: 'center', height: 44 },
  // Monthly grid
  monthGrid: { backgroundColor: C.white, borderRadius: 12, padding: 12 },
  monthDayHeaders: { flexDirection: 'row', marginBottom: 4 },
  monthDayHeader: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  monthDayHeaderText: { fontSize: 11, fontWeight: '600', color: C.textSecondary },
  monthWeekRow: { flexDirection: 'row', marginBottom: 2 },
  monthDayCell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 4, borderRadius: 6 },
  monthDayNum: { fontSize: 12, color: C.text, fontWeight: '500' },
  monthDayNumFaded: { color: C.border },
  monthDots: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, justifyContent: 'center', marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.primary },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 16 },
  modalInput: {
    borderWidth: 1,
    borderColor: C.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: C.text,
    marginBottom: 16,
  },
  modalBtns: { flexDirection: 'row', gap: 8 },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: C.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalSaveBtnText: { color: C.white, fontWeight: '600', fontSize: 15 },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalCancelBtnText: { color: C.textSecondary, fontWeight: '600', fontSize: 15 },
})

// --- Component ---

const HabitList: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('daily')
  const [offset, setOffset] = useState(0)
  const [newHabitName, setNewHabitName] = useState('')
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [editName, setEditName] = useState('')
  const queryClient = useQueryClient()
  const { user, signOut } = useAuthStore()

  const { start, end, label } = useMemo(() => getDateRange(viewMode, offset), [viewMode, offset])

  const { data: habits, isLoading: habitsLoading } = useQuery<Habit[]>({
    queryKey: ['habits'],
    queryFn: api.habits.getAll,
  })

  const { data: habitLogs, isLoading: logsLoading } = useQuery<HabitLog[]>({
    queryKey: ['habitLogs', start.toISOString(), end.toISOString()],
    queryFn: () => api.habitLogs.getByDateRange(start, end),
  })

  const createHabitMutation = useMutation({
    mutationFn: (name: string) => api.habits.create({ name, description: '' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] })
      setNewHabitName('')
    },
  })

  const deleteHabitMutation = useMutation({
    mutationFn: (id: string) => api.habits.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['habits'] }),
  })

  const updateHabitMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Habit> }) =>
      api.habits.update(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] })
      setEditingHabit(null)
    },
  })

  const completeMutation = useMutation({
    mutationFn: ({ habitId, date }: { habitId: string; date: Date }) =>
      api.habitLogs.create({ habitId, completedAt: date }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['habitLogs', start.toISOString(), end.toISOString()] }),
  })

  const isCompletedOnDay = (habitId: string, day: Date): boolean =>
    (habitLogs ?? []).some(
      log => log.habitId === habitId && isSameDay(new Date(log.completedAt), day),
    )

  const handleAddHabit = () => {
    if (newHabitName.trim()) createHabitMutation.mutate(newHabitName.trim())
  }

  // --- Daily View ---
  const renderDaily = () => {
    if (habitsLoading || logsLoading) {
      return <ActivityIndicator color={C.primary} style={{ marginTop: 32 }} />
    }
    if (!habits || habits.length === 0) {
      return <Text style={styles.emptyText}>No habits yet. Add one below!</Text>
    }
    return (
      <FlatList
        data={habits}
        keyExtractor={h => h.id}
        renderItem={({ item }) => {
          const done = isCompletedOnDay(item.id, start)
          return (
            <View style={styles.habitRow}>
              <TouchableOpacity
                style={[styles.checkbox, done && styles.checkboxDone]}
                onPress={() => {
                  if (!done) completeMutation.mutate({ habitId: item.id, date: start })
                }}
                activeOpacity={0.7}
              >
                {done && <Ionicons name="checkmark" size={14} color="white" />}
              </TouchableOpacity>
              <Text style={[styles.habitName, done && styles.habitNameDone]}>
                {item.name}
              </Text>
              <View style={styles.habitActions}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => { setEditingHabit(item); setEditName(item.name) }}
                >
                  <Ionicons name="pencil-outline" size={18} color={C.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => deleteHabitMutation.mutate(item.id)}
                >
                  <Ionicons name="trash-outline" size={18} color={C.danger} />
                </TouchableOpacity>
              </View>
            </View>
          )
        }}
        scrollEnabled={false}
      />
    )
  }

  // --- Weekly View ---
  const renderWeekly = () => {
    const weekBase = new Date()
    weekBase.setDate(weekBase.getDate() + offset * 7)
    const wStart = getWeekStart(weekBase)
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(wStart)
      d.setDate(wStart.getDate() + i)
      return d
    })
    const dayAbbrevs = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.weekGrid}>
          {/* Header */}
          <View style={styles.weekHeaderRow}>
            <View style={styles.weekHeaderHabit} />
            {days.map((d, i) => (
              <View key={i} style={styles.weekHeaderDay}>
                <Text style={styles.weekHeaderDayText}>{dayAbbrevs[i]}</Text>
                <Text style={styles.weekHeaderDateText}>{d.getDate()}</Text>
              </View>
            ))}
          </View>
          {/* Rows */}
          {(habits ?? []).map(habit => (
            <View key={habit.id} style={styles.weekRow}>
              <Text style={styles.weekHabitName} numberOfLines={2}>{habit.name}</Text>
              {days.map((d, i) => {
                const done = isCompletedOnDay(habit.id, d)
                return (
                  <TouchableOpacity
                    key={i}
                    style={styles.weekCell}
                    onPress={() => {
                      if (!done) completeMutation.mutate({ habitId: habit.id, date: d })
                    }}
                  >
                    {done ? (
                      <Ionicons name="checkmark-circle" size={22} color={C.success} />
                    ) : (
                      <Text style={{ color: C.border, fontSize: 18 }}>–</Text>
                    )}
                  </TouchableOpacity>
                )
              })}
            </View>
          ))}
          {(!habits || habits.length === 0) && (
            <Text style={[styles.emptyText, { padding: 16 }]}>No habits yet.</Text>
          )}
        </View>
      </ScrollView>
    )
  }

  // --- Monthly View ---
  const renderMonthly = () => {
    const year = new Date().getFullYear()
    const month = new Date().getMonth() + offset
    const normalized = new Date(year, month, 1)
    const y = normalized.getFullYear()
    const m = normalized.getMonth()
    const totalDays = getDaysInMonth(y, m)
    const firstDayOfWeek = new Date(y, m, 1).getDay() // 0=Sun
    // Adjust: we want Monday first (0=Mon..6=Sun)
    const startPad = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1

    const cells: (Date | null)[] = [
      ...Array(startPad).fill(null),
      ...Array.from({ length: totalDays }, (_, i) => new Date(y, m, i + 1)),
    ]
    // pad to complete last row
    while (cells.length % 7 !== 0) cells.push(null)

    const weeks: (Date | null)[][] = []
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7))
    }

    return (
      <View style={styles.monthGrid}>
        <View style={styles.monthDayHeaders}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <View key={i} style={styles.monthDayHeader}>
              <Text style={styles.monthDayHeaderText}>{d}</Text>
            </View>
          ))}
        </View>
        {weeks.map((week, wi) => (
          <View key={wi} style={styles.monthWeekRow}>
            {week.map((day, di) => {
              if (!day) {
                return <View key={di} style={styles.monthDayCell} />
              }
              const completedHabits = (habits ?? []).filter(h => isCompletedOnDay(h.id, day))
              return (
                <View key={di} style={styles.monthDayCell}>
                  <Text style={styles.monthDayNum}>{day.getDate()}</Text>
                  {completedHabits.length > 0 && (
                    <View style={styles.monthDots}>
                      {completedHabits.slice(0, 3).map(h => (
                        <View key={h.id} style={styles.dot} />
                      ))}
                      {completedHabits.length > 3 && (
                        <View style={styles.dot} />
                      )}
                    </View>
                  )}
                </View>
              )
            })}
          </View>
        ))}
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerBrand}>Rabbit</Text>
        <View style={styles.headerRight}>
          <Text style={styles.headerEmail} numberOfLines={1}>{user?.email}</Text>
          <TouchableOpacity style={styles.signOutBtn} onPress={() => signOut()}>
            <Ionicons name="log-out-outline" size={22} color={C.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* View tabs */}
        <View style={styles.viewTabs}>
          {(['daily', 'weekly', 'monthly'] as ViewMode[]).map(mode => (
            <TouchableOpacity
              key={mode}
              style={[styles.viewTab, viewMode === mode && styles.viewTabActive]}
              onPress={() => { setViewMode(mode); setOffset(0) }}
            >
              <Text style={[styles.viewTabText, viewMode === mode && styles.viewTabTextActive]}>
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Navigation row */}
        <View style={styles.navRow}>
          <TouchableOpacity style={styles.navBtn} onPress={() => setOffset(o => o - 1)}>
            <Ionicons name="chevron-back" size={20} color={C.text} />
          </TouchableOpacity>
          <Text style={styles.navLabel}>{label}</Text>
          <TouchableOpacity style={styles.navBtn} onPress={() => setOffset(o => o + 1)}>
            <Ionicons name="chevron-forward" size={20} color={C.text} />
          </TouchableOpacity>
        </View>

        {/* Content */}
        {viewMode === 'daily' && renderDaily()}
        {viewMode === 'weekly' && renderWeekly()}
        {viewMode === 'monthly' && renderMonthly()}

        {/* Add habit */}
        <View style={styles.addRow}>
          <TextInput
            style={styles.addInput}
            placeholder="Add a habit..."
            placeholderTextColor="#bfbfbf"
            value={newHabitName}
            onChangeText={setNewHabitName}
            onSubmitEditing={handleAddHabit}
            returnKeyType="done"
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAddHabit}>
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Edit modal */}
      <Modal
        visible={editingHabit !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingHabit(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Edit Habit</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Habit name"
              autoFocus
              onSubmitEditing={() => {
                if (editingHabit && editName.trim()) {
                  updateHabitMutation.mutate({ id: editingHabit.id, updates: { name: editName } })
                }
              }}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={() => {
                  if (editingHabit && editName.trim()) {
                    updateHabitMutation.mutate({ id: editingHabit.id, updates: { name: editName } })
                  }
                }}
              >
                <Text style={styles.modalSaveBtnText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditingHabit(null)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

export default HabitList
