// Study plans: deterministic schedules built from the content itself.
// Chapter order follows the recommended learning order (domain-dependencies.json),
// days are balanced by lesson length, and practice and mocks are placed by rule.
// Nothing here is AI-generated.
import type { ChapterMeta, Domain, DomainId, QuestionMeta } from '../types/content'
import type { AnswerRecord, ChapterRecord } from './db.ts'
import { domainReadiness, MIN_EVIDENCE, type DomainReadiness } from './stats.ts'
import { readinessThresholds } from '../data/exam.ts'

export type PlanLength = 14 | 30
export const READING_WPM = 200

export type TaskKind = 'read' | 'practice' | 'review' | 'mock-coach' | 'mock-timed' | 'remediate' | 'revise' | 'final'

export interface PlanTask {
  kind: TaskKind
  label: string
  to: string
  minutes: number
}

export interface PlanDay {
  day: number
  title: string
  phase: 'Learn' | 'Review' | 'Check' | 'Remediate' | 'Exam rehearsal' | 'Revise' | 'Final day'
  why: string
  tasks: PlanTask[]
  chapterIds: string[]
}

export interface StudyPlan {
  length: PlanLength
  days: PlanDay[]
  /** Reading minutes per domain, to compare with exam weights. */
  minutesByDomain: Record<string, number>
}

export interface PlanInput {
  chapters: ChapterMeta[]
  questions: QuestionMeta[]
  domains: Domain[]
  learningOrder: DomainId[]
}

/** Day layout per plan length. Learn days are where chapters go; other days are fixed activities. */
const LAYOUT: Record<PlanLength, PlanDay['phase'][]> = {
  14: ['Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Check', 'Remediate', 'Remediate', 'Exam rehearsal', 'Final day'],
  30: [
    'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Review',
    'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Review',
    'Learn', 'Learn', 'Learn', 'Learn', 'Learn', 'Learn',
    'Check', 'Remediate', 'Remediate', 'Remediate', 'Exam rehearsal', 'Remediate', 'Remediate', 'Exam rehearsal', 'Revise', 'Final day',
  ],
}

export const readingMinutes = (c: ChapterMeta) => Math.max(5, Math.round((c.words ?? 2000) / READING_WPM))

/** Orders chapters by learning order, then chapter order within a domain. */
export function orderedChapters(chapters: ChapterMeta[], learningOrder: DomainId[]): ChapterMeta[] {
  const rank = (d: string) => {
    const i = learningOrder.indexOf(d as DomainId)
    return i < 0 ? 99 : i
  }
  return [...chapters].sort((a, b) => rank(a.domainId) - rank(b.domainId) || a.order - b.order)
}

/**
 * Splits chapters, in order, into `days` contiguous groups with similar reading time.
 * Each group gets at least one chapter.
 */
export function splitByLength(items: ChapterMeta[], days: number): ChapterMeta[][] {
  const out: ChapterMeta[][] = []
  let i = 0
  let remaining = items.reduce((n, c) => n + readingMinutes(c), 0)
  for (let d = 0; d < days; d++) {
    const daysLeft = days - d
    const target = remaining / daysLeft
    const group: ChapterMeta[] = []
    let sum = 0
    while (i < items.length) {
      if (items.length - i <= daysLeft - 1) break // leave one chapter for each later day
      const m = readingMinutes(items[i])
      if (group.length > 0 && sum + m / 2 > target) break
      sum += m
      group.push(items[i++])
    }
    remaining -= sum
    out.push(group)
  }
  // Anything left (rounding) joins the last day.
  while (i < items.length) out[out.length - 1].push(items[i++])
  return out
}

export function buildPlan(length: PlanLength, input: PlanInput): StudyPlan {
  const layout = LAYOUT[length]
  const learnSlots = layout.filter((p) => p === 'Learn').length
  const groups = splitByLength(orderedChapters(input.chapters, input.learningOrder), learnSlots)
  const qByChapter = new Map<string, number>()
  for (const q of input.questions) qByChapter.set(q.chapterId, (qByChapter.get(q.chapterId) ?? 0) + 1)
  const domainName = (id: string) => input.domains.find((d) => d.id === id)
  const minutesByDomain: Record<string, number> = {}
  for (const c of input.chapters) minutesByDomain[c.domainId] = (minutesByDomain[c.domainId] ?? 0) + readingMinutes(c)

  let g = 0
  let mocksSeen = 0
  const days: PlanDay[] = layout.map((phase, idx) => {
    const day = idx + 1
    if (phase === 'Learn') {
      const group = groups[g++] ?? []
      const doms = [...new Set(group.map((c) => c.domainId))]
      const tasks: PlanTask[] = []
      for (const c of group) tasks.push({ kind: 'read', label: `Read ${c.id} ${c.title}, then its knowledge checks`, to: `/learn/${c.id}`, minutes: readingMinutes(c) })
      for (const c of group) {
        const n = qByChapter.get(c.id) ?? 0
        if (n) tasks.push({ kind: 'practice', label: `Practise ${c.id} (${n} questions)`, to: `/practice?chapter=${c.id}`, minutes: Math.round(n * 1.7) })
      }
      if (day >= 3) tasks.push({ kind: 'review', label: 'Spaced review: questions due from earlier days', to: '/practice?set=review', minutes: 10 })
      const first = g === 1
      return {
        day,
        phase,
        title: doms.map((d) => `${d} ${domainName(d)?.officialName ?? ''}`.trim()).join(' · '),
        why: first
          ? `Starts with ${doms[0]}, first in the recommended learning order, because later domains build on it.`
          : `Continues the learning order. Days are balanced by lesson length (about ${READING_WPM} words a minute), and each chapter is practised the same day while it's fresh.`,
        tasks,
        chapterIds: group.map((c) => c.id),
      }
    }
    if (phase === 'Review')
      return {
        day, phase, title: 'Consolidate the week', chapterIds: [],
        why: 'A review day after six learning days. Mixing questions from everything so far exposes weak spots before moving on.',
        tasks: [
          { kind: 'review', label: 'Smart Mix (reviews due, weak domains, then new questions)', to: '/practice?set=smart', minutes: 35 },
          { kind: 'review', label: 'Redo questions you got wrong', to: '/practice?set=incorrect', minutes: 20 },
          { kind: 'revise', label: 'Read the Rapid revision notes for the domains you covered', to: '/study-plan?tab=rapid', minutes: 20 },
        ],
      }
    if (phase === 'Check')
      return {
        day, phase, title: 'First full mock, coach mode', chapterIds: [],
        why: 'Every chapter is done, so a blueprint-weighted mock in coach mode measures all eight domains at once and shows explanations as you go.',
        tasks: [
          { kind: 'mock-coach', label: 'Take a 70-question mock in coach mode', to: '/mock-exam', minutes: 120 },
          { kind: 'review', label: 'Review every wrong answer in the results', to: '/mock-exam', minutes: 30 },
        ],
      }
    if (phase === 'Remediate')
      return {
        day, phase, title: 'Repair weak domains', chapterIds: [],
        why: `Targets domains below ${readinessThresholds.ready}% first, ordered by exam weight times the gap. The personalised list is on the Remediation tab and updates as you answer.`,
        tasks: [
          { kind: 'remediate', label: 'Work through the top item on your remediation plan', to: '/study-plan?tab=remediation', minutes: 45 },
          { kind: 'practice', label: 'Weak Areas practice set', to: '/practice?set=weak', minutes: 30 },
          { kind: 'review', label: 'Spaced review', to: '/practice?set=review', minutes: 15 },
        ],
      }
    if (phase === 'Exam rehearsal') {
      mocksSeen++
      return {
        day, phase, title: mocksSeen === 1 ? 'Timed mock under exam conditions' : 'Second timed mock', chapterIds: [],
        why: 'Practises pacing: 70 questions in 120 minutes is about 1 minute 40 seconds each. Exam-condition mode hides answers until you submit.',
        tasks: [
          { kind: 'mock-timed', label: 'Timed mock in exam-condition mode', to: '/mock-exam', minutes: 120 },
          { kind: 'review', label: 'Review results by domain and log weak areas', to: '/progress', minutes: 30 },
        ],
      }
    }
    if (phase === 'Revise')
      return {
        day, phase, title: 'Rapid revision', chapterIds: [],
        why: 'Re-reads only the must-remember facts and exam decision signals, starting with your weakest domains.',
        tasks: [
          { kind: 'revise', label: 'Rapid revision guide, weakest domains first', to: '/study-plan?tab=rapid', minutes: 60 },
          { kind: 'review', label: 'Redo questions you got wrong', to: '/practice?set=incorrect', minutes: 30 },
        ],
      }
    return {
      day, phase, title: 'Last 24 hours', chapterIds: [],
      why: 'No new material. A light review and a checklist so you arrive rested and know the exam format.',
      tasks: [{ kind: 'final', label: 'Work through the last-24-hours checklist', to: '/study-plan?tab=final', minutes: 45 }],
    }
  })
  return { length, days, minutesByDomain }
}

export interface RemediationItem {
  domain: Domain
  readiness: DomainReadiness
  gap: number
  priority: number
  chapters: ChapterMeta[]
  why: string
}

/**
 * Personalised remediation: domains with enough evidence and accuracy under READY,
 * ordered by exam weight x points below READY. Domains without enough answers are
 * reported separately rather than guessed.
 */
export function remediationPlan(answers: AnswerRecord[], domains: Domain[], chapters: ChapterMeta[], progress: Record<string, ChapterRecord>) {
  const items: RemediationItem[] = []
  const lowEvidence: DomainReadiness[] = []
  for (const d of domains) {
    const r = domainReadiness(answers, d.id)
    if (r.windowSize < MIN_EVIDENCE) {
      lowEvidence.push(r)
      continue
    }
    const acc = r.accuracy ?? 0
    if (acc >= readinessThresholds.ready) continue
    const gap = Math.round((readinessThresholds.ready - acc) * 10) / 10
    const domChapters = chapters.filter((c) => c.domainId === d.id)
    const unfinished = domChapters.filter((c) => !progress[c.id]?.completedAt)
    items.push({
      domain: d,
      readiness: r,
      gap,
      priority: Math.round(d.weightPercent * gap),
      chapters: unfinished.length ? unfinished : domChapters,
      why: `${acc}% over your last ${r.windowSize} answers, ${gap} points below ${readinessThresholds.ready}%. The domain is ${d.weightPercent}% of the exam, so priority is ${d.weightPercent} × ${gap} = ${Math.round(d.weightPercent * gap)}.`,
    })
  }
  items.sort((a, b) => b.priority - a.priority)
  return { items, lowEvidence }
}

/** Plan day number for a date, given the start date (both YYYY-MM-DD, local). */
export function dayNumber(startYmd: string, todayYmd: string): number {
  const [a, b] = [startYmd, todayYmd].map((s) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  })
  return Math.floor((b - a) / 86_400_000) + 1
}

export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

export interface SavedPlan {
  length: PlanLength
  startDate: string
  done: number[]
}

export function isSavedPlan(v: unknown): v is SavedPlan {
  if (!v || typeof v !== 'object') return false
  const p = v as SavedPlan
  return (p.length === 14 || p.length === 30) && typeof p.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && Array.isArray(p.done) && p.done.every((n) => Number.isInteger(n) && n >= 1 && n <= p.length)
}
