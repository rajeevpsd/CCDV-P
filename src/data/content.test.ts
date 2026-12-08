import { describe, expect, it } from 'vitest'
import { chapters as chapterMeta, domains, questionMeta } from './meta.ts'
import { getSource } from './sources.ts'
import { questions } from './questionBank.ts'
import { loadDomainChapters } from './lessons.ts'
import type { Chapter } from '../types/content'

const chapters: Chapter[] = (await Promise.all(domains.map((d) => loadDomainChapters(d.id)))).flat()
import { allocateByWeight } from './mockBlueprint.ts'
import { exam } from './exam.ts'

describe('bundled content', () => {
  it('the generated index matches the full lesson and question files', () => {
    expect(chapterMeta.map((c) => c.id)).toEqual(chapters.map((c) => c.id).sort())
    expect(chapterMeta).toHaveLength(50)
    expect(questionMeta.map((q) => q.id).sort()).toEqual(questions.map((q) => q.id).sort())
  })

  it('has the 8 official domains with weights totalling 100%', () => {
    expect(domains.map((d) => d.id)).toEqual(['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'])
    expect(domains.reduce((s, d) => s + d.weightPercent, 0)).toBe(100)
  })

  it('every chapter and question cites sources that exist', () => {
    for (const c of chapters) for (const p of Object.values(c.parts)) for (const id of p.sourceIds) expect(getSource(id), `${c.id} → ${id}`).toBeDefined()
    for (const q of questions) for (const id of q.sourceIds) expect(getSource(id), `${q.id} → ${id}`).toBeDefined()
  })

  it('every question belongs to an existing chapter in its own domain', () => {
    const byId = new Map(chapters.map((c) => [c.id, c]))
    for (const q of questions) {
      const ch = byId.get(q.chapterId)
      expect(ch, q.id).toBeDefined()
      expect(ch!.domainId).toBe(q.domainId)
    }
  })

  it('every question has the right number of correct options and a rationale for each option', () => {
    for (const q of questions) {
      expect(q.options.filter((o) => o.isCorrect).length, q.id).toBe(q.selectCount)
      for (const o of q.options) expect(o.rationale.length, `${q.id}${o.id}`).toBeGreaterThan(0)
    }
  })

  it('only scores validated questions, and time-sensitive ones only after re-verification', () => {
    for (const q of questions.filter((x) => x.mockEligible)) {
      expect(q.status).toBe('validated')
      if (q.dependsOnTimeSensitiveFact) expect(q.factsVerifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})

describe('mock blueprint allocation', () => {
  it('allocates 70 items by official weight', () => {
    const a = allocateByWeight(domains, exam.totalItems)
    expect(Object.values(a).reduce((s, n) => s + n, 0)).toBe(70)
    expect(a).toEqual({ D1: 12, D2: 14, D3: 8, D4: 7, D5: 8, D6: 6, D7: 8, D8: 7 })
  })

  it('always sums to the requested total', () => {
    for (const total of [10, 20, 35, 60, 70, 100]) {
      const a = allocateByWeight(domains, total)
      expect(Object.values(a).reduce((s, n) => s + n, 0)).toBe(total)
    }
  })
})
