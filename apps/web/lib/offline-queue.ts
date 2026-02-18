import { api } from './api'

interface QueuedMutation {
  id: string
  type: 'completeHabit' | 'logDistraction'
  payload: unknown
  queuedAt: number
}

const DB_NAME = 'rabbit-offline'
const DB_VERSION = 1
const STORE = 'queue'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function dbPut(db: IDBDatabase, item: QueuedMutation): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).put(item)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

function dbGetAll(db: IDBDatabase): Promise<QueuedMutation[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result as QueuedMutation[])
    req.onerror = () => reject(req.error)
  })
}

function dbDelete(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const req = tx.objectStore(STORE).delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function enqueue(
  mutation: Omit<QueuedMutation, 'id'>,
): Promise<void> {
  const db = await openDb()
  const item: QueuedMutation = {
    ...mutation,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  }
  await dbPut(db, item)
}

export async function flushQueue(): Promise<void> {
  // Check auth before flushing — JWT may have expired during offline period
  const { supabase } = await import('./supabase')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return

  const db = await openDb()
  const all = await dbGetAll(db)

  for (const item of all) {
    try {
      if (item.type === 'completeHabit') {
        const p = item.payload as { habitId: string; completedAt: string }
        await api.habitLogs.create({
          habitId: p.habitId,
          completedAt: new Date(p.completedAt),
        })
      } else if (item.type === 'logDistraction') {
        const p = item.payload as { note?: string }
        await api.distractionLogs.create(p.note)
      }
      await dbDelete(db, item.id)
    } catch {
      // Leave failed items — retry on next flush
    }
  }
}
