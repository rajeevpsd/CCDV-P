// Single entry point for the bundled, validated study content.
// Content is authored and validated in content/ (see content/tools/validate.py).
import domainsFile from '../../content/data/domains.json'
import sourcesFile from '../../content/data/sources.json'
import questionsFile from '../../content/data/questions.json'
import D1 from '../../content/data/lessons/D1.json'
import D2 from '../../content/data/lessons/D2.json'
import D3 from '../../content/data/lessons/D3.json'
import D4 from '../../content/data/lessons/D4.json'
import D5 from '../../content/data/lessons/D5.json'
import D6 from '../../content/data/lessons/D6.json'
import D7 from '../../content/data/lessons/D7.json'
import D8 from '../../content/data/lessons/D8.json'
import type { Chapter, Domain, DomainId, Question, Source } from '../types/content'

export const examGuideVersion: string = domainsFile.examGuideVersion
export const domains = (domainsFile.domains as Domain[]).slice().sort((a, b) => a.number - b.number)
export const sources = sourcesFile.sources as Source[]
export const questions = questionsFile.questions as Question[]

const lessonFiles = [D1, D2, D3, D4, D5, D6, D7, D8] as { chapters: Chapter[] }[]
export const chapters: Chapter[] = lessonFiles
  .flatMap((f) => f.chapters)
  .sort((a, b) => a.domainId.localeCompare(b.domainId) || a.order - b.order)

const sourceById = new Map(sources.map((s) => [s.id, s]))
const domainById = new Map(domains.map((d) => [d.id, d]))

export function getSource(id: string): Source | undefined {
  return sourceById.get(id)
}

export function getDomain(id: string): Domain | undefined {
  return domainById.get(id as DomainId)
}

export function chaptersFor(domainId: DomainId): Chapter[] {
  return chapters.filter((c) => c.domainId === domainId)
}

export function questionsFor(domainId: DomainId): Question[] {
  return questions.filter((q) => q.domainId === domainId)
}
