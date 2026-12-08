import { chapters, domains } from '../data/meta.ts'
import { coach, mockAdvice } from '../lib/coach.ts'
import { useProgress } from '../lib/progress.tsx'
import { ButtonLink, Card } from './ui.tsx'

export default function StudyCoach({ limit = 3, className = '' }: { limit?: number; className?: string }) {
  const p = useProgress()
  const { recommendations, readiness } = coach({ answers: p.answers, chapterProgress: p.chapters, mocks: p.mocks, domains, chapters })
  const fallback = chapters.find((c) => !p.chapters[c.id]?.completedAt)
  const list = recommendations.slice(0, limit)
  return (
    <Card className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Study Coach: today's priorities</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">Rule-based, not AI-generated</span>
      </div>
      {!p.ready ? (
        <p className="mt-3 text-sm text-slate-500">Loading your progress…</p>
      ) : list.length ? (
        <ol className="mt-4 space-y-3">
          {list.map((r, i) => (
            <li key={r.ruleId + r.title} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-navy-700">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.title}</p>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300"><span className="font-medium">Why: </span>{r.why}</p>
                <p className="mt-1 font-mono text-[0.7rem] text-slate-400">rule {r.ruleId}</p>
              </div>
              <ButtonLink to={r.action.to} variant={i === 0 ? 'primary' : 'secondary'}>{r.action.label}</ButtonLink>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          <p>No rule fires right now: nothing is due, no domain is below 70%, and every domain has been started.</p>
          {fallback && <div className="mt-3"><ButtonLink to={`/learn/${fallback.id}`}>Continue with {fallback.id}</ButtonLink></div>}
        </div>
      )}
      {p.ready && <p className="mt-4 text-xs text-slate-500 dark:text-slate-400"><span className="font-semibold">Mock exams: </span>{mockAdvice(readiness, p.mocks)}</p>}
    </Card>
  )
}
