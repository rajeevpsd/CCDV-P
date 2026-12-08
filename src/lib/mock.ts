import type { DomainId, Question } from '../types/content'
import type { MockAttempt, MockResult } from './db.ts'
import { isAnswerCorrect } from './grading.ts'
import { shuffle } from './random.ts'

export interface FormPlan {
  questionIds: string[]
  /** Domains where the eligible pool had to reuse questions seen in earlier mocks. */
  reused: Partial<Record<DomainId, number>>
  shortfall: Partial<Record<DomainId, number>>
}

/**
 * Build a mock form that follows the blueprint allocation. Within each domain it prefers
 * eligible questions not used in earlier mock attempts, then fills from the rest.
 */
export function assembleForm(
  pool: Question[],
  allocation: Record<DomainId, number>,
  usedBefore: ReadonlySet<string>,
  rand: () => number,
): FormPlan {
  const picked: string[] = []
  const reused: FormPlan['reused'] = {}
  const shortfall: FormPlan['shortfall'] = {}
  for (const [domainId, n] of Object.entries(allocation) as [DomainId, number][]) {
    const eligible = pool.filter((q) => q.domainId === domainId && q.mockEligible)
    const fresh = shuffle(eligible.filter((q) => !usedBefore.has(q.id)), rand)
    const seen = shuffle(eligible.filter((q) => usedBefore.has(q.id)), rand)
    const take = [...fresh, ...seen].slice(0, n)
    const reusedCount = Math.max(0, take.length - fresh.length)
    if (reusedCount) reused[domainId] = reusedCount
    if (take.length < n) shortfall[domainId] = n - take.length
    picked.push(...take.map((q) => q.id))
  }
  return { questionIds: shuffle(picked, rand), reused, shortfall }
}

export function scoreAttempt(attempt: Pick<MockAttempt, 'questionIds' | 'responses'>, byId: (id: string) => Question | undefined): MockResult {
  const byDomain: MockResult['byDomain'] = {}
  let correct = 0
  for (const id of attempt.questionIds) {
    const q = byId(id)
    if (!q) continue
    const d = (byDomain[q.domainId] ??= { correct: 0, total: 0 })
    d.total++
    if (isAnswerCorrect(q, attempt.responses[id] ?? [])) {
      d.correct++
      correct++
    }
  }
  return { correct, total: attempt.questionIds.length, byDomain }
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${h > 0 ? `${h}:` : ''}${String(m).padStart(h > 0 ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`
}
