import type { Question } from '../types/content'

export function correctIds(q: Question): string[] {
  return q.options.filter((o) => o.isCorrect).map((o) => o.id)
}

/** All-or-nothing, as on the exam: every correct option and no incorrect one. */
export function isAnswerCorrect(q: Question, selected: readonly string[]): boolean {
  const right = correctIds(q)
  return selected.length === right.length && right.every((id) => selected.includes(id))
}
