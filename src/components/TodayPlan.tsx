import { Link } from 'react-router'
import { chapters, domains, questionMeta } from '../data/meta.ts'
import { learningOrder } from '../lib/coach.ts'
import { buildPlan, dayNumber, isSavedPlan } from '../lib/plans.ts'
import { useProgress } from '../lib/progress.tsx'
import { localDay } from '../lib/stats.ts'
import { ButtonLink, Card } from './ui.tsx'

/** Home card: today's study-plan day, or an invitation to start a plan. */
export default function TodayPlan({ className = '' }: { className?: string }) {
  const p = useProgress()
  const saved = isSavedPlan(p.settings.studyPlan) ? p.settings.studyPlan : null
  if (!saved)
    return (
      <Card className={className}>
        <h2 className="font-semibold">Study plan</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Follow a 14-day intensive or 30-day standard schedule built from the exam weights and learning order.</p>
        <div className="mt-3"><ButtonLink to="/study-plan" variant="secondary">Choose a plan</ButtonLink></div>
      </Card>
    )
  const n = dayNumber(saved.startDate, localDay(new Date().toISOString()))
  const plan = buildPlan(saved.length, { chapters, questions: questionMeta, domains, learningOrder })
  const day = n >= 1 && n <= saved.length ? plan.days[n - 1] : null
  return (
    <Card className={className}>
      <h2 className="font-semibold">Study plan{day ? `: day ${n} of ${saved.length}` : ''}</h2>
      {day ? (
        <>
          <p className="mt-1 text-sm font-medium">{day.phase}: {day.title}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {day.tasks.slice(0, 3).map((t, i) => <li key={i}><Link to={t.to} className="text-brand-600 hover:underline dark:text-brand-400">{t.label}</Link></li>)}
          </ul>
          {day.tasks.length > 3 && <p className="mt-1 text-xs text-slate-500">and {day.tasks.length - 3} more</p>}
        </>
      ) : (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{n < 1 ? `Your plan starts on ${saved.startDate}.` : 'Your plan has finished. Start a new one or keep using the Study Coach.'}</p>
      )}
      <div className="mt-3"><ButtonLink to={day ? `/study-plan?day=${n}` : "/study-plan"} variant="secondary">Open plan</ButtonLink></div>
    </Card>
  )
}
