import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown, { toSpeech } from './Markdown.tsx'
import { domains } from '../data/meta.ts'
import { loadDomainChapters } from '../data/lessons.ts'
import { parseKnowledgeChecks, parseQuickRecall } from '../data/lessonParts.ts'

const chapters = (await Promise.all(domains.map((d) => loadDomainChapters(d.id)))).flat()

describe('lesson rendering', () => {
  it('renders every lesson part without leftover Markdown syntax', () => {
    for (const c of chapters) {
      for (const [key, part] of Object.entries(c.parts)) {
        const html = renderToStaticMarkup(<Markdown text={part.body} />)
        const text = html.replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/<code[\s\S]*?<\/code>/g, '')
        expect(text, `${c.id}.${key}`).not.toMatch(/\*\*|```|^\s*\|\s*-{3}/m)
        expect(html, `${c.id}.${key}`).not.toContain('<script')
      }
    }
  })

  it('renders tables, code blocks and source labels', () => {
    const html = renderToStaticMarkup(<Markdown text={'Intro [OFFICIAL ANTHROPIC DOCS]\n\n| A | B |\n|---|---|\n| 1 | `x` |\n\n```python\nprint(1)\n```\n\n- one\n  - nested'} />)
    expect(html).toContain('<table')
    expect(html).toContain('<pre')
    expect(html).toContain('OFFICIAL ANTHROPIC DOCS</span>')
    expect(html.match(/<ul/g)).toHaveLength(2)
  })

  it('parses every chapter\'s knowledge checks and quick recall into reveal items', () => {
    for (const c of chapters) {
      expect(parseKnowledgeChecks(c.parts.knowledgeChecks.body), c.id).not.toBeNull()
      expect(parseQuickRecall(c.parts.quickRecall.body), c.id).not.toBeNull()
    }
  })

  it('produces narration text without code, labels or Markdown symbols', () => {
    const s = toSpeech('**Bold** text [EXAM GUIDE]\n\n```ts\nconst a = 1\n```')
    expect(s).toBe('Bold text\nA code example is shown on screen.')
  })
})
