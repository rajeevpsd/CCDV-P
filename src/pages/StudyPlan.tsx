import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { chapters, domains, questionMeta } from '../data/meta.ts'
import { exam } from '../data/exam.ts'
import { loadDomainChapters } from '../data/lessons.ts'
import { glossary } from '../data/glossary.ts'
import { learningOrder } from '../lib/coach.ts'
import { addDays, buildPlan, dayNumber, isSavedPlan, readingMinutes, remediationPlan, type PlanLength, type SavedPlan } from '../lib/plans.ts'
import { domainReadiness, localDay, MIN_EVIDENCE } from '../lib/stats.ts'
import { useProgress } from '../lib/progress.tsx'
import type { Chapter, DomainId } from '../types/content'
import Markdown from '../components/Markdown.tsx'
import BandBadge from '../components/BandBadge.tsx'
import { Button, ButtonLink, Card, EmptyState, Loading, PageHeader, Pill, ProgressBar } from '../components/ui.tsx'

type Tab = 'plan' | 'remediation' | 'rapid' | 'final'
const TABS: [Tab, string][] = [['plan', 'My plan'], ['remediation', 'Remediation'], ['rapid', 'Rapid revision'], ['final', 'Last 24 hours']]

export default function StudyPlan() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find(([t]) => t === params.get('tab'))?.[0] ?? 'plan') as Tab
  return (
    <>
      <PageHeader
        title="Study plan"
        intro="Schedules built from the lessons, the exam weights and the recommended learning order, plus a remediation list from your own results. Rule-based, not AI-generated."
      />
      <div className="mb-6 flex flex-wrap gap-2 print:hidden" role="tablist" aria-label="Study plan sections">
        {TABS.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setParams(t === 'plan' ? {} : { tab: t })} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === t ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'}`}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'plan' && <PlanTab />}
        {tab === 'remediation' && <RemediationTab />}
        {tab === 'rapid' && <RapidTab />}
        {tab === 'final' && <FinalTab />}
      </div>
    </>
  )
}

function today() {
  return localDay(new Date().toISOString())
}

function PlanTab() {
  const p = useProgress()
  const saved = isSavedPlan(p.settings.studyPlan) ? (p.settings.studyPlan as SavedPlan) : null
  const [length, setLength] = useState<PlanLength>(saved?.length ?? 30)
  const [start, setStart] = useState(saved?.startDate ?? today())
  const preview = useMemo(() => buildPlan(saved?.length ?? length, { chapters, questions: questionMeta, domains, learningOrder }), [saved?.length, length])
  const examDate = typeof p.settings.examDate === 'string' ? p.settings.examDate : null

  const save = (plan: SavedPlan | null) => void p.setSetting('studyPlan', plan)
  const toggleDone = (day: number) => {
    if (!saved) return
    const done = saved.done.includes(day) ? saved.done.filter((d) => d !== day) : [...saved.done, day].sort((a, b) => a - b)
    save({ ...saved, done })
  }

  const current = saved ? dayNumber(saved.startDate, today()) : null
  const [params] = useSearchParams()
  const focusDay = Number(params.get('day')) || null
  useEffect(() => {
    if (focusDay) document.getElementById(`day-${focusDay}`)?.scrollIntoView({ block: 'start' })
  }, [focusDay])
  const totalMin = Object.values(preview.minutesByDomain).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6">
      {!saved ? (
        <Card>
          <h2 className="font-semibold">Start a plan</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Choose a length and a start date. You can tick off days and change or end the plan at any time.</p>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <fieldset>
              <legend className="text-sm font-medium">Length</legend>
              <div className="mt-1 flex gap-2">
                {([14, 30] as PlanLength[]).map((n) => (
                  <label key={n} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold ${length === n ? 'border-brand-600 bg-brand-600/10 text-brand-700 dark:text-brand-300' : 'border-slate-300 dark:border-navy-700'}`}>
                    <input type="radio" name="plan-length" className="sr-only" checked={length === n} onChange={() => setLength(n)} />
                    {n === 14 ? '14-day intensive' : '30-day standard'}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="text-sm font-medium">
              Start date
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-navy-700 dark:bg-navy-800" />
            </label>
            <Button disabled={!p.ready || !/^\d{4}-\d{2}-\d{2}$/.test(start)} onClick={() => save({ length, startDate: start, done: [] })}>Start this plan</Button>
          </div>
          {examDate && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Your exam date is {examDate}. A {length}-day plan starting {start} ends on {addDays(start, length - 1)}
              {addDays(start, length - 1) >= examDate ? ', which is on or after your exam date. Choose an earlier start or the 14-day plan.' : '.'}
            </p>
          )}
        </Card>
      ) : (
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{saved.length === 14 ? '14-day intensive plan' : '30-day standard plan'}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {saved.startDate} to {addDays(saved.startDate, saved.length - 1)} ·{' '}
                {current !== null && current < 1 ? `starts in ${1 - current} day${1 - current === 1 ? '' : 's'}` : current !== null && current > saved.length ? 'finished' : `today is day ${current}`}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => save(null)}>End plan</Button>
          </div>
          <div className="mt-3"><ProgressBar value={saved.done.length} max={saved.length} label={`${saved.done.length} of ${saved.length} days done`} tone="accent" /></div>
        </Card>
      )}

      <Card>
        <h2 className="font-semibold">Reading time by domain</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          About {Math.round(totalMin / 60)} hours of reading at {200} words a minute, plus practice. Compare each domain's share of reading with its exam weight. Remediation days then shift time toward your weakest, highest-weight domains.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr><th className="py-1.5">Domain</th><th className="py-1.5 text-right">Exam weight</th><th className="py-1.5 text-right">Reading</th><th className="py-1.5 text-right">Share</th></tr>
            </thead>
            <tbody>
              {domains.map((d) => {
                const m = preview.minutesByDomain[d.id] ?? 0
                return (
                  <tr key={d.id} className="border-t border-slate-100 dark:border-navy-800">
                    <td className="py-1.5"><span className="font-mono text-xs text-slate-500">{d.id}</span> {d.officialName}</td>
                    <td className="py-1.5 text-right tabular-nums">{d.weightPercent}%</td>
                    <td className="py-1.5 text-right tabular-nums">{m} min</td>
                    <td className="py-1.5 text-right tabular-nums">{Math.round((m / totalMin) * 100)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ol className="space-y-3" aria-label="Plan days">
        {preview.days.map((d) => {
          const done = saved?.done.includes(d.day) ?? false
          const isToday = current === d.day
          return (
            <li key={d.day} id={`day-${d.day}`}>
              <Card className={`!p-4 ${isToday ? 'ring-2 ring-accent-500/40' : ''}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">Day {d.day}</span>
                      {saved && <span className="text-xs text-slate-500 dark:text-slate-400">{addDays(saved.startDate, d.day - 1)}</span>}
                      <Pill tone={d.phase === 'Learn' ? 'brand' : d.phase === 'Remediate' ? 'amber' : d.phase === 'Final day' ? 'emerald' : 'accent'}>{d.phase}</Pill>
                      {isToday && <Pill tone="accent">Today</Pill>}
                      {done && <Pill tone="emerald">Done</Pill>}
                    </div>
                    <p className="mt-1 text-sm font-medium">{d.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Why: {d.why}</p>
                  </div>
                  {saved && (
                    <Button size="sm" variant={done ? 'ghost' : 'secondary'} onClick={() => toggleDone(d.day)} aria-pressed={done}>
                      {done ? 'Mark not done' : 'Mark day done'}
                    </Button>
                  )}
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {d.tasks.map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-slate-400" aria-hidden="true">•</span>
                      <Link to={t.to} className="min-w-0 flex-1 text-brand-600 hover:underline dark:text-brand-400">{t.label}</Link>
                      <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">~{t.minutes} min</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function RemediationTab() {
  const p = useProgress()
  const { items, lowEvidence } = useMemo(() => remediationPlan(p.answers, domains, chapters, p.chapters), [p.answers, p.chapters])
  if (!p.ready) return <Loading what="your results" />
  if (p.answers.length < MIN_EVIDENCE)
    return (
      <EmptyState title="Not enough results yet">
        <p>A personalised plan needs at least {MIN_EVIDENCE} answers in a domain. Start with the 24-question diagnostic (3 per domain), then keep practising.</p>
        <div className="mt-3"><ButtonLink to="/practice?set=diagnostic">Start the diagnostic</ButtonLink></div>
      </EmptyState>
    )
  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <Card>
          <h2 className="font-semibold">No domain with enough evidence is below 75%</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Keep the spaced reviews going, and build evidence in the domains listed below.</p>
        </Card>
      ) : (
        items.map((it, i) => (
          <Card key={it.domain.id}>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-700 dark:text-accent-300">Priority {i + 1}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{it.domain.id} {it.domain.officialName}</h2>
              <BandBadge band={it.readiness.band} />
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Why: {it.why}</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
              <li>
                Relearn {it.chapters.length === chapters.filter((c) => c.domainId === it.domain.id).length ? 'the domain' : 'the chapters you haven\'t completed'}:
                <ul className="mt-1 space-y-0.5">
                  {it.chapters.map((c) => (
                    <li key={c.id}><Link to={`/learn/${c.id}`} className="text-brand-600 hover:underline dark:text-brand-400">{c.id} {c.title}</Link> <span className="text-xs text-slate-500">~{readingMinutes(c)} min</span></li>
                  ))}
                </ul>
              </li>
              <li>Practise: <Link to={`/practice?domain=${it.domain.id}`} className="text-brand-600 hover:underline dark:text-brand-400">{it.domain.id} questions</Link>, then <Link to="/practice?set=incorrect" className="text-brand-600 hover:underline dark:text-brand-400">questions you got wrong</Link>.</li>
              <li>Retest: when your last {MIN_EVIDENCE}+ answers in {it.domain.id} are at 75% or above, take a coach-mode mock to confirm.</li>
            </ol>
          </Card>
        ))
      )}
      {lowEvidence.length > 0 && (
        <Card>
          <h2 className="font-semibold">Not enough evidence yet</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">These domains have fewer than {MIN_EVIDENCE} recent answers, so they aren't ranked. Practise them to get a reliable reading.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {lowEvidence.map((r) => (
              <li key={r.domainId}><ButtonLink to={`/practice?domain=${r.domainId}`} variant="secondary">{r.domainId}: {r.windowSize} answers</ButtonLink></li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function RapidTab() {
  const p = useProgress()
  const order = useMemo(() => {
    // Weakest first where evidence exists, then by exam weight.
    const score = (id: DomainId) => {
      const r = domainReadiness(p.answers, id)
      return r.windowSize >= MIN_EVIDENCE ? (r.accuracy ?? 0) : 1000 - domains.find((d) => d.id === id)!.weightPercent
    }
    return [...domains].sort((a, b) => score(a.id) - score(b.id))
  }, [p.answers])
  const [open, setOpen] = useState<DomainId | null>(null)
  return (
    <div className="space-y-3">
      <Card className="print:hidden">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          The must-remember facts and exam decision signals from every chapter, in one place. Domains are ordered weakest first where you have at least {MIN_EVIDENCE} answers, then by exam weight. Open a domain to read it.
        </p>
        <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => window.print()}>Print or save as PDF</Button></div>
      </Card>
      {order.map((d) => (
        <Card key={d.id} className="!p-4">
          <button type="button" className="flex w-full items-center gap-2 text-left" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>
            <span className="font-mono text-xs text-slate-500">{d.id}</span>
            <span className="min-w-0 flex-1 font-semibold">{d.officialName}</span>
            <span className="text-xs text-slate-500">{d.weightPercent}%</span>
            <BandBadge band={domainReadiness(p.answers, d.id).band} />
          </button>
          {open === d.id && <RapidDomain domainId={d.id} />}
        </Card>
      ))}
    </div>
  )
}

function RapidDomain({ domainId }: { domainId: DomainId }) {
  const [list, setList] = useState<Chapter[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadDomainChapters(domainId).then(setList, (e: unknown) => setError(String(e)))
  }, [domainId])
  if (error) return <p className="mt-3 text-sm text-rose-600">Couldn't load this domain: {error}</p>
  if (!list) return <Loading what="revision notes" />
  return (
    <div className="mt-4 space-y-6">
      {list.map((c) => (
        <section key={c.id} aria-labelledby={`rr-${c.id}`}>
          <h3 id={`rr-${c.id}`} className="font-semibold"><Link to={`/learn/${c.id}`} className="hover:underline">{c.id} {c.title}</Link></h3>
          <h4 className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Must remember</h4>
          <Markdown text={c.parts.mustRemember.body} />
          <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Exam decision signals</h4>
          <Markdown text={c.parts.examSignals.body} />
        </section>
      ))}
    </div>
  )
}

function FinalTab() {
  const p = useProgress()
  const stored = p.settings.last24Checked
  const [checked, setChecked] = useState<Set<string>>(new Set())
  // Local state so a tick shows at once; the saved value loads in when ready.
  useEffect(() => setChecked(new Set(Array.isArray(stored) ? (stored as string[]) : [])), [stored])
  const weakest = useMemo(() => {
    const rows = domains.map((d) => ({ d, r: domainReadiness(p.answers, d.id) })).filter((x) => x.r.windowSize >= MIN_EVIDENCE)
    return rows.sort((a, b) => (a.r.accuracy ?? 0) - (b.r.accuracy ?? 0)).slice(0, 2).map((x) => x.d)
  }, [p.answers])
  const confusions = glossary.filter((t) => t.confusedWith?.length).length
  const perItem = Math.round((exam.durationMinutes * 60) / exam.totalItems)

  const items: { id: string; text: React.ReactNode; source?: string }[] = [
    { id: 'format', text: <>Know the format: {exam.totalItems} questions ({exam.scoredItems} scored, {exam.unscoredItems} unscored) in {exam.durationMinutes} minutes, scenario-based multiple choice and multiple response. The passing score is {exam.passingScore} on a scale to {exam.scoreScaleMax}.</>, source: 'Exam Guide §4 and §8' },
    { id: 'pace', text: <>Pacing: {exam.durationMinutes} minutes for {exam.totalItems} questions is about {Math.floor(perItem / 60)} minute {perItem % 60} seconds each. Mark long questions and come back to them.</> },
    { id: 'no-new', text: <>Don't start new chapters. Today is for recall, not new material.</> },
    {
      id: 'weak',
      text: weakest.length ? (
        <>Skim the <Link className="text-brand-600 hover:underline dark:text-brand-400" to="/study-plan?tab=rapid">rapid revision notes</Link> for your two weakest domains: {weakest.map((d) => `${d.id} ${d.officialName}`).join(' and ')}.</>
      ) : (
        <>Skim the <Link className="text-brand-600 hover:underline dark:text-brand-400" to="/study-plan?tab=rapid">rapid revision notes</Link>, starting with D2 and D1, the two highest-weight domains.</>
      ),
    },
    { id: 'incorrect', text: <>Redo the <Link className="text-brand-600 hover:underline dark:text-brand-400" to="/practice?set=incorrect">questions you got wrong</Link> and read each explanation, including why the other options are wrong.</> },
    { id: 'confusions', text: <>Review the {confusions} glossary terms with a "commonly confused with" note in the <Link className="text-brand-600 hover:underline dark:text-brand-400" to="/glossary">Glossary</Link>.</> },
    { id: 'signals', text: <>Re-read the exam decision signals: words in a scenario such as "irreversible", "untrusted content", "at scale" or "lowest cost" usually point to the deciding constraint.</> },
    { id: 'logistics', text: <>Check the time, place or online-proctoring requirements in your exam registration, and test your setup if you're taking it online.</> },
    { id: 'rest', text: <>Stop studying early and sleep. No mock exam today.</> },
  ]
  const toggle = (id: string) => {
    const next = new Set(checked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setChecked(next)
    void p.setSetting('last24Checked', [...next])
  }
  return (
    <Card>
      <h2 className="font-semibold">Last-24-hours checklist</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Ticks are saved in this browser.</p>
      <ul className="mt-4 space-y-3">
        {items.map((it) => (
          <li key={it.id}>
            <label className="flex gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={checked.has(it.id)} onChange={() => toggle(it.id)} disabled={!p.ready} />
              <span className={checked.has(it.id) ? 'text-slate-500 line-through' : ''}>
                {it.text}
                {it.source && <span className="ml-1 text-xs text-slate-500">[EXAM GUIDE: {it.source}]</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => { setChecked(new Set()); void p.setSetting('last24Checked', []) }} disabled={!checked.size}>Clear ticks</Button>
      </div>
    </Card>
  )
}
