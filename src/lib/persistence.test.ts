// Persistence against a real IndexedDB implementation (fake-indexeddb), so the
// same code path the browser uses is exercised: write, reopen, read back, clear.
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { openDb, type AnswerRecord, type ChapterRecord, type MockAttempt, type SettingRecord } from './db.ts'

describe('IndexedDB persistence', () => {
  it('opens a persistent store and keeps data across reopen', async () => {
    const db = await openDb()
    expect(db.persistent).toBe(true)
    const a = await db.put<Omit<AnswerRecord, 'id'>>('answers', { questionId: 'Q-D1-0001', domainId: 'D1', chapterId: 'D1-C01', selectedOptionIds: ['C'], correct: true, mode: 'practice', answeredAt: '2026-12-08T10:00:00.000Z' })
    expect((a as AnswerRecord).id).toBeTypeOf('number')
    await db.put<ChapterRecord>('chapters', { chapterId: 'D1-C01', lastOpenedAt: '2026-12-08T10:00:00.000Z', completedAt: '2026-12-08T10:30:00.000Z' })
    await db.put('bookmarks', { questionId: 'Q-D2-0003', createdAt: '2026-12-08T10:00:00.000Z' })
    await db.put<SettingRecord>('settings', { key: 'studyPlan', value: { length: 14, startDate: '2026-12-08', done: [1] } })
    const mock = { id: 'm1', createdAt: '2026-12-08T11:00:00.000Z', updatedAt: '2026-12-08T11:00:00.000Z', status: 'in-progress', questionIds: ['Q-D1-0001'], responses: {} } as unknown as MockAttempt
    await db.put('mocks', mock)

    const again = await openDb()
    expect(await again.getAll<AnswerRecord>('answers')).toHaveLength(1)
    expect((await again.getAll<ChapterRecord>('chapters'))[0].completedAt).toBe('2026-12-08T10:30:00.000Z')
    expect(await again.getAll('bookmarks')).toHaveLength(1)
    expect((await again.getAll<SettingRecord>('settings'))[0].value).toEqual({ length: 14, startDate: '2026-12-08', done: [1] })
    expect((await again.getAll<MockAttempt>('mocks'))[0].status).toBe('in-progress')

    // An in-progress mock can be updated in place (resume) and then removed.
    await again.put('mocks', { ...mock, responses: { 'Q-D1-0001': ['C'] } })
    expect((await again.getAll<MockAttempt>('mocks'))[0].responses).toEqual({ 'Q-D1-0001': ['C'] })
    await again.delete('mocks', 'm1')
    expect(await again.getAll('mocks')).toHaveLength(0)

    for (const s of ['answers', 'chapters', 'bookmarks', 'settings'] as const) await again.clear(s)
    expect(await (await openDb()).getAll('answers')).toHaveLength(0)
  })
})
