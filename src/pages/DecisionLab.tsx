import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import labFile from '../../content/data/decision-lab.json'
import { domains, getChapterMeta } from '../data/meta.ts'
import { useProgress } from '../lib/progress.tsx'
import { labPrompt, labRequests } from '../lib/tutor.ts'
import type { DomainId } from '../types/content'
import SourceList from '../components/SourceList.tsx'
import TutorButton from '../components/TutorButton.tsx'
import { Button, ButtonLink, Card, EmptyState, PageHeader, Pill } from '../components/ui.tsx'

export interface LabExercise {
  id: string
  domainIds: DomainId[]
  focus?: string[]
  scenario: string
  requirements: string[]
  constraints: string[]
  recommended: string
  alternatives: { approach: string; tradeOff: string }[]
  changedRequirement: string
  revisedRecommendation: string
  whyItChanged: string
  sourceIds: string[]
  relatedChapterIds?: string[]
}

export const exercises = labFile.exercises as LabExercise[]
const FOCUS_LABEL: Record<string, string> = {
  security: 'Security', reliability: 'Reliability', performance: 'Performance', maintainability: 'Maintainability', cost: 'Cost', 'operational-complexity': 'Operational complexity',
}

const doneSet = (v: unknown) => new Set(Array.isArray(v) ? (v as string[]) : [])

export default function DecisionLab() {
  const { exerciseId } = useParams()
  const ex = exerciseId ? exercises.find((e) => e.id === exerciseId) : undefined
  if (exerciseId) return ex ? <Exercise ex={ex} /> : <EmptyState title="Exercise not found"><ButtonLink to="/decision-lab">All exercises</ButtonLink></EmptyState>
  return <LabList />
}

function LabList() {
  const p = useProgress()
  const [domain, setDomain] = useState<DomainId | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const done = doneSet(p.settings.labDone)
  const list = exercises.filter((e) => (!domain || e.domainIds.includes(domain)) && (!focus || e.focus?.includes(focus)))
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-xs font-semibold ${active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800'}`
  return (
    <>
      <PageHeader
        title="Developer Decision Lab"
        intro="Scenarios that test implementation judgement. Decide what you'd build, compare it with the recommendation and its trade-offs, then see how the decision changes when a requirement changes."
      />
      <Card className="mb-6">
        <p className="text-sm text-slate-600 dark:text-slate-300">{done.size} of {exercises.length} exercises completed. Each one applies the decision framework of a lesson chapter and cites its sources.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by domain">
          <button type="button" className={chip(!domain)} onClick={() => setDomain(null)} aria-pressed={!domain}>All domains</button>
          {domains.map((d) => <button key={d.id} type="button" className={chip(domain === d.id)} onClick={() => setDomain(domain === d.id ? null : d.id)} aria-pressed={domain === d.id}>{d.id}</button>)}
        </div>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filter by focus">
          <button type="button" className={chip(!focus)} onClick={() => setFocus(null)} aria-pressed={!focus}>Any focus</button>
          {Object.entries(FOCUS_LABEL).map(([k, v]) => <button key={k} type="button" className={chip(focus === k)} onClick={() => setFocus(focus === k ? null : k)} aria-pressed={focus === k}>{v}</button>)}
        </div>
      </Card>
      {list.length === 0 ? (
        <EmptyState title="No exercises match these filters" />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {list.map((e) => (
            <li key={e.id}>
              <Link to={`/decision-lab/${e.id}`} className="block h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand-400 dark:border-navy-800 dark:bg-navy-900">
                <div className="flex flex-wrap items-center gap-1.5">
                  {e.domainIds.map((d) => <Pill key={d} tone="brand">{d}</Pill>)}
                  {e.focus?.map((f) => <Pill key={f}>{FOCUS_LABEL[f]}</Pill>)}
                  {done.has(e.id) && <Pill tone="emerald">Done</Pill>}
                </div>
                <p className="mt-2 line-clamp-3 text-sm text-slate-700 dark:text-slate-300">{e.scenario}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Exercise({ ex }: { ex: LabExercise }) {
  const p = useProgress()
  const [notes, setNotes] = useState('')
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const done = doneSet(p.settings.labDone)
  const idx = exercises.findIndex((e) => e.id === ex.id)
  const next = exercises[idx + 1]
  const chaptersFor = useMemo(() => (ex.relatedChapterIds ?? []).map((id) => getChapterMeta(id)).filter(Boolean), [ex])

  const finish = () => {
    if (!done.has(ex.id)) void p.setSetting('labDone', [...done, ex.id])
  }

  return (
    <article key={ex.id}>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-slate-500 dark:text-slate-400">
        <Link to="/decision-lab" className="hover:underline">Decision Lab</Link>
        <span className="mx-2">/</span>
        <span>{ex.id}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-1.5">
        {ex.domainIds.map((d) => <Pill key={d} tone="brand">{d} {domains.find((x) => x.id === d)?.officialName}</Pill>)}
        {ex.focus?.map((f) => <Pill key={f}>{FOCUS_LABEL[f]}</Pill>)}
        {done.has(ex.id) && <Pill tone="emerald">Done</Pill>}
      </div>

      <Card className="mt-4">
        <h1 className="text-lg font-semibold">Scenario</h1>
        <p className="mt-2 text-[0.95rem] text-slate-700 dark:text-slate-300">{ex.scenario}</p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold">Requirements</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{ex.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Constraints</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{ex.constraints.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
        {step === 1 && (
          <div className="mt-5">
            <label htmlFor="lab-notes" className="text-sm font-semibold">What would you build, and why? (optional)</label>
            <textarea id="lab-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Write your approach first. It stays on this screen and isn't saved." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => setStep(2)}>Show the recommendation</Button>
              <TutorButton label="Discuss with tutor" requests={labRequests} build={(r) => labPrompt(ex, r, false, notes)} />
            </div>
          </div>
        )}
      </Card>

      {step >= 2 && (
        <Card className="mt-4">
          <h2 className="font-semibold">Recommended approach</h2>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{ex.recommended}</p>
          {notes.trim() && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-navy-800"><span className="font-semibold">Your approach:</span> {notes}</p>}
          <h3 className="mt-4 text-sm font-semibold">Alternatives and trade-offs</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {ex.alternatives.map((a) => (
              <li key={a.approach} className="rounded-lg border border-slate-200 p-3 dark:border-navy-700">
                <p className="font-medium">{a.approach}</p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-300">{a.tradeOff}</p>
              </li>
            ))}
          </ul>
          {step === 2 && <Button className="mt-4" onClick={() => setStep(3)}>Change a requirement</Button>}
        </Card>
      )}

      {step >= 3 && (
        <Card className="mt-4 border-amber-300 dark:border-amber-700">
          <h2 className="font-semibold">The requirement changes</h2>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{ex.changedRequirement}</p>
          {step === 3 && (
            <>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Decide first: does the recommendation still hold, or what changes?</p>
              <Button className="mt-3" onClick={() => { setStep(4); finish() }}>Show the revised recommendation</Button>
            </>
          )}
        </Card>
      )}

      {step === 4 && (
        <Card className="mt-4">
          <h2 className="font-semibold">Revised recommendation</h2>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{ex.revisedRecommendation}</p>
          <h3 className="mt-4 text-sm font-semibold">Why the decision changed</h3>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{ex.whyItChanged}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {next ? <ButtonLink to={`/decision-lab/${next.id}`}>Next exercise</ButtonLink> : <ButtonLink to="/decision-lab">All exercises</ButtonLink>}
            <Button variant="secondary" onClick={() => { setStep(1); setNotes('') }}>Try again</Button>
            <TutorButton label="Discuss with tutor" requests={labRequests} build={(r) => labPrompt(ex, r, true, notes)} />
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <h2 className="text-sm font-semibold">Learn more</h2>
        <ul className="mt-1 text-sm">
          {chaptersFor.map((c) => <li key={c!.id}><Link to={`/learn/${c!.id}`} className="text-brand-600 hover:underline dark:text-brand-400">{c!.id} {c!.title}</Link></li>)}
        </ul>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-500 dark:text-slate-400">Sources ({ex.sourceIds.length})</summary>
          <SourceList ids={ex.sourceIds} />
        </details>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">The recommendations apply the chapter's decision framework. Judgement calls that the sources don't state directly are marked [EDUCATIONAL INFERENCE] in the chapter.</p>
      </Card>
    </article>
  )
}
