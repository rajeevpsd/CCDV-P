import { useMemo, useState, type ReactNode } from 'react'
import { domains } from '../data/meta.ts'
import { getTerm, glossary } from '../data/glossary.ts'
import type { DomainId, GlossaryTerm } from '../types/content'
import SourceList from '../components/SourceList.tsx'
import { Card, EmptyState, PageHeader, Pill } from '../components/ui.tsx'

function matches(t: GlossaryTerm, q: string) {
  if (!q) return true
  const s = q.toLowerCase()
  return t.term.toLowerCase().includes(s) || t.definition.toLowerCase().includes(s) || (t.developerNote ?? '').toLowerCase().includes(s)
}

export default function Glossary() {
  const [query, setQuery] = useState('')
  const [domain, setDomain] = useState<DomainId | null>(null)
  const list = useMemo(() => glossary.filter((t) => matches(t, query.trim()) && (!domain || t.domainIds.includes(domain))), [query, domain])

  const jump = (id: string) => {
    setQuery('')
    setDomain(null)
    requestAnimationFrame(() => {
      const el = document.getElementById(id)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.focus({ preventScroll: true })
    })
  }

  return (
    <>
      <PageHeader title="Glossary" intro={`${glossary.length} terms from the lessons, each with its sources. Use "often confused with" to separate terms that look alike.`} />
      <Card className="mb-6">
        <label htmlFor="glossary-search" className="text-sm font-semibold">Search terms</label>
        <input
          id="glossary-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="For example: caching, traceparent, worktree"
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800"
        />
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by domain">
          <FilterChip on={!domain} onClick={() => setDomain(null)}>All domains</FilterChip>
          {domains.map((d) => (
            <FilterChip key={d.id} on={domain === d.id} onClick={() => setDomain(domain === d.id ? null : d.id)} title={d.officialName}>{d.id}</FilterChip>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400" role="status">{list.length} of {glossary.length} terms shown</p>
      </Card>

      {list.length === 0 ? (
        <EmptyState title="No terms match">Try a shorter search or another domain.</EmptyState>
      ) : (
        <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((t) => (
            <div key={t.id} id={t.id} tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm outline-none focus:ring-2 focus:ring-accent-500 dark:border-navy-800 dark:bg-navy-900">
              <dt className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold">{t.term}</span>
                {t.domainIds.map((d) => <Pill key={d} tone="brand">{d}</Pill>)}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t.definition}</dd>
              {t.developerNote && <dd className="mt-2 rounded-lg bg-accent-500/5 px-3 py-2 text-sm text-slate-700 dark:bg-accent-500/10 dark:text-slate-300"><span className="font-semibold">Developer note: </span>{t.developerNote}</dd>}
              {t.confusedWith?.map((c) => {
                const other = getTerm(c.termId)
                return other ? (
                  <dd key={c.termId} className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">Often confused with </span>
                    <button type="button" onClick={() => jump(other.id)} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">{other.term}</button>: {c.distinction}
                  </dd>
                ) : null
              })}
              {t.relatedTermIds && t.relatedTermIds.length > 0 && (
                <dd className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Related:</span>
                  {t.relatedTermIds.map((r) => {
                    const rt = getTerm(r)
                    return rt ? (
                      <button key={r} type="button" onClick={() => jump(r)} className="rounded-full border border-slate-300 px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-200 dark:hover:bg-navy-800">{rt.term}</button>
                    ) : null
                  })}
                </dd>
              )}
              <dd className="mt-3 border-t border-slate-100 pt-2 dark:border-navy-800"><SourceList ids={t.sourceIds} compact /></dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

function FilterChip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} title={title} className={`rounded-full border px-3 py-1 text-sm font-medium ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-200 dark:hover:bg-navy-800'}`}>
      {children}
    </button>
  )
}
