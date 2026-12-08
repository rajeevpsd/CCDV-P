// A small Markdown renderer for the bundled lesson content. It builds React elements
// directly (no HTML injection) and supports the subset the content uses: paragraphs,
// headings, nested lists, tables, fenced code, block quotes, bold, italic, inline code,
// links and source-label tags such as [OFFICIAL ANTHROPIC DOCS].
import { Fragment, useState, type ReactNode } from 'react'
import type { SourceLabel } from '../types/content'

const LABELS: readonly SourceLabel[] = ['EXAM GUIDE', 'LEARNING MODULE', 'OFFICIAL ANTHROPIC DOCS', 'EDUCATIONAL INFERENCE', 'SOURCE GAP', 'EXTERNAL STANDARD']

const labelStyle: Record<SourceLabel, string> = {
  'EXAM GUIDE': 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
  'LEARNING MODULE': 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'OFFICIAL ANTHROPIC DOCS': 'bg-accent-500/10 text-accent-600 dark:text-accent-400',
  'EDUCATIONAL INFERENCE': 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  'SOURCE GAP': 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  'EXTERNAL STANDARD': 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
}

export function SourceLabelBadge({ label }: { label: SourceLabel }) {
  return <span className={`mx-0.5 inline-block rounded px-1.5 py-px align-middle text-[0.65rem] font-semibold tracking-wide ${labelStyle[label]}`}>{label}</span>
}

const INLINE = new RegExp(
  [
    '(`[^`]+`)', // 1 code
    '(\\*\\*[^*]+(?:\\*(?!\\*)[^*]*)*\\*\\*)', // 2 bold
    '(\\[(?:' + LABELS.join('|') + ')\\])', // 3 label
    '(\\[[^\\]]+\\]\\((?:https?:)[^)\\s]+\\))', // 4 link
    '((?<![\\w*])\\*(?!\\s)[^*\\n]+?(?<!\\s)\\*(?![\\w*]))', // 5 italic
  ].join('|'),
  'g',
)

export function Inline({ text }: { text: string }): ReactNode {
  const out: ReactNode[] = []
  let last = 0
  let k = 0
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0
    if (i > last) out.push(text.slice(last, i))
    const [tok, code, bold, label, link, ital] = m
    if (code) out.push(<code key={k++} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-800 dark:bg-navy-800 dark:text-slate-100">{code.slice(1, -1)}</code>)
    else if (bold) out.push(<strong key={k++} className="font-semibold text-slate-900 dark:text-white"><Inline text={bold.slice(2, -2)} /></strong>)
    else if (label) out.push(<SourceLabelBadge key={k++} label={label.slice(1, -1) as SourceLabel} />)
    else if (link) {
      const lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(link)!
      out.push(<a key={k++} href={lm[2]} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline underline-offset-2 dark:text-brand-400">{lm[1]}</a>)
    } else if (ital) out.push(<em key={k++}><Inline text={ital.slice(1, -1)} /></em>)
    else out.push(tok)
    last = i + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out}</>
}

type ListItem = { text: string[]; children: ListBlock[] }
type ListBlock = { kind: 'list'; ordered: boolean; start: number; items: ListItem[] }
type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'h'; level: number; text: string }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'quote'; lines: string[] }
  | ListBlock

const LIST_RE = /^(\s*)([-*]|\d+\.)\s+(.*)$/
const splitRow = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))

function parseList(lines: string[], start: number): [ListBlock, number] {
  const first = LIST_RE.exec(lines[start])!
  const baseIndent = first[1].length
  const ordered = /\d/.test(first[2])
  const block: ListBlock = { kind: 'list', ordered, start: ordered ? parseInt(first[2], 10) : 1, items: [] }
  let i = start
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      const next = lines[i + 1]
      const nm = next ? LIST_RE.exec(next) : null
      if (nm && nm[1].length >= baseIndent) {
        i++
        continue
      }
      break
    }
    const m = LIST_RE.exec(line)
    const indent = line.length - line.trimStart().length
    if (m && indent === baseIndent) {
      if (/\d/.test(m[2]) !== ordered) break
      block.items.push({ text: [m[3]], children: [] })
      i++
    } else if (m && indent > baseIndent && block.items.length) {
      const [child, ni] = parseList(lines, i)
      block.items[block.items.length - 1].children.push(child)
      i = ni
    } else if (!m && indent > baseIndent && block.items.length) {
      block.items[block.items.length - 1].text.push(line.trim())
      i++
    } else break
  }
  return [block, i]
}

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const fence = /^\s*```(\w*)/.exec(line)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++])
      i++
      blocks.push({ kind: 'code', lang: fence[1], code: body.join('\n') })
      continue
    }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]))
      blocks.push({ kind: 'table', head, rows })
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) {
      blocks.push({ kind: 'h', level: h[1].length, text: h[2] })
      i++
      continue
    }
    if (/^\s*>\s?/.test(line)) {
      const q: string[] = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''))
      blocks.push({ kind: 'quote', lines: q })
      continue
    }
    if (LIST_RE.test(line)) {
      const [list, ni] = parseList(lines, i)
      blocks.push(list)
      i = ni
      continue
    }
    const p: string[] = []
    while (i < lines.length && lines[i].trim() && !LIST_RE.test(lines[i]) && !/^\s*(```|#{1,6}\s|>|\|)/.test(lines[i])) p.push(lines[i++].trim())
    if (!p.length) p.push(lines[i++].trim())
    blocks.push({ kind: 'p', lines: p })
  }
  return blocks
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((l, n) => (
        <Fragment key={n}>
          {n > 0 && <br />}
          <Inline text={l} />
        </Fragment>
      ))}
    </>
  )
}

function List({ block }: { block: ListBlock }) {
  const Tag = block.ordered ? 'ol' : 'ul'
  return (
    <Tag start={block.ordered && block.start !== 1 ? block.start : undefined} className={`my-3 space-y-1.5 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'} marker:text-slate-400`}>
      {block.items.map((it, n) => (
        <li key={n} className="pl-1">
          <Lines lines={it.text} />
          {it.children.map((c, m) => (
            <List key={m} block={c} />
          ))}
        </li>
      ))}
    </Tag>
  )
}

export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="my-4 overflow-hidden rounded-xl border border-slate-200 bg-navy-950 dark:border-navy-700">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-xs text-slate-400">
        <span className="font-mono">{lang || 'code'}</span>
        <button type="button" onClick={copy} className="rounded px-2 py-0.5 font-medium text-slate-300 hover:bg-white/10 hover:text-white">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[0.8rem] leading-relaxed text-slate-100"><code>{code}</code></pre>
    </div>
  )
}

export function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'p':
      return <p className="my-3 leading-relaxed"><Lines lines={block.lines} /></p>
    case 'h': {
      const Tag = (`h${Math.min(6, block.level + 2)}`) as 'h3'
      return <Tag className="mt-5 mb-2 font-semibold text-slate-900 dark:text-white"><Inline text={block.text} /></Tag>
    }
    case 'code':
      return <CodeBlock code={block.code} lang={block.lang} />
    case 'quote':
      return <blockquote className="my-3 border-l-4 border-accent-500/60 pl-4 text-slate-600 dark:text-slate-300"><Lines lines={block.lines} /></blockquote>
    case 'list':
      return <List block={block} />
    case 'table':
      return (
        <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-navy-700">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800">
              <tr>{block.head.map((c, n) => <th key={n} scope="col" className="px-3 py-2 font-semibold"><Inline text={c} /></th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-navy-700">
              {block.rows.map((r, n) => (
                <tr key={n}>{r.map((c, m) => <td key={m} className="px-3 py-2 align-top"><Inline text={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

export default function Markdown({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`text-[0.95rem] text-slate-700 dark:text-slate-300 ${className}`}>
      {parseBlocks(text).map((b, n) => <BlockView key={n} block={b} />)}
    </div>
  )
}

/** Plain text for browser narration: code and tables are announced, not read out. */
export function toSpeech(md: string): string {
  return parseBlocks(md)
    .map((b) => {
      switch (b.kind) {
        case 'code':
          return 'A code example is shown on screen.'
        case 'table':
          return 'A table is shown on screen.'
        case 'h':
          return b.text
        case 'p':
        case 'quote':
          return b.lines.join(' ')
        case 'list': {
          const flat = (l: ListBlock): string[] => l.items.flatMap((it) => [it.text.join(' '), ...it.children.flatMap(flat)])
          return flat(b).join('. ')
        }
      }
    })
    .join('\n')
    .replace(new RegExp('\\[(?:' + LABELS.join('|') + ')\\]', 'g'), '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`_]/g, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/([.!?:;,])[.,;:]+/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +\n/g, '\n')
    .trim()
}
