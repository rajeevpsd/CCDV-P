// Minimal IndexedDB layer with no dependencies. If IndexedDB is unavailable (for example
// in some private browsing modes), it falls back to memory and reports persistent=false.
import type { DomainId } from '../types/content'

export type AnswerMode = 'practice' | 'mock-exam' | 'mock-coach' | 'diagnostic'

export interface AnswerRecord {
  id?: number
  questionId: string
  domainId: DomainId
  chapterId: string
  selectedOptionIds: string[]
  correct: boolean
  mode: AnswerMode
  answeredAt: string
  mockAttemptId?: string
}

export interface ChapterRecord {
  chapterId: string
  lastOpenedAt: string
  completedAt?: string
  /** Set when the whole chapter has been played in the podcast player. */
  listenedAt?: string
}

export interface BookmarkRecord {
  questionId: string
  createdAt: string
}

export interface MockResult {
  correct: number
  total: number
  byDomain: Record<string, { correct: number; total: number }>
}

export interface MockAttempt {
  id: string
  mode: 'exam' | 'coach'
  timed: boolean
  createdAt: string
  updatedAt: string
  submittedAt?: string
  status: 'active' | 'submitted'
  questionIds: string[]
  responses: Record<string, string[]>
  marked: string[]
  /** Coach mode: questions whose answer has been checked and revealed. */
  checked: string[]
  currentIndex: number
  timeLimitSec: number | null
  elapsedSec: number
  result?: MockResult
}

export interface SettingRecord {
  key: string
  value: unknown
}

export const STORES = {
  answers: { keyPath: 'id', autoIncrement: true },
  chapters: { keyPath: 'chapterId' },
  bookmarks: { keyPath: 'questionId' },
  mocks: { keyPath: 'id' },
  settings: { keyPath: 'key' },
} as const
export type StoreName = keyof typeof STORES

const DB_NAME = 'ccdvp-trainer'
const DB_VERSION = 1

export interface Db {
  persistent: boolean
  getAll<T>(store: StoreName): Promise<T[]>
  put<T>(store: StoreName, value: T): Promise<T>
  delete(store: StoreName, key: IDBValidKey): Promise<void>
  clear(store: StoreName): Promise<void>
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION)
    open.onupgradeneeded = () => {
      const db = open.result
      for (const [name, opts] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, opts)
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('IndexedDB open blocked'))
  })
}

function idbDb(db: IDBDatabase): Db {
  const tx = (store: StoreName, mode: IDBTransactionMode) => db.transaction(store, mode).objectStore(store)
  return {
    persistent: true,
    getAll: <T,>(store: StoreName) => req(tx(store, 'readonly').getAll()) as Promise<T[]>,
    async put<T>(store: StoreName, value: T) {
      const key = await req(tx(store, 'readwrite').put(value))
      if (STORES[store].keyPath === 'id' && 'autoIncrement' in STORES[store]) return { ...value, id: key } as T
      return value
    },
    delete: async (store, key) => void (await req(tx(store, 'readwrite').delete(key))),
    clear: async (store) => void (await req(tx(store, 'readwrite').clear())),
  }
}

export function memoryDb(): Db {
  const data = new Map<StoreName, Map<IDBValidKey, unknown>>()
  let seq = 0
  const s = (n: StoreName) => {
    if (!data.has(n)) data.set(n, new Map())
    return data.get(n)!
  }
  return {
    persistent: false,
    getAll: async <T,>(store: StoreName) => [...s(store).values()] as T[],
    async put<T>(store: StoreName, value: T) {
      const def = STORES[store]
      let v = value as Record<string, unknown>
      if ('autoIncrement' in def && v[def.keyPath] === undefined) v = { ...v, [def.keyPath]: ++seq }
      s(store).set(v[def.keyPath] as IDBValidKey, v)
      return v as T
    },
    delete: async (store, key) => void s(store).delete(key),
    clear: async (store) => void s(store).clear(),
  }
}

export async function openDb(): Promise<Db> {
  try {
    if (typeof indexedDB === 'undefined') return memoryDb()
    return idbDb(await openIdb())
  } catch {
    return memoryDb()
  }
}
