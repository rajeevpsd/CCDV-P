// Claude.ai tutor handoff (Version 1): build a context prompt the learner copies into
// their Claude.ai Project. Nothing is sent anywhere by the app.
import type { Chapter, LessonPartKey, Question } from '../types/content'
import { getDomain } from '../data/meta.ts'
import { partOrder } from '../data/lessonParts.ts'
import { toSpeech } from '../components/Markdown.tsx'
import { correctIds } from './grading.ts'

export const lessonRequests = [
  'Explain this concept in plain terms, then check my understanding with one question.',
  'Give me a practical implementation example in Python or TypeScript, with the key decisions explained.',
  'Compare the alternatives and trade-offs, and tell me which exam signals point to each.',
  'Quiz me with three new scenario questions on this topic, one at a time, and wait for my answer.',
  'Help me plan how to study this topic for the exam in the time I have.',
]

export const questionRequests = [
  'Explain why my answer was wrong and what I misunderstood.',
  'Explain the correct answer in depth, including why each other option fails.',
  'Walk me through a similar scenario with a changed requirement, and how the decision changes.',
  'Ask me follow-up questions to check that I now understand this decision.',
]

const footer =
  'Please ground your explanation in official Anthropic documentation, say clearly when something is your own reasoning or may have changed since the docs I studied, and keep to this exam domain.'

function header(domainId: string): string {
  const d = getDomain(domainId)
  return [
    "I'm preparing for the Claude Certified Developer Professional (CCDV-P) exam with the CCDV-P Trainer.",
    '',
    `Domain: ${d?.id} ${d?.officialName} (${d?.weightPercent}% of the exam)`,
  ].join('\n')
}

export function lessonPrompt(chapter: Chapter, request: string, partKey?: LessonPartKey): string {
  const parts = partKey ? partOrder.filter((p) => p.key === partKey) : partOrder.filter((p) => ['whatToKnow', 'decisionFramework', 'commonTraps'].includes(p.key))
  const excerpt = parts
    .map((p) => `${p.title}:\n${toSpeech(chapter.parts[p.key].body).slice(0, partKey ? 2500 : 1200)}`)
    .join('\n\n')
  return [header(chapter.domainId), `Chapter: ${chapter.id} ${chapter.title}`, '', 'Lesson excerpt (from the app):', excerpt, '', `Request: ${request}`, '', footer].join('\n')
}

/**
 * Question context. The correct answer and explanation are included only when `revealed`
 * is true (after the learner has checked their answer outside an exam-condition attempt).
 */
export function questionPrompt(q: Question, selected: string[], request: string, revealed: boolean): string {
  const opt = (id: string) => q.options.find((o) => o.id === id)
  const lines = [
    header(q.domainId),
    `Question ${q.id} (${q.difficulty}, ${q.type === 'multiple' ? `choose ${q.selectCount}` : 'choose 1'})`,
    '',
    `Scenario: ${q.scenario}`,
    `Question: ${q.stem}`,
    ...q.options.map((o) => `${o.id}. ${o.text}`),
    '',
    `My answer: ${selected.length ? selected.map((id) => `${id}. ${opt(id)?.text}`).join(' | ') : 'I did not answer.'}`,
  ]
  if (revealed) {
    lines.push(`Correct answer (from the app's validated answer key): ${correctIds(q).map((id) => `${id}. ${opt(id)?.text}`).join(' | ')}`)
    lines.push(`App explanation: ${q.explanation}`)
  }
  lines.push('', `Request: ${request}`, '', footer)
  return lines.join('\n')
}

export const labRequests = [
  'Challenge my recommendation: argue for one of the alternatives and make me defend my choice.',
  'Change another requirement (security, cost, latency or scale) and ask me how the decision changes.',
  'Show how this decision would look in code, in Python or TypeScript.',
  'Turn this into a scenario-based practice question with four options and wait for my answer.',
]

export interface LabExerciseLike {
  id: string
  domainIds: string[]
  scenario: string
  requirements: string[]
  constraints: string[]
  recommended: string
  changedRequirement: string
  revisedRecommendation: string
}

/** Context for a Decision Lab exercise. The recommendation is included only once revealed. */
export function labPrompt(x: LabExerciseLike, request: string, revealed: boolean, notes = ''): string {
  return [
    header(x.domainIds[0]),
    `Developer Decision Lab exercise: ${x.id}`,
    '',
    `Scenario: ${x.scenario}`,
    `Requirements: ${x.requirements.join('; ')}`,
    `Constraints: ${x.constraints.join('; ')}`,
    notes.trim() ? `\nMy proposed approach: ${notes.trim()}` : null,
    revealed ? `\nThe trainer's recommendation: ${x.recommended}\nChanged requirement: ${x.changedRequirement}\nRevised recommendation: ${x.revisedRecommendation}` : '\n(I have not looked at the trainer\'s recommendation yet. Do not tell me the answer; help me reason.)',
    '',
    `What I want: ${request}`,
    '',
    footer,
  ].filter((l) => l !== null).join('\n')
}
