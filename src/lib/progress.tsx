import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { openDb, STORES, type AnswerRecord, type BookmarkRecord, type ChapterRecord, type Db, type MockAttempt, type SettingRecord, type StoreName } from './db.ts'
import { mergeAnswers, type FocusReport, type ProgressExport } from './exchange.ts'

export interface ProgressState {
  ready: boolean
  persistent: boolean
  answers: AnswerRecord[]
  chapters: Record<string, ChapterRecord>
  bookmarks: Set<string>
  mocks: MockAttempt[]
  settings: Record<string, unknown>
}

interface ProgressApi extends ProgressState {
  recordAnswer(a: Omit<AnswerRecord, 'id' | 'answeredAt'>): Promise<void>
  openChapter(chapterId: string): Promise<void>
  setChapterComplete(chapterId: string, complete: boolean): Promise<void>
  markListened(chapterId: string): Promise<void>
  toggleBookmark(questionId: string): Promise<void>
  saveMock(m: MockAttempt): Promise<void>
  deleteMock(id: string): Promise<void>
  setSetting(key: string, value: unknown): Promise<void>
  importData(data: ProgressExport, mode: 'merge' | 'replace'): Promise<void>
  resetAll(): Promise<void>
}

const empty: ProgressState = { ready: false, persistent: false, answers: [], chapters: {}, bookmarks: new Set(), mocks: [], settings: {} }
const Ctx = createContext<ProgressApi | null>(null)

const now = () => new Date().toISOString()

export function ProgressProvider({ children, db: injected }: { children: ReactNode; db?: Db }) {
  const [state, setStateRaw] = useState<ProgressState>(empty)
  const dbRef = useRef<Db | null>(null)
  // Mirror of the latest state so actions can compute the record they persist.
  const stateRef = useRef<ProgressState>(empty)
  const setState = useCallback((fn: (s: ProgressState) => ProgressState) => {
    stateRef.current = fn(stateRef.current)
    setStateRaw(stateRef.current)
  }, [])

  const load = useCallback(async (db: Db) => {
    const [answers, chapters, bookmarks, mocks, settings] = await Promise.all([
      db.getAll<AnswerRecord>('answers'),
      db.getAll<ChapterRecord>('chapters'),
      db.getAll<BookmarkRecord>('bookmarks'),
      db.getAll<MockAttempt>('mocks'),
      db.getAll<SettingRecord>('settings'),
    ])
    setState(() => ({
      ready: true,
      persistent: db.persistent,
      answers: answers.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt)),
      chapters: Object.fromEntries(chapters.map((c) => [c.chapterId, c])),
      bookmarks: new Set(bookmarks.map((b) => b.questionId)),
      mocks: mocks.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    }))
  }, [setState])

  useEffect(() => {
    let live = true
    ;(async () => {
      const db = injected ?? (await openDb())
      if (!live) return
      dbRef.current = db
      await load(db)
    })()
    return () => {
      live = false
    }
  }, [injected, load])

  const db = () => {
    if (!dbRef.current) throw new Error('Progress store is not ready')
    return dbRef.current
  }

  const recordAnswer = useCallback(async (a: Omit<AnswerRecord, 'id' | 'answeredAt'>) => {
    const saved = await db().put<AnswerRecord>('answers', { ...a, answeredAt: now() })
    setState((s) => ({ ...s, answers: [...s.answers, saved] }))
  }, [setState])

  const openChapter = useCallback(async (chapterId: string) => {
    const rec: ChapterRecord = { ...stateRef.current.chapters[chapterId], chapterId, lastOpenedAt: now() }
    setState((s) => ({ ...s, chapters: { ...s.chapters, [chapterId]: rec } }))
    await db().put('chapters', rec)
  }, [setState])

  const setChapterComplete = useCallback(async (chapterId: string, complete: boolean) => {
    const prev = stateRef.current.chapters[chapterId] ?? { chapterId, lastOpenedAt: now() }
    const rec: ChapterRecord = { ...prev, completedAt: complete ? now() : undefined }
    setState((s) => ({ ...s, chapters: { ...s.chapters, [chapterId]: rec } }))
    await db().put('chapters', rec)
  }, [setState])

  const markListened = useCallback(async (chapterId: string) => {
    const prev = stateRef.current.chapters[chapterId] ?? { chapterId, lastOpenedAt: now() }
    const rec: ChapterRecord = { ...prev, listenedAt: now() }
    setState((s) => ({ ...s, chapters: { ...s.chapters, [chapterId]: rec } }))
    await db().put('chapters', rec)
  }, [setState])

  const toggleBookmark = useCallback(async (questionId: string) => {
    const add = !stateRef.current.bookmarks.has(questionId)
    setState((s) => {
      const next = new Set(s.bookmarks)
      if (add) next.add(questionId)
      else next.delete(questionId)
      return { ...s, bookmarks: next }
    })
    if (add) await db().put<BookmarkRecord>('bookmarks', { questionId, createdAt: now() })
    else await db().delete('bookmarks', questionId)
  }, [setState])

  const saveMock = useCallback(async (m: MockAttempt) => {
    const rec = { ...m, updatedAt: now() }
    await db().put('mocks', rec)
    setState((s) => ({ ...s, mocks: [rec, ...s.mocks.filter((x) => x.id !== m.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }))
  }, [setState])

  const deleteMock = useCallback(async (id: string) => {
    await db().delete('mocks', id)
    setState((s) => ({ ...s, mocks: s.mocks.filter((x) => x.id !== id) }))
  }, [setState])

  const setSetting = useCallback(async (key: string, value: unknown) => {
    await db().put<SettingRecord>('settings', { key, value })
    setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } }))
  }, [setState])

  const importData = useCallback(async (data: ProgressExport, mode: 'merge' | 'replace') => {
    const d = db()
    const cur = stateRef.current
    if (mode === 'replace') for (const s of Object.keys(STORES) as StoreName[]) await d.clear(s)
    const answers = mode === 'replace' ? data.attempts : mergeAnswers(cur.answers, data.attempts)
    for (const a of answers) await d.put('answers', a)
    for (const c of data.chapterProgress ?? []) {
      const prev = mode === 'merge' ? cur.chapters[c.chapterId] : undefined
      await d.put<ChapterRecord>('chapters', {
        chapterId: c.chapterId,
        lastOpenedAt: [prev?.lastOpenedAt, c.lastOpenedAt].filter(Boolean).sort().pop()!,
        ...((c.completedAt ?? prev?.completedAt) ? { completedAt: c.completedAt ?? prev?.completedAt } : {}),
        ...((c.listenedAt ?? prev?.listenedAt) ? { listenedAt: c.listenedAt ?? prev?.listenedAt } : {}),
      })
    }
    for (const b of data.bookmarks ?? []) await d.put<BookmarkRecord>('bookmarks', { questionId: b, createdAt: now() })
    const haveMock = new Set(mode === 'merge' ? cur.mocks.map((m) => m.id) : [])
    for (const m of data.mockAttempts ?? []) if (!haveMock.has(m.id)) await d.put('mocks', m)
    const s = data.settings ?? {}
    for (const [k, v] of Object.entries(s)) if (mode === 'replace' || cur.settings[k] === undefined) await d.put<SettingRecord>('settings', { key: k, value: v })
    const existingReports = (mode === 'merge' && Array.isArray(cur.settings.focusReports) ? cur.settings.focusReports : []) as FocusReport[]
    const ids = new Set(existingReports.map((r) => r.id))
    const reports = [...existingReports, ...(data.focusReports ?? []).filter((r) => !ids.has(r.id))]
    if (reports.length) await d.put<SettingRecord>('settings', { key: 'focusReports', value: reports })
    await load(d)
  }, [load])

  const resetAll = useCallback(async () => {
    const d = db()
    for (const s of Object.keys(STORES) as StoreName[]) await d.clear(s)
    await load(d)
  }, [load])

  const api = useMemo<ProgressApi>(
    () => ({ ...state, recordAnswer, openChapter, setChapterComplete, markListened, toggleBookmark, saveMock, deleteMock, setSetting, importData, resetAll }),
    [state, recordAnswer, openChapter, setChapterComplete, markListened, toggleBookmark, saveMock, deleteMock, setSetting, importData, resetAll],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useProgress(): ProgressApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProgress must be used inside ProgressProvider')
  return v
}
