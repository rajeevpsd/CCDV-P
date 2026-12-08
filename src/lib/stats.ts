// Transparent, deterministic progress calculations. Every number shown in the app
// comes from recorded activity; nothing is estimated without evidence.
import { readinessThresholds } from '../data/exam.ts'
import type { DomainId } from '../types/content'
import type { AnswerRecord } from './db.ts'

/** Readiness looks at each domain's most recent answers only, so it reflects current skill. */
export const READINESS_WINDOW = 30
/** Below this many answers in a domain, show the accuracy but no readiness band. */
export const MIN_EVIDENCE = 10

export type Band = 'READY' | 'REVIEW' | 'REPAIR' | 'LOW EVIDENCE' | 'NOT STARTED'

export interface DomainReadiness {
  domainId: DomainId
  attempts: number
  windowSize: number
  correct: number
  accuracy: number | null
  band: Band
}

export function bandFor(accuracy: number | null, n: number): Band {
  if (n === 0 || accuracy === null) return 'NOT STARTED'
  if (n < MIN_EVIDENCE) return 'LOW EVIDENCE'
  if (accuracy >= readinessThresholds.ready) return 'READY'
  if (accuracy >= readinessThresholds.review) return 'REVIEW'
  return 'REPAIR'
}

export function pct(correct: number, total: number): number | null {
  return total === 0 ? null : Math.round((correct / total) * 1000) / 10
}

export function domainReadiness(answers: AnswerRecord[], domainId: DomainId): DomainReadiness {
  const all = answers.filter((a) => a.domainId === domainId)
  const recent = all.slice(-READINESS_WINDOW)
  const correct = recent.filter((a) => a.correct).length
  const accuracy = pct(correct, recent.length)
  return { domainId, attempts: all.length, windowSize: recent.length, correct, accuracy, band: bandFor(accuracy, recent.length) }
}

/** Blueprint-weighted accuracy; only defined once every domain has enough evidence. */
export function weightedReadiness(rows: DomainReadiness[], weights: Record<string, number>): number | null {
  if (rows.some((r) => r.windowSize < MIN_EVIDENCE || r.accuracy === null)) return null
  const total = rows.reduce((s, r) => s + weights[r.domainId], 0)
  return Math.round((rows.reduce((s, r) => s + (r.accuracy as number) * weights[r.domainId], 0) / total) * 10) / 10
}

export function localDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Consecutive days with any study activity, ending today (or yesterday, if nothing yet today). */
export function studyStreak(activityTimes: string[], today: Date = new Date()): number {
  const days = new Set(activityTimes.map(localDay))
  const d = new Date(today)
  if (!days.has(localDay(d.toISOString()))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(localDay(d.toISOString()))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/** Latest result per question: true if the most recent answer was correct. */
export function latestResultByQuestion(answers: AnswerRecord[]): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const a of answers) m.set(a.questionId, a.correct)
  return m
}

export function daysUntil(dateYmd: string, today: Date = new Date()): number {
  const [y, mo, d] = dateYmd.split('-').map(Number)
  const target = new Date(y, mo - 1, d)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target.getTime() - start.getTime()) / 86400000)
}
