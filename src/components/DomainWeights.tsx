import { domains } from '../data/content.ts'

/** Horizontal bars of official domain weights (Exam Guide §5 blueprint table). */
export default function DomainWeights() {
  const max = Math.max(...domains.map((d) => d.weightPercent))
  return (
    <figure>
      <figcaption className="sr-only">Official exam domain weights</figcaption>
      <ul className="space-y-3">
        {domains.map((d) => (
          <li key={d.id}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium">
                <span className="mr-2 font-mono text-xs text-slate-500 dark:text-slate-400">{d.id}</span>
                {d.officialName}
              </span>
              <span className="tabular-nums text-slate-600 dark:text-slate-300">{d.weightPercent}%</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-navy-800" aria-hidden="true">
              <div className="h-2 rounded-full bg-gradient-to-r from-brand-600 to-accent-500" style={{ width: `${(d.weightPercent / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  )
}
