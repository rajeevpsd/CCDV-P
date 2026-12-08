// Small, always-loaded content metadata. Full lessons and questions load on demand
// (see lessons.ts and questionBank.ts) so the first page stays light.
import domainsFile from '../../content/data/domains.json'
import { chapterIndex, questionIndex } from 'virtual:content-index'
import type { ChapterMeta, Domain, DomainId, QuestionMeta } from '../types/content'

export const examGuideVersion: string = domainsFile.examGuideVersion
export const domains = (domainsFile.domains as Domain[]).slice().sort((a, b) => a.number - b.number)
export const domainIds = domains.map((d) => d.id)
export const chapters: ChapterMeta[] = chapterIndex
export const questionMeta: QuestionMeta[] = questionIndex

const domainById = new Map(domains.map((d) => [d.id, d]))
const chapterById = new Map(chapters.map((c) => [c.id, c]))

export function getDomain(id: string): Domain | undefined {
  return domainById.get(id as DomainId)
}

export function getChapterMeta(id: string): ChapterMeta | undefined {
  return chapterById.get(id)
}

export function chaptersFor(domainId: DomainId): ChapterMeta[] {
  return chapters.filter((c) => c.domainId === domainId)
}

export function questionMetaFor(domainId: DomainId): QuestionMeta[] {
  return questionMeta.filter((q) => q.domainId === domainId)
}
