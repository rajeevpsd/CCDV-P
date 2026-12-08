import type { LessonPartKey } from '../types/content'

export const partOrder: { key: LessonPartKey; title: string }[] = [
  { key: 'whatToKnow', title: 'What you need to know' },
  { key: 'whyItMatters', title: 'Why it matters' },
  { key: 'developerConcepts', title: 'Developer concepts' },
  { key: 'howItWorks', title: 'How it works' },
  { key: 'example', title: 'Practical implementation example' },
  { key: 'decisionFramework', title: 'Decision framework' },
  { key: 'tradeOffs', title: 'Alternatives and trade-offs' },
  { key: 'examSignals', title: 'Exam decision signals' },
  { key: 'commonTraps', title: 'Common traps' },
  { key: 'mustRemember', title: 'Must-remember facts' },
  { key: 'quickRecall', title: 'Quick recall' },
  { key: 'knowledgeChecks', title: 'Knowledge checks' },
]

export interface RevealItem {
  prompt: string
  answer: string
}

/** Knowledge checks are authored as "**Check N.** question\n*Answer:* answer". */
export function parseKnowledgeChecks(body: string): RevealItem[] | null {
  const pieces = body.split(/(?=\*\*Check \d+\.\*\*)/).map((p) => p.trim()).filter(Boolean)
  const items = pieces.map((p) => {
    const i = p.indexOf('*Answer:*')
    return i < 0 ? null : { prompt: p.slice(0, i).trim(), answer: p.slice(i + '*Answer:*'.length).trim() }
  })
  return items.length && items.every(Boolean) ? (items as RevealItem[]) : null
}

/** Quick recall is authored as an ordered list of "question *answer*" lines. */
export function parseQuickRecall(body: string): RevealItem[] | null {
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean)
  const items = lines.map((l) => {
    const m = /^\d+\.\s+(.*?)\s+\*([^*]+)\*\s*$/.exec(l)
    return m ? { prompt: m[1], answer: m[2] } : null
  })
  return items.length && items.every(Boolean) ? (items as RevealItem[]) : null
}
