import { useState } from 'react'
import { Inline } from './Markdown.tsx'
import Markdown from './Markdown.tsx'
import type { RevealItem } from '../data/lessonParts.ts'

/** Self-test list: each answer stays hidden until the learner asks for it. */
export default function RevealList({ items, ordered = true, markdown = false }: { items: RevealItem[]; ordered?: boolean; markdown?: boolean }) {
  const [shown, setShown] = useState<Set<number>>(new Set())
  const all = shown.size === items.length
  const toggle = (i: number) =>
    setShown((s) => {
      const n = new Set(s)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setShown(all ? new Set() : new Set(items.map((_, i) => i)))} className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
          {all ? 'Hide all answers' : 'Show all answers'}
        </button>
      </div>
      <ol className={`space-y-3 ${ordered ? '' : 'list-none'}`}>
        {items.map((it, i) => (
          <li key={i} className="rounded-xl border border-slate-200 p-4 dark:border-navy-700">
            {markdown ? <Markdown text={it.prompt} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" /> : <p className="text-[0.95rem] text-slate-800 dark:text-slate-200"><span className="mr-2 font-mono text-xs text-slate-400">{i + 1}.</span><Inline text={it.prompt} /></p>}
            <button type="button" aria-expanded={shown.has(i)} onClick={() => toggle(i)} className="mt-2 text-xs font-semibold text-accent-600 hover:underline dark:text-accent-400">
              {shown.has(i) ? 'Hide answer' : 'Show answer'}
            </button>
            {shown.has(i) && (
              <div className="mt-2 rounded-lg bg-accent-500/5 p-3 text-sm dark:bg-accent-500/10">
                {markdown ? <Markdown text={it.answer} className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0" /> : <Inline text={it.answer} />}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
