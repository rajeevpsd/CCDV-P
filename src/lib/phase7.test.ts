import { describe, expect, it } from 'vitest'
import { questions } from '../data/questionBank.ts'
import { chapters, domains } from '../data/meta.ts'
import type { AnswerRecord } from './db.ts'
import { diagnosticSet, dueForReview, questionHistory, repeatedMistakes, smartMixSet, targetDifficulty, weakAreasSet, apportion, SPACING_DAYS } from './adaptive.ts'
import { coach, mockAdvice } from './coach.ts'
import { buildExport, validateImport, validateFocusReport, isTutorUrl } from './exchange.ts'
import { knownIds } from './known.ts'
import { analyseReport, compareReports } from './focus.ts'
import { questionPrompt } from './tutor.ts'
import { correctIds } from './grading.ts'
import { domainReadiness } from './stats.ts'
import { rng } from './random.ts'

const DAY = 86_400_000
const NOW = new Date('2026-12-08T12:00:00Z').getTime()
const weights = Object.fromEntries(domains.map((d) => [d.id, d.weightPercent]))
const at = (daysAgo: number, minute = 0) => new Date(NOW - daysAgo * DAY + minute * 60_000).toISOString()
const ans = (qid: string, correct: boolean, daysAgo = 0, minute = 0): AnswerRecord => {
  const q = questions.find((x) => x.id === qid)!
  return { questionId: qid, domainId: q.domainId, chapterId: q.chapterId, selectedOptionIds: correct ? correctIds(q) : [], correct, mode: 'practice', answeredAt: at(daysAgo, minute) }
}
const inDomain = (d: string) => questions.filter((q) => q.domainId === d)

describe('spaced repetition', () => {
  it('uses 1, 3, 7, 14, 30 day intervals after consecutive correct answers', () => {
    expect([...SPACING_DAYS]).toEqual([1, 3, 7, 14, 30])
    const q = questions[0].id
    expect(questionHistory([ans(q, true, 2)]).get(q)!.dueAt).toBe(NOW - 2 * DAY + 1 * DAY)
    const h = questionHistory([ans(q, true, 20), ans(q, true, 10), ans(q, true, 5)]).get(q)!
    expect(h.streak).toBe(3)
    expect(h.dueAt).toBe(NOW - 5 * DAY + 7 * DAY)
    expect(dueForReview([ans(q, true, 20), ans(q, true, 10), ans(q, true, 5)], NOW)).toHaveLength(0)
    expect(dueForReview([ans(q, true, 2)], NOW)).toHaveLength(1)
    expect(questionHistory([ans(q, true, 3), ans(q, false, 1)]).get(q)!.dueAt).toBeNull()
  })

  it('flags repeated mistakes only while the latest answer is still wrong', () => {
    const q = questions[1].id
    expect(repeatedMistakes([ans(q, false, 3), ans(q, false, 2)])).toHaveLength(1)
    expect(repeatedMistakes([ans(q, false, 3), ans(q, false, 2), ans(q, true, 1)])).toHaveLength(0)
  })
})

describe('adaptive sets', () => {
  // D2 weak (40% over 10), D1 strong (90% over 10).
  const d1 = inDomain('D1').slice(0, 10).map((q, i) => ans(q.id, i < 9, 3, i))
  const d2 = inDomain('D2').slice(0, 10).map((q, i) => ans(q.id, i < 4, 3, 20 + i))
  const history = [...d1, ...d2]

  it('ranks weak domains by weight × gap and fills Weak Areas from them', () => {
    const { picks, domains: weak } = weakAreasSet(questions, history, weights, 10, rng(1))
    expect(weak.map((w) => w.readiness.domainId)).toEqual(['D2'])
    expect(picks).toHaveLength(10)
    expect(picks.every((p) => p.question.domainId === 'D2' && p.reason.length > 0)).toBe(true)
    // previously missed D2 questions come first
    const missed = new Set(d2.filter((a) => !a.correct).map((a) => a.questionId))
    expect(picks.filter((p) => missed.has(p.question.id))).toHaveLength(6)
  })

  it('builds a Smart Mix with no duplicates and a reason for every question', () => {
    const mix = smartMixSet(questions, history, weights, 20, rng(2), NOW)
    expect(mix).toHaveLength(20)
    expect(new Set(mix.map((p) => p.question.id)).size).toBe(20)
    expect(mix.every((p) => p.reason)).toBe(true)
    expect(mix.filter((p) => /missed|Repeated/.test(p.reason)).length).toBeLessThanOrEqual(8)
  })

  it('moves difficulty up as accuracy rises', () => {
    expect(targetDifficulty(domainReadiness([], 'D3'))).toBe('intermediate')
    expect(targetDifficulty(domainReadiness(d2, 'D2'))).toBe('foundation')
    expect(targetDifficulty(domainReadiness(d1, 'D1'))).toBe('advanced')
  })

  it('draws a 24-question diagnostic, three per domain', () => {
    const set = diagnosticSet(questions, domains.map((d) => d.id), rng(3))
    expect(set).toHaveLength(24)
    for (const d of domains) expect(set.filter((p) => p.question.domainId === d.id)).toHaveLength(3)
  })

  it('apportions by share and always sums to n', () => {
    expect(Object.values(apportion({ a: 1, b: 1, c: 1 }, 10)).reduce((x, y) => x + y)).toBe(10)
    expect(apportion({ a: 3, b: 1 }, 4)).toEqual({ a: 3, b: 1 })
  })
})

describe('study coach', () => {
  const base = { chapterProgress: {}, mocks: [], domains, chapters, now: NOW }

  it('recommends the diagnostic when there is too little data', () => {
    const r = coach({ ...base, answers: [ans(questions[0].id, true)] }).recommendations
    expect(r[0].ruleId).toBe('R-no-data-diagnostic')
    expect(r[0].why).toContain('1 answered')
  })

  it('sends a weak domain back to its first unfinished chapter, with the numbers', () => {
    const d2 = inDomain('D2').slice(0, 10).map((q, i) => ans(q.id, i < 4, 1, i))
    const d1 = inDomain('D1').slice(0, 10).map((q, i) => ans(q.id, true, 1, 20 + i))
    const recs = coach({ ...base, answers: [...d1, ...d2] }).recommendations
    const weak = recs.find((x) => x.ruleId === 'R-weak-domain')!
    expect(weak.action.to).toBe('/learn/D2-C01')
    expect(weak.why).toContain('40%')
    expect(weak.why).toContain('20% of the exam')
  })

  it('points to the prerequisite when it is also weak', () => {
    const d1 = inDomain('D1').slice(0, 10).map((q, i) => ans(q.id, i < 5, 1, i))
    const d2 = inDomain('D2').slice(0, 10).map((q, i) => ans(q.id, i < 3, 1, 20 + i))
    const weak = coach({ ...base, answers: [...d1, ...d2] }).recommendations.filter((x) => x.ruleId === 'R-weak-domain')
    const forD2 = weak.find((x) => x.why.startsWith('D2'))!
    expect(forD2.why).toContain('prerequisite D1')
    expect(forD2.action.to).toBe('/learn/D1-C01')
  })

  it('names the next unstarted domain in the learning order with its dependency reason', () => {
    const d1 = inDomain('D1').slice(0, 10).map((q, i) => ans(q.id, true, 1, i))
    const ns = coach({ ...base, answers: d1 }).recommendations.find((x) => x.ruleId === 'R-not-started')!
    expect(ns.why).toContain('D2')
    expect(ns.why.toLowerCase()).toContain('tool loops')
  })

  it('suggests a mock only when every domain is READY', () => {
    const all = domains.flatMap((d) => inDomain(d.id).slice(0, 10).map((q, i) => ans(q.id, true, 1, i)))
    const recs = coach({ ...base, answers: all }).recommendations
    expect(recs[0].ruleId).toBe('R-mock-ready')
    expect(mockAdvice(domains.map((d) => domainReadiness([], d.id)), [], NOW)).toContain('Not there yet')
  })
})

describe('progress export and import', () => {
  const a = ans(questions[0].id, true, 1)
  const exported = buildExport({ answers: [{ ...a, id: 1 }], chapters: { 'D1-C01': { chapterId: 'D1-C01', lastOpenedAt: at(1), completedAt: at(1) } }, bookmarks: new Set([questions[2].id]), mocks: [], settings: { examDate: '2027-01-15', focusReports: [] } })

  it('round-trips through validation', () => {
    const json = JSON.parse(JSON.stringify(exported))
    const r = validateImport(json, knownIds)
    expect(r.errors).toEqual([])
    expect(r.data!.attempts).toHaveLength(1)
    expect(r.data!.chapterProgress).toHaveLength(1)
    expect(r.data!.bookmarks).toEqual([questions[2].id])
    expect(r.data!.settings).toEqual({ examDate: '2027-01-15' })
  })

  it('rejects other formats and bad fields, and skips unknown IDs with a warning', () => {
    expect(validateImport({ format: 'other' }, knownIds).errors[0]).toContain('format')
    const bad = validateImport({ ...exported, attempts: [{ ...exported.attempts[0], correct: 'yes', mode: 'quiz' }] }, knownIds)
    expect(bad.data).toBeNull()
    expect(bad.errors.length).toBe(2)
    const unknown = validateImport({ ...exported, attempts: [{ ...exported.attempts[0], questionId: 'Q-D1-9999' }] }, knownIds)
    expect(unknown.data!.attempts).toHaveLength(0)
    expect(unknown.warnings[0]).toContain('Q-D1-9999')
  })
})

describe('focus', () => {
  it('validates score reports and never invents missing domains', () => {
    const errs: string[] = []
    expect(validateFocusReport({ takenOn: '2026-12-20', domainPercentCorrect: { D1: null } }, 'r', errs)).toBeNull()
    expect(errs.length).toBeGreaterThan(0)
    const r = validateFocusReport({ takenOn: '2026-12-20', scaledScore: 690, domainPercentCorrect: { D1: 60, D2: 72, D6: 90 } }, 'r', [])!
    const rows = analyseReport(r, domains)
    expect(rows[0].domain.id).toBe('D1') // 17 × 15 = 255 beats D2's 20 × 3 = 60
    expect(rows.find((x) => x.domain.id === 'D3')!.band).toBe('NOT IN REPORT')
    expect(rows.find((x) => x.domain.id === 'D6')!.priority).toBe(0)
    const prev = { ...r, domainPercentCorrect: { D1: 50, D2: 75 } }
    expect(compareReports(r, prev)).toEqual({ D1: 10, D2: -3 })
  })
})

describe('tutor handoff', () => {
  it('only includes the correct answer when it has been revealed', () => {
    const q = questions[5]
    const hidden = questionPrompt(q, [q.options[0].id], 'Explain', false)
    const shown = questionPrompt(q, [q.options[0].id], 'Explain', true)
    expect(hidden).not.toContain('Correct answer')
    expect(hidden).not.toContain(q.explanation)
    expect(shown).toContain('Correct answer')
    expect(shown).toContain(q.scenario)
  })

  it('accepts only https claude.ai project links', () => {
    expect(isTutorUrl('https://claude.ai/project/abc')).toBe(true)
    expect(isTutorUrl('http://claude.ai/project/abc')).toBe(false)
    expect(isTutorUrl('https://claude.ai.evil.com/x')).toBe(false)
    expect(isTutorUrl('javascript:alert(1)')).toBe(false)
  })
})

import { locateChunk } from './podcast.ts'
describe('locateChunk', () => {
  const chunks = ['Intro sentence one. Intro two.', 'The **gateway** pattern routes calls.', 'Retries use exponential backoff with jitter. Then more text here.']
  it('finds the chunk that holds a paragraph start, ignoring markup', () => {
    expect(locateChunk(chunks, 'The gateway pattern routes calls.')).toBe(1)
    expect(locateChunk(chunks, 'Retries use exponential backoff with jitter.')).toBe(2)
  })
  it('falls back to the first chunk', () => {
    expect(locateChunk(chunks, 'Something not in the text at all')).toBe(0)
    expect(locateChunk(chunks, 'abc')).toBe(0)
  })
})

describe('R-build-evidence', () => {
  it('fires for started domains with fewer than 10 recent answers', () => {
    const base = { chapterProgress: {}, mocks: [], domains, chapters, now: NOW }
    const d1 = inDomain('D1').slice(0, 10).map((q, i) => ans(q.id, true, 1, i))
    const d3 = inDomain('D3').slice(0, 3).map((q, i) => ans(q.id, i === 0, 1, 20 + i))
    const recs = coach({ ...base, answers: [...d1, ...d3] }).recommendations
    const r = recs.find((x) => x.ruleId === 'R-build-evidence')!
    expect(r.title).toContain('D3')
    expect(r.why).toContain('3 of the 10')
    for (const x of recs) expect(x.why).not.toMatch(/\{\w+\}/)
  })
})
