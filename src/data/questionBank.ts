// The full question bank. Imported only by pages that show questions, so it is
// split into its own chunk by the bundler.
import questionsFile from '../../content/data/questions.json'
import type { Question } from '../types/content'

export const questions = (questionsFile.questions as Question[]).filter((q) => q.status === 'validated')
const byId = new Map(questions.map((q) => [q.id, q]))

export function getQuestion(id: string): Question | undefined {
  return byId.get(id)
}
