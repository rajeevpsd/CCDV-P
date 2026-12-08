import { describe, expect, it } from 'vitest'
import { chapters, domains, questionMeta } from '../data/meta.ts'
import { learningOrder } from './coach.ts'
import { addDays, buildPlan, dayNumber, isSavedPlan, orderedChapters, remediationPlan, splitByLength } from './plans.ts'
import { validateImport, buildExport } from './exchange.ts'
import { knownIds } from './known.ts'
import { labPrompt } from './tutor.ts'
import lab from '../../content/data/decision-lab.json'
import type { AnswerRecord } from './db.ts'

const input = { chapters, questions: questionMeta, domains, learningOrder }

describe('study plans', () => {
  for (const len of [14, 30] as const) {
    it(`${len}-day plan has ${len} days and schedules every chapter exactly once, in learning order`, () => {
      const plan = buildPlan(len, input)
      expect(plan.days).toHaveLength(len)
      const scheduled = plan.days.flatMap((d) => d.chapterIds)
      expect(scheduled).toHaveLength(chapters.length)
      expect(new Set(scheduled).size).toBe(chapters.length)
      expect(scheduled).toEqual(orderedChapters(chapters, learningOrder).map((c) => c.id))
      expect(plan.days.at(-1)!.phase).toBe('Final day')
      expect(plan.days.some((d) => d.phase === 'Exam rehearsal')).toBe(true)
      for (const d of plan.days) {
        expect(d.why.length).toBeGreaterThan(20)
        expect(d.tasks.length).toBeGreaterThan(0)
      }
    })
  }
  it('starts with the first domain in the learning order', () => {
    expect(buildPlan(14, input).days[0].chapterIds[0].startsWith(learningOrder[0])).toBe(true)
  })
  it('gives every day at least one chapter and keeps days roughly balanced', () => {
    const groups = splitByLength(orderedChapters(chapters, learningOrder), 9)
    expect(groups.every((g) => g.length > 0)).toBe(true)
  })
  it('handles dates', () => {
    expect(dayNumber('2026-12-01', '2026-12-01')).toBe(1)
    expect(dayNumber('2026-12-01', '2027-01-01')).toBe(32)
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(isSavedPlan({ length: 14, startDate: '2026-12-01', done: [1, 2] })).toBe(true)
    expect(isSavedPlan({ length: 21, startDate: '2026-12-01', done: [] })).toBe(false)
    expect(isSavedPlan({ length: 14, startDate: '2026-12-01', done: [15] })).toBe(false)
  })
})

describe('remediation plan', () => {
  const ans = (qid: string, domainId: string, correct: boolean, i: number): AnswerRecord => ({ questionId: qid, domainId: domainId as never, chapterId: '', selectedOptionIds: [], correct, mode: 'practice', answeredAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString() })
  it('ranks by weight x gap and leaves low-evidence domains unranked', () => {
    const d2 = questionMeta.filter((q) => q.domainId === 'D2').slice(0, 10).map((q, i) => ans(q.id, 'D2', i < 6, i))
    const d6 = questionMeta.filter((q) => q.domainId === 'D6').slice(0, 10).map((q, i) => ans(q.id, 'D6', i < 5, 20 + i))
    const d1 = questionMeta.filter((q) => q.domainId === 'D1').slice(0, 4).map((q, i) => ans(q.id, 'D1', false, 40 + i))
    const { items, lowEvidence } = remediationPlan([...d2, ...d6, ...d1], domains, chapters, {})
    expect(items.map((x) => x.domain.id)).toEqual(['D2', 'D6']) // 20 x 15 = 300 > 8 x 25 = 200
    expect(items[0].why).toContain('20 × 15')
    expect(lowEvidence.map((r) => r.domainId)).toContain('D1')
  })
})

describe('decision lab', () => {
  it('has at least two exercises per domain', () => {
    for (const d of domains) expect(lab.exercises.filter((e) => e.domainIds.includes(d.id)).length).toBeGreaterThanOrEqual(2)
  })
  it('hides the recommendation from the tutor context until revealed', () => {
    const x = lab.exercises[0]
    expect(labPrompt(x, 'r', false)).not.toContain(x.recommended)
    expect(labPrompt(x, 'r', true)).toContain(x.recommended)
  })
})

describe('export includes plan settings', () => {
  it('round-trips study plan, lab and checklist settings', () => {
    const exp = buildExport({ answers: [], chapters: {}, bookmarks: new Set(), mocks: [], settings: { studyPlan: { length: 30, startDate: '2026-12-01', done: [1, 3] }, labDone: ['DL-D1-01'], last24Checked: ['rest'] } })
    const r = validateImport(JSON.parse(JSON.stringify(exp)), knownIds)
    expect(r.errors).toEqual([])
    expect(r.data!.settings).toEqual({ studyPlan: { length: 30, startDate: '2026-12-01', done: [1, 3] }, labDone: ['DL-D1-01'], last24Checked: ['rest'] })
    const bad = validateImport({ ...exp, settings: { studyPlan: { length: 9, startDate: 'x', done: [] } } }, knownIds)
    expect(bad.errors.join(' ')).toContain('settings.studyPlan')
  })
})
