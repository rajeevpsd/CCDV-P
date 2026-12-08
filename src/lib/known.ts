import { chapters, questionMeta } from '../data/meta.ts'
import type { KnownIds } from './exchange.ts'

export const knownIds: KnownIds = {
  questions: new Map(questionMeta.map((q) => [q.id, { domainId: q.domainId, chapterId: q.chapterId }])),
  chapters: new Set(chapters.map((c) => c.id)),
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function readJsonFile(file: File): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
  if (file.size > 10 * 1024 * 1024) return { ok: false, error: 'The file is larger than 10 MB.' }
  try {
    return { ok: true, value: JSON.parse(await file.text()) }
  } catch {
    return { ok: false, error: "The file isn't valid JSON." }
  }
}
