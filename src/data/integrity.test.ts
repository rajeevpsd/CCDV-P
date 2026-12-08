// Phase 8 quality gate: content integrity and security checks that run in CI.
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { domains } from './meta.ts'
import { questions } from './questionBank.ts'
import { loadDomainChapters } from './lessons.ts'
import { getSource } from './sources.ts'
import { glossary } from './glossary.ts'
import { partOrder } from './lessonParts.ts'
import { allocateByWeight } from './mockBlueprint.ts'
import { exam } from './exam.ts'
import lab from '../../content/data/decision-lab.json'
import type { Chapter } from '../types/content'

const ROOT = resolve(import.meta.dirname, '../..')
const chapters: Chapter[] = (await Promise.all(domains.map((d) => loadDomainChapters(d.id)))).flat()

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

describe('blueprint matches the Exam Guide', () => {
  it('has the official domain weights', () => {
    // Exam Guide v1.0 domain weights, D1 to D8.
    expect(domains.map((d) => [d.id, d.weightPercent])).toEqual([
      ['D1', 17], ['D2', 20], ['D3', 12], ['D4', 10], ['D5', 12], ['D6', 8], ['D7', 11], ['D8', 10],
    ])
    expect(exam).toMatchObject({ totalItems: 70, scoredItems: 60, durationMinutes: 120, passingScore: 720, scoreScaleMax: 1000 })
  })
  it('the mock pool can fill a full blueprint form from eligible questions', () => {
    const alloc = allocateByWeight(domains, exam.totalItems)
    for (const d of domains) {
      const eligible = questions.filter((q) => q.domainId === d.id && q.mockEligible).length
      expect(eligible, d.id).toBeGreaterThanOrEqual(alloc[d.id])
    }
  })
})

describe('lessons are complete', () => {
  it('every chapter has every lesson part, with text and sources', () => {
    expect(chapters).toHaveLength(50)
    for (const c of chapters)
      for (const { key } of partOrder) {
        const part = c.parts[key]
        expect(part?.body?.trim().length, `${c.id} ${key}`).toBeGreaterThan(40)
        expect(part.sourceIds.length, `${c.id} ${key}`).toBeGreaterThan(0)
      }
  })
  it('every domain has chapters and questions', () => {
    for (const d of domains) {
      expect(chapters.filter((c) => c.domainId === d.id).length, d.id).toBeGreaterThan(0)
      expect(questions.filter((q) => q.domainId === d.id).length, d.id).toBeGreaterThan(0)
    }
  })
})

describe('question quality', () => {
  it('has unique IDs, a scenario, an explanation and a developer decision', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length)
    for (const q of questions) {
      expect(q.scenario.length, q.id).toBeGreaterThan(60)
      expect(q.explanation.length, q.id).toBeGreaterThan(40)
      expect(q.developerDecision.length, q.id).toBeGreaterThan(10)
      expect(q.examLesson.length, q.id).toBeGreaterThan(10)
    }
  })
  it('does not put the correct answer in a predictable position', () => {
    const counts: Record<string, number> = {}
    let single = 0
    for (const q of questions.filter((x) => x.type === 'single')) {
      single++
      const pos = q.options.findIndex((o) => o.isCorrect)
      counts[pos] = (counts[pos] ?? 0) + 1
    }
    // Four positions: none should hold more than 35% of correct answers.
    for (const n of Object.values(counts)) expect(n / single).toBeLessThan(0.35)
  })
  it('does not make the correct option the longest one too often', () => {
    const single = questions.filter((x) => x.type === 'single')
    const longest = single.filter((q) => {
      const max = Math.max(...q.options.map((o) => o.text.length))
      return q.options.find((o) => o.isCorrect)!.text.length === max
    }).length
    expect(longest / single.length).toBeLessThan(0.5)
  })
})

describe('glossary and Decision Lab references', () => {
  it('glossary links resolve', () => {
    const ids = new Set(glossary.map((t) => t.id))
    for (const t of glossary) {
      for (const r of t.relatedTermIds ?? []) expect(ids.has(r), `${t.id} -> ${r}`).toBe(true)
      for (const c of t.confusedWith ?? []) expect(ids.has(c.termId), `${t.id} -> ${c.termId}`).toBe(true)
    }
  })
  it('Decision Lab exercises cite existing sources and chapters', () => {
    const chapterIds = new Set(chapters.map((c) => c.id))
    for (const x of lab.exercises) {
      for (const s of x.sourceIds) expect(getSource(s), `${x.id} ${s}`).toBeDefined()
      for (const c of x.relatedChapterIds ?? []) expect(chapterIds.has(c), `${x.id} ${c}`).toBe(true)
      expect(x.alternatives.length).toBeGreaterThan(0)
    }
  })
})

describe('security and provenance', () => {
  const files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'content', 'data')), join(ROOT, 'index.html'), join(ROOT, 'vite.config.ts')]
    .filter((f) => /\.(ts|tsx|json|html|css|md)$/.test(f) && !f.endsWith('integrity.test.ts'))
  it('contains no API keys or credentials', () => {
    const secret = /(sk-ant-[A-Za-z0-9_-]{10,}|ANTHROPIC_API_KEY\s*[=:]|x-api-key\s*[:=]\s*['"][^'"]+|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/
    for (const f of files) expect(secret.test(readFileSync(f, 'utf8')), f).toBe(false)
  })
  it('makes no network calls to AI services from the browser', () => {
    for (const f of files.filter((x) => /\.(ts|tsx)$/.test(x))) {
      const t = readFileSync(f, 'utf8')
      expect(/api\.anthropic\.com|fetch\(\s*['"`]https?:/.test(t), f).toBe(false)
    }
  })
  it('contains no CCAR-P certification content', () => {
    for (const f of files) expect(/CCAR/i.test(readFileSync(f, 'utf8')), f).toBe(false)
  })
})
