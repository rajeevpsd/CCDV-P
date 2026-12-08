// Adaptive practice selection. Deterministic given its inputs (plus a seeded shuffle),
// and every picked question carries a plain-language reason.
import type { DomainId, Question } from '../types/content'
import type { AnswerRecord } from './db.ts'
import { domainReadiness, MIN_EVIDENCE, type DomainReadiness } from './stats.ts'
import { readinessThresholds } from '../data/exam.ts'
import { shuffle } from './random.ts'

/** Spacing intervals in days after 1, 2, 3, 4 and 5+ correct answers in a row (study rule R-spaced-review). */
export const SPACING_DAYS = [1, 3, 7, 14, 30] as const
const DAY = 86_400_000

export interface QuestionHistory {
  questionId: string
  attempts: number
  wrong: number
  lastCorrect: boolean
  lastAt: string
  /** Consecutive correct answers at the end of the history. */
  streak: number
  dueAt: number | null
}

export function questionHistory(answers: AnswerRecord[]): Map<string, QuestionHistory> {
  const m = new Map<string, QuestionHistory>()
  for (const a of answers) {
    const h = m.get(a.questionId) ?? { questionId: a.questionId, attempts: 0, wrong: 0, lastCorrect: false, lastAt: a.answeredAt, streak: 0, dueAt: null }
    h.attempts++
    if (!a.correct) h.wrong++
    h.streak = a.correct ? h.streak + 1 : 0
    h.lastCorrect = a.correct
    h.lastAt = a.answeredAt
    m.set(a.questionId, h)
  }
  for (const h of m.values()) {
    h.dueAt = h.lastCorrect ? new Date(h.lastAt).getTime() + SPACING_DAYS[Math.min(h.streak, SPACING_DAYS.length) - 1] * DAY : null
  }
  return m
}

export function dueForReview(answers: AnswerRecord[], now = Date.now()): QuestionHistory[] {
  return [...questionHistory(answers).values()].filter((h) => h.dueAt !== null && h.dueAt <= now).sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
}

export function repeatedMistakes(answers: AnswerRecord[]): QuestionHistory[] {
  return [...questionHistory(answers).values()].filter((h) => h.wrong >= 2 && !h.lastCorrect)
}

export type Difficulty = Question['difficulty']
const ORDER: Difficulty[] = ['foundation', 'intermediate', 'advanced']

/** Difficulty progression: start easier while accuracy is low, move up as it improves. */
export function targetDifficulty(r: DomainReadiness): Difficulty {
  if (r.accuracy === null || r.windowSize < 5 || r.accuracy < 60) return r.windowSize === 0 ? 'intermediate' : 'foundation'
  if (r.accuracy < readinessThresholds.ready) return 'intermediate'
  return 'advanced'
}

const byTarget = (target: Difficulty) => (a: Question, b: Question) =>
  Math.abs(ORDER.indexOf(a.difficulty) - ORDER.indexOf(target)) - Math.abs(ORDER.indexOf(b.difficulty) - ORDER.indexOf(target))

export interface Pick {
  question: Question
  reason: string
}

export interface WeakDomain {
  readiness: DomainReadiness
  weight: number
  priority: number
}

/** Domains below READY, ranked by blueprint weight × distance to the READY line (rule R-weak-domain). */
export function weakDomains(answers: AnswerRecord[], weights: Record<string, number>): WeakDomain[] {
  return (Object.keys(weights) as DomainId[])
    .map((d) => domainReadiness(answers, d))
    .filter((r) => r.windowSize >= MIN_EVIDENCE && r.accuracy !== null && r.accuracy < readinessThresholds.ready)
    .map((r) => ({ readiness: r, weight: weights[r.domainId], priority: weights[r.domainId] * (readinessThresholds.ready - (r.accuracy as number)) }))
    .sort((a, b) => b.priority - a.priority)
}

/** Split n across keys in proportion to their shares (largest remainder). */
export function apportion(shares: Record<string, number>, n: number): Record<string, number> {
  const total = Object.values(shares).reduce((a, b) => a + b, 0)
  if (total <= 0 || n <= 0) return Object.fromEntries(Object.keys(shares).map((k) => [k, 0]))
  const exact = Object.entries(shares).map(([k, v]) => ({ k, x: (v / total) * n }))
  const out = Object.fromEntries(exact.map((e) => [e.k, Math.floor(e.x)]))
  let left = n - Object.values(out).reduce((a, b) => a + b, 0)
  for (const e of exact.sort((a, b) => b.x - Math.floor(b.x) - (a.x - Math.floor(a.x)))) {
    if (left-- <= 0) break
    out[e.k]++
  }
  return out
}

function pickFromDomain(pool: Question[], domainId: DomainId, count: number, answers: AnswerRecord[], hist: Map<string, QuestionHistory>, taken: Set<string>, rand: () => number, reasonFor: (q: Question) => string): Pick[] {
  const r = domainReadiness(answers, domainId)
  const target = targetDifficulty(r)
  const inDomain = pool.filter((q) => q.domainId === domainId && !taken.has(q.id))
  const missed = shuffle(inDomain.filter((q) => hist.get(q.id) && !hist.get(q.id)!.lastCorrect), rand)
  const unseen = shuffle(inDomain.filter((q) => !hist.has(q.id)), rand).sort(byTarget(target))
  const rest = shuffle(inDomain.filter((q) => hist.get(q.id)?.lastCorrect), rand).sort(byTarget(target))
  const out: Pick[] = []
  for (const q of [...missed, ...unseen, ...rest]) {
    if (out.length >= count) break
    taken.add(q.id)
    out.push({ question: q, reason: reasonFor(q) })
  }
  return out
}

export function weakAreasSet(pool: Question[], answers: AnswerRecord[], weights: Record<string, number>, n: number, rand: () => number): { picks: Pick[]; domains: WeakDomain[] } {
  const weak = weakDomains(answers, weights)
  if (!weak.length) return { picks: [], domains: [] }
  const hist = questionHistory(answers)
  const alloc = apportion(Object.fromEntries(weak.map((w) => [w.readiness.domainId, w.priority])), n)
  const taken = new Set<string>()
  const picks = weak.flatMap((w) =>
    pickFromDomain(pool, w.readiness.domainId, alloc[w.readiness.domainId], answers, hist, taken, rand, (q) => {
      const h = hist.get(q.id)
      const base = `${w.readiness.domainId} is at ${w.readiness.accuracy}% (${w.readiness.band})`
      return h && !h.lastCorrect ? `${base}; you missed this one last time` : `${base}; ${q.difficulty} level for your current accuracy`
    }),
  )
  return { picks: shuffle(picks, rand), domains: weak }
}

export function spacedReviewSet(pool: Question[], answers: AnswerRecord[], n: number, now = Date.now()): Pick[] {
  const byId = new Map(pool.map((q) => [q.id, q]))
  return dueForReview(answers, now)
    .slice(0, n)
    .flatMap((h) => {
      const q = byId.get(h.questionId)
      const days = SPACING_DAYS[Math.min(h.streak, SPACING_DAYS.length) - 1]
      return q ? [{ question: q, reason: `Due for spaced review: correct ${h.streak} time${h.streak === 1 ? '' : 's'} in a row, next check after ${days} day${days === 1 ? '' : 's'}` }] : []
    })
}

/**
 * Smart Mix: about 40% review (missed or due), 30% weak domains, the rest new questions
 * spread by blueprint weight. Short buckets are filled from the others.
 */
export function smartMixSet(pool: Question[], answers: AnswerRecord[], weights: Record<string, number>, n: number, rand: () => number, now = Date.now()): Pick[] {
  const hist = questionHistory(answers)
  const taken = new Set<string>()
  const out: Pick[] = []
  const add = (p: Pick) => {
    if (out.length < n && !taken.has(p.question.id)) {
      taken.add(p.question.id)
      out.push(p)
    }
  }
  const byId = new Map(pool.map((q) => [q.id, q]))
  const missed = shuffle([...hist.values()].filter((h) => !h.lastCorrect), rand)
    .sort((a, b) => b.wrong - a.wrong)
    .flatMap((h) => (byId.get(h.questionId) ? [{ question: byId.get(h.questionId)!, reason: h.wrong >= 2 ? `Repeated mistake: missed ${h.wrong} times` : 'You missed this last time' }] : []))
  const due = spacedReviewSet(pool, answers, n, now)
  const reviewTarget = Math.round(n * 0.4)
  for (const p of [...missed, ...due].slice(0, reviewTarget)) add(p)

  const weakTarget = out.length + Math.round(n * 0.3)
  for (const p of weakAreasSet(pool.filter((q) => !taken.has(q.id)), answers, weights, weakTarget - out.length, rand).picks) add(p)

  const remaining = n - out.length
  const alloc = apportion(weights, remaining)
  for (const d of Object.keys(alloc) as DomainId[]) {
    const r = domainReadiness(answers, d)
    const target = targetDifficulty(r)
    const fresh = shuffle(pool.filter((q) => q.domainId === d && !taken.has(q.id) && !hist.has(q.id)), rand).sort(byTarget(target))
    for (const q of fresh.slice(0, alloc[d])) add({ question: q, reason: `New ${d} question (${weights[d]}% of the exam), ${q.difficulty} level for your current accuracy` })
  }
  // Fill any gap (for example when few new questions are left) with the oldest-answered questions.
  const filler = pool.filter((q) => !taken.has(q.id)).sort((a, b) => (hist.get(a.id)?.lastAt ?? '').localeCompare(hist.get(b.id)?.lastAt ?? ''))
  for (const q of filler) add({ question: q, reason: hist.has(q.id) ? 'Refresher: answered longest ago' : `New ${q.domainId} question` })
  return shuffle(out, rand)
}

/** Diagnostic: three questions per domain, one per difficulty where possible (rule R-no-data-diagnostic). */
export function diagnosticSet(pool: Question[], domainIds: DomainId[], rand: () => number, perDomain = 3): Pick[] {
  const out: Pick[] = []
  for (const d of domainIds) {
    const inD = shuffle(pool.filter((q) => q.domainId === d), rand)
    const chosen: Question[] = []
    for (const diff of ORDER) {
      const q = inD.find((x) => x.difficulty === diff && !chosen.includes(x))
      if (q && chosen.length < perDomain) chosen.push(q)
    }
    for (const q of inD) if (chosen.length < perDomain && !chosen.includes(q)) chosen.push(q)
    out.push(...chosen.map((q) => ({ question: q, reason: `Diagnostic: ${d}, ${q.difficulty}` })))
  }
  return shuffle(out, rand)
}
