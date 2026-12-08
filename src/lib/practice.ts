import type { DomainId, Question } from '../types/content'
import type { AnswerRecord } from './db.ts'
import { latestResultByQuestion } from './stats.ts'

export type PracticeSource = 'all' | 'new' | 'incorrect' | 'bookmarked'
export type Difficulty = Question['difficulty']

export interface PracticeFilter {
  source: PracticeSource
  domains: DomainId[]
  chapterId: string | null
  difficulties: Difficulty[]
}

export const sourceLabels: Record<PracticeSource, { label: string; hint: string }> = {
  all: { label: 'All questions', hint: 'Everything that matches your filters.' },
  new: { label: 'New to you', hint: "Questions you haven't answered yet." },
  incorrect: { label: 'Previously incorrect', hint: 'Questions whose most recent answer was wrong.' },
  bookmarked: { label: 'Bookmarked', hint: 'Questions you saved for later.' },
}

export function filterQuestions(pool: Question[], f: PracticeFilter, answers: AnswerRecord[], bookmarks: ReadonlySet<string>): Question[] {
  const latest = latestResultByQuestion(answers)
  return pool.filter((q) => {
    if (f.domains.length && !f.domains.includes(q.domainId)) return false
    if (f.chapterId && q.chapterId !== f.chapterId) return false
    if (f.difficulties.length && !f.difficulties.includes(q.difficulty)) return false
    switch (f.source) {
      case 'new':
        return !latest.has(q.id)
      case 'incorrect':
        return latest.get(q.id) === false
      case 'bookmarked':
        return bookmarks.has(q.id)
      default:
        return true
    }
  })
}
