import { chaptersFor, domains } from '../data/content.ts'
import { BuildStatus, Card, PageHeader } from '../components/ui.tsx'

export default function Learn() {
  return (
    <>
      <PageHeader
        title="Learn"
        intro="Lessons for every exam domain. Each chapter covers what to know, how it works, a worked example, a decision framework, exam signals, common traps and knowledge checks, with source labels on every part."
      />
      <BuildStatus phase="Phase 6">
        <p>The chapter reader, narration and completion tracking are being built. The full validated lesson library is listed below.</p>
      </BuildStatus>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {domains.map((d) => {
          const chs = chaptersFor(d.id)
          return (
            <Card key={d.id}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">
                  <span className="mr-2 font-mono text-xs text-slate-500 dark:text-slate-400">{d.id}</span>
                  {d.officialName}
                </h2>
                <span className="shrink-0 rounded-full bg-brand-500/10 px-2 py-0.5 text-xs font-semibold text-brand-600 dark:text-brand-400">{d.weightPercent}%</span>
              </div>
              <ol className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {chs.map((c) => (
                  <li key={c.id} className="flex gap-2">
                    <span className="font-mono text-xs leading-5 text-slate-400">{c.id.split('-')[1]}</span>
                    <span>{c.title}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )
        })}
      </div>
    </>
  )
}
