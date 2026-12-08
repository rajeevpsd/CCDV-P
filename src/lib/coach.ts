// Study Coach v1: transparent, deterministic rules from content/data/study-rules.json.
// Each recommendation names the rule that produced it and the numbers behind it.
import rulesFile from '../../content/data/study-rules.json'
import depsFile from '../../content/data/domain-dependencies.json'
import type { ChapterMeta, Domain, DomainId } from '../types/content'
import type { AnswerRecord, ChapterRecord, MockAttempt } from './db.ts'
import { domainReadiness, MIN_EVIDENCE, type DomainReadiness } from './stats.ts'
import { dueForReview, repeatedMistakes } from './adaptive.ts'

export interface Recommendation {
  ruleId: string
  title: string
  why: string
  action: { label: string; to: string }
  tier: number
  score: number
}

export interface CoachInput {
  answers: AnswerRecord[]
  chapterProgress: Record<string, ChapterRecord>
  mocks: MockAttempt[]
  domains: Domain[]
  chapters: ChapterMeta[]
  now?: number
}

const READY = rulesFile.readinessThresholds.ready
const REVIEW = rulesFile.readinessThresholds.review
const rule = (id: string) => rulesFile.rules.find((r) => r.id === id)!
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? `{${k}}`))

export const learningOrder = depsFile.learningOrder as DomainId[]
export const dependencies = depsFile.dependencies as { from: DomainId; to: DomainId; kind: 'prerequisite' | 'reinforces'; reason: string }[]

function nextChapterIn(domainId: DomainId, chapters: ChapterMeta[], progress: Record<string, ChapterRecord>): ChapterMeta | undefined {
  return chapters.find((c) => c.domainId === domainId && !progress[c.id]?.completedAt) ?? chapters.find((c) => c.domainId === domainId)
}

export function coach(input: CoachInput): { recommendations: Recommendation[]; readiness: DomainReadiness[] } {
  const { answers, chapterProgress, mocks, domains, chapters } = input
  const now = input.now ?? Date.now()
  const recs: Recommendation[] = []
  const readiness = domains.map((d) => domainReadiness(answers, d.id))
  const rd = (id: DomainId) => readiness.find((r) => r.domainId === id)!
  const dom = (id: DomainId) => domains.find((d) => d.id === id)!

  // An unfinished mock always comes first: finishing it is cheaper than starting over.
  const active = mocks.find((m) => m.status === 'active')
  if (active) {
    recs.push({
      ruleId: 'R-finish-mock',
      title: 'Finish your mock exam',
      why: `You have an unfinished ${active.mode === 'exam' ? 'exam-condition' : 'coach-mode'} attempt with ${Object.keys(active.responses).length} of ${active.questionIds.length} questions answered.`,
      action: { label: 'Resume mock exam', to: `/mock-exam?attempt=${active.id}` },
      tier: 0,
      score: 0,
    })
  }

  // R-mock-ready
  const allReady = readiness.every((r) => r.windowSize >= MIN_EVIDENCE && (r.accuracy ?? 0) >= READY)
  const lastMock = mocks.filter((m) => m.status === 'submitted').sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))[0]
  const recentMock = lastMock?.submittedAt && now - new Date(lastMock.submittedAt).getTime() < 7 * 86_400_000
  if (allReady && !recentMock) {
    recs.push({ ruleId: 'R-mock-ready', title: 'Take a full timed mock exam', why: rule('R-mock-ready').reasonTemplate, action: { label: 'Start a mock exam', to: '/mock-exam' }, tier: 1, score: 0 })
  }

  // R-no-data-diagnostic
  if (answers.length < MIN_EVIDENCE) {
    recs.push({
      ruleId: 'R-no-data-diagnostic',
      title: 'Take the 24-question diagnostic',
      why: fill(rule('R-no-data-diagnostic').reasonTemplate, { attempts: answers.length }),
      action: { label: 'Start diagnostic', to: '/practice?set=diagnostic' },
      tier: 1,
      score: 0,
    })
  }

  // R-weak-domain (with prerequisite check)
  const weak = readiness
    .filter((r) => r.windowSize >= MIN_EVIDENCE && (r.accuracy ?? 100) < REVIEW)
    .map((r) => ({ r, d: dom(r.domainId), score: dom(r.domainId).weightPercent * (READY - (r.accuracy as number)) }))
    .sort((a, b) => b.score - a.score)
  for (const { r, d, score } of weak) {
    const prereq = dependencies.find((x) => x.to === d.id && x.kind === 'prerequisite' && rd(x.from).windowSize >= MIN_EVIDENCE && (rd(x.from).accuracy ?? 100) < REVIEW)
    const ch = nextChapterIn(d.id, chapters, chapterProgress)
    let why = fill(rule('R-weak-domain').reasonTemplate, { domain: `${d.id} ${d.officialName}`, weight: d.weightPercent, accuracy: r.accuracy ?? 0, attempts: r.windowSize })
    let target = ch
    if (prereq) {
      const pch = nextChapterIn(prereq.from, chapters, chapterProgress)
      why += ` Its prerequisite ${prereq.from} is also below 70% (${rd(prereq.from).accuracy}%), and ${prereq.reason.charAt(0).toLowerCase() + prereq.reason.slice(1)} Start there.`
      target = pch ?? ch
    }
    if (target) recs.push({ ruleId: 'R-weak-domain', title: `Revisit ${target.id}: ${target.title}`, why, action: { label: 'Open chapter', to: `/learn/${target.id}` }, tier: 2, score })
  }

  // R-repeated-mistake
  const repeated = repeatedMistakes(answers)
  if (repeated.length) {
    recs.push({
      ruleId: 'R-repeated-mistake',
      title: `Review ${repeated.length} repeated mistake${repeated.length === 1 ? '' : 's'}`,
      why: fill(rule('R-repeated-mistake').reasonTemplate, { questionCount: repeated.length }),
      action: { label: 'Review incorrect questions', to: '/practice?set=incorrect' },
      tier: 3,
      score: repeated.length,
    })
  }

  // R-spaced-review
  const due = dueForReview(answers, now)
  if (due.length) {
    recs.push({
      ruleId: 'R-spaced-review',
      title: `Spaced review: ${due.length} question${due.length === 1 ? '' : 's'} due`,
      why: fill(rule('R-spaced-review').reasonTemplate, { count: due.length }) + ' Intervals: 1, 3, 7, 14 and 30 days after each correct answer in a row.',
      action: { label: 'Start spaced review', to: '/practice?set=review' },
      tier: 4,
      score: due.length,
    })
  }

  // R-review-domain
  for (const r of readiness.filter((x) => x.windowSize >= MIN_EVIDENCE && (x.accuracy ?? 0) >= REVIEW && (x.accuracy ?? 0) < READY)) {
    const d = dom(r.domainId)
    recs.push({
      ruleId: 'R-review-domain',
      title: `Practise ${d.id} ${d.officialName}`,
      why: fill(rule('R-review-domain').reasonTemplate, { domain: `${d.id}`, accuracy: r.accuracy ?? 0 }),
      action: { label: `Practise ${d.id}`, to: `/practice?domain=${d.id}` },
      tier: 5,
      score: d.weightPercent,
    })
  }

  // R-build-evidence: started domains without enough recent answers for a band
  if (answers.length >= MIN_EVIDENCE) {
    for (const r of readiness.filter((x) => x.windowSize > 0 && x.windowSize < MIN_EVIDENCE)) {
      const d = dom(r.domainId)
      recs.push({
        ruleId: 'R-build-evidence',
        title: `Build evidence in ${d.id} ${d.officialName}`,
        why: fill(rule('R-build-evidence').reasonTemplate, { domain: d.id, count: r.windowSize, needed: MIN_EVIDENCE, accuracy: r.accuracy ?? 0 }),
        action: { label: `Practise ${d.id}`, to: `/practice?domain=${d.id}` },
        tier: 5,
        score: d.weightPercent * (MIN_EVIDENCE - r.windowSize) / 100,
      })
    }
  }

  // R-not-started: the next domain in the learning order with no answers
  const started = (id: DomainId) => rd(id).attempts > 0
  const next = learningOrder.find((id) => !started(id))
  if (next && answers.length >= MIN_EVIDENCE) {
    const d = dom(next)
    const dep = dependencies.find((x) => x.to === next && started(x.from)) ?? dependencies.find((x) => x.to === next)
    const reason = dep ? `${dep.from} comes before it: ${dep.reason.charAt(0).toLowerCase() + dep.reason.slice(1).replace(/\.$/, '')}` : 'it comes first in the recommended learning order'
    const ch = nextChapterIn(next, chapters, chapterProgress)
    if (ch)
      recs.push({
        ruleId: 'R-not-started',
        title: `Start ${d.id}: ${ch.title}`,
        why: fill(rule('R-not-started').reasonTemplate, { domain: `${d.id} ${d.officialName}`, dependencyReason: reason }),
        action: { label: 'Open chapter', to: `/learn/${ch.id}` },
        tier: 6,
        score: 0,
      })
  }

  recs.sort((a, b) => a.tier - b.tier || b.score - a.score)
  return { recommendations: recs, readiness }
}

/** When to take the next mock, explained (rule R-mock-ready). */
export function mockAdvice(readiness: DomainReadiness[], mocks: MockAttempt[], now = Date.now()): string {
  const notReady = readiness.filter((r) => r.windowSize < MIN_EVIDENCE || (r.accuracy ?? 0) < READY)
  const last = mocks.filter((m) => m.status === 'submitted').sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))[0]
  const days = last?.submittedAt ? Math.floor((now - new Date(last.submittedAt).getTime()) / 86_400_000) : null
  if (notReady.length)
    return `The coach suggests a scored mock once every domain is at READY (${READY}%+ over at least ${MIN_EVIDENCE} answers). Not there yet: ${notReady.map((r) => r.domainId).join(', ')}. A coach-mode mock is fine for practice at any time.`
  if (days !== null && days < 7) return `Every domain is at READY. Your last mock was ${days} day${days === 1 ? '' : 's'} ago; the coach waits 7 days between mocks so practice can change the result.`
  return 'Every domain is at READY in practice. Take a full timed mock exam now.'
}
