import glossaryFile from '../../content/data/glossary.json'
import type { GlossaryTerm } from '../types/content'

export const glossary = (glossaryFile.terms as GlossaryTerm[]).slice().sort((a, b) => a.term.localeCompare(b.term))
const byId = new Map(glossary.map((t) => [t.id, t]))
export const getTerm = (id: string) => byId.get(id)
