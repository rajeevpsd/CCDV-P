import sourcesFile from '../../content/data/sources.json'
import type { Source } from '../types/content'

export const sources = sourcesFile.sources as Source[]
const byId = new Map(sources.map((s) => [s.id, s]))

export function getSource(id: string): Source | undefined {
  return byId.get(id)
}
