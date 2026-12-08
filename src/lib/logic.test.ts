import { describe, expect, it } from 'vitest'
import { questions } from '../data/questionBank.ts'
import { domains } from '../data/meta.ts'
import { allocateByWeight } from '../data/mockBlueprint.ts'
import { assembleForm, formatClock, scoreAttempt } from './mock.ts'
import { isAnswerCorrect, correctIds } from './grading.ts'
import { bandFor, domainReadiness, studyStreak, weightedReadiness, daysUntil, MIN_EVIDENCE } from './stats.ts'
import { filterQuestions } from './practice.ts'
import { rng, shuffle } from './random.ts'
import { memoryDb, type AnswerRecord } from './db.ts'

const byId = (id: string) => questions.find((q) => q.id === id)
const ans = (questionId: string, correct: boolean, answeredAt = '2026-12-01T10:00:00Z'): AnswerRecord => {
  const q = byId(questionId)!
  return { questionId, domainId: q.domainId, chapterId: q.chapterId, selectedOptionIds: [], correct, mode: 'practice', answeredAt }
}

describe('grading', () => {
  it('is all-or-nothing for multiple-response questions', () => {
    const multi = questions.find((q) => q.type === 'multiple')!
    const right = correctIds(multi)
    const wrong = multi.options.find((o) => !o.isCorrect)!.id
    expect(isAnswerCorrect(multi, right)).toBe(true)
    expect(isAnswerCorrect(multi, [right[0]])).toBe(false)
    expect(isAnswerCorrect(multi, [right[0], wrong])).toBe(false)
    expect(isAnswerCorrect(multi, [])).toBe(false)
  })
})

describe('mock exam assembly', () => {
  const allocation = allocateByWeight(domains, 70)

  it('follows the blueprint allocation exactly, with no duplicates', () => {
    const plan = assembleForm(questions, allocation, new Set(), rng(1))
    expect(plan.questionIds).toHaveLength(70)
    expect(new Set(plan.questionIds).size).toBe(70)
    const counts: Record<string, number> = {}
    for (const id of plan.questionIds) counts[byId(id)!.domainId] = (counts[byId(id)!.domainId] ?? 0) + 1
    expect(counts).toEqual(allocation)
    expect(plan.shortfall).toEqual({})
    for (const id of plan.questionIds) expect(byId(id)!.mockEligible).toBe(true)
  })

  it('prefers questions not used in earlier mocks', () => {
    const first = assembleForm(questions, allocation, new Set(), rng(2))
    const second = assembleForm(questions, allocation, new Set(first.questionIds), rng(3))
    const overlap = second.questionIds.filter((id) => first.questionIds.includes(id))
    // Every domain's pool is larger than its allocation, but some (D6, D8) are less than double it.
    const minOverlap = domains.reduce((s, d) => s + Math.max(0, 2 * allocation[d.id] - questions.filter((q) => q.domainId === d.id && q.mockEligible).length), 0)
    expect(overlap.length).toBe(minOverlap)
    expect(Object.values(second.reused).reduce((a, b) => a + (b ?? 0), 0)).toBe(minOverlap)
  })

  it('scores unanswered questions as incorrect and totals by domain', () => {
    const plan = assembleForm(questions, allocation, new Set(), rng(4))
    const responses = Object.fromEntries(plan.questionIds.slice(0, 10).map((id) => [id, correctIds(byId(id)!)]))
    const r = scoreAttempt({ questionIds: plan.questionIds, responses }, byId)
    expect(r.correct).toBe(10)
    expect(r.total).toBe(70)
    expect(Object.values(r.byDomain).reduce((s, d) => s + d.total, 0)).toBe(70)
  })

  it('formats the clock', () => {
    expect(formatClock(7200)).toBe('2:00:00')
    expect(formatClock(599)).toBe('9:59')
    expect(formatClock(-5)).toBe('0:00')
  })
})

describe('readiness', () => {
  it('needs enough evidence before giving a band', () => {
    expect(bandFor(null, 0)).toBe('NOT STARTED')
    expect(bandFor(100, MIN_EVIDENCE - 1)).toBe('LOW EVIDENCE')
    expect(bandFor(75, MIN_EVIDENCE)).toBe('READY')
    expect(bandFor(74.9, MIN_EVIDENCE)).toBe('REVIEW')
    expect(bandFor(70, MIN_EVIDENCE)).toBe('REVIEW')
    expect(bandFor(69.9, MIN_EVIDENCE)).toBe('REPAIR')
  })

  it('uses only the most recent answers in a domain', () => {
    const d1 = questions.filter((q) => q.domainId === 'D1')
    const old = Array.from({ length: 30 }, (_, i) => ans(d1[i % d1.length].id, false))
    const recent = Array.from({ length: 30 }, (_, i) => ans(d1[i % d1.length].id, true))
    const r = domainReadiness([...old, ...recent], 'D1')
    expect(r.accuracy).toBe(100)
    expect(r.attempts).toBe(60)
    expect(r.band).toBe('READY')
  })

  it('withholds the weighted figure until every domain has evidence', () => {
    const rows = domains.map((d) => domainReadiness([], d.id))
    expect(weightedReadiness(rows, Object.fromEntries(domains.map((d) => [d.id, d.weightPercent])))).toBeNull()
  })

  it('counts a streak of consecutive days', () => {
    const today = new Date(2026, 11, 8, 12)
    const day = (n: number) => new Date(2026, 11, 8 - n, 9).toISOString()
    expect(studyStreak([day(0), day(1), day(2), day(4)], today)).toBe(3)
    expect(studyStreak([day(1), day(2)], today)).toBe(2)
    expect(studyStreak([day(2)], today)).toBe(0)
    expect(daysUntil('2026-12-18', today)).toBe(10)
  })
})

describe('practice filters', () => {
  it('selects new, incorrect and bookmarked questions from recorded answers', () => {
    const [a, b, c] = questions
    const answers = [ans(a.id, false), ans(b.id, false), ans(b.id, true)]
    const base = { domains: [], chapterId: null, difficulties: [] }
    const incorrect = filterQuestions(questions, { ...base, source: 'incorrect' }, answers, new Set())
    expect(incorrect.map((q) => q.id)).toEqual([a.id])
    const fresh = filterQuestions(questions, { ...base, source: 'new' }, answers, new Set())
    expect(fresh).toHaveLength(questions.length - 2)
    expect(filterQuestions(questions, { ...base, source: 'bookmarked' }, answers, new Set([c.id])).map((q) => q.id)).toEqual([c.id])
  })
})

describe('storage fallback', () => {
  it('stores and returns records in memory when IndexedDB is unavailable', async () => {
    const db = memoryDb()
    const saved = await db.put<AnswerRecord>('answers', ans(questions[0].id, true))
    expect(saved.id).toBe(1)
    await db.put('bookmarks', { questionId: 'Q-D1-0001', createdAt: 'x' })
    await db.delete('bookmarks', 'Q-D1-0001')
    expect(await db.getAll('bookmarks')).toEqual([])
    expect(await db.getAll('answers')).toHaveLength(1)
  })
})

describe('random', () => {
  it('is reproducible from a seed', () => {
    expect(shuffle([1, 2, 3, 4, 5], rng(9))).toEqual(shuffle([1, 2, 3, 4, 5], rng(9)))
  })
})
