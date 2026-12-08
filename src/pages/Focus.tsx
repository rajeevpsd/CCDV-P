import { useState } from 'react'
import { Link } from 'react-router'
import { chaptersFor, domains } from '../data/meta.ts'
import { useProgress } from '../lib/progress.tsx'
import { validateFocusReport, validateImport, type FocusReport } from '../lib/exchange.ts'
import { analyseReport, compareReports, reportTemplate } from '../lib/focus.ts'
import { downloadJson, knownIds, readJsonFile } from '../lib/known.ts'
import { domainReadiness, MIN_EVIDENCE } from '../lib/stats.ts'
import { newId } from '../lib/random.ts'
import type { DomainId } from '../types/content'
import BandBadge from '../components/BandBadge.tsx'
import { Button, ButtonLink, Card, EmptyState, PageHeader, Pill } from '../components/ui.tsx'

type Tab = 'file' | 'manual' | 'app'

export default function Focus() {
  const p = useProgress()
  const reports = ((Array.isArray(p.settings.focusReports) ? p.settings.focusReports : []) as FocusReport[]).slice().sort((a, b) => b.takenOn.localeCompare(a.takenOn) || (b.importedAt ?? '').localeCompare(a.importedAt ?? ''))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = reports.find((r) => r.id === selectedId) ?? reports[0]
  const [tab, setTab] = useState<Tab>('file')
  const [errors, setErrors] = useState<string[]>([])
  const [pasted, setPasted] = useState('')

  const save = async (r: FocusReport) => {
    setErrors([])
    const rest = reports.filter((x) => x.id !== r.id)
    await p.setSetting('focusReports', [...rest, r])
    setSelectedId(r.id)
  }

  const fromValue = async (value: unknown) => {
    const errs: string[] = []
    const v = value as Record<string, unknown>
    if (v && typeof v === 'object' && v.format === 'ccdvp-progress-v1') {
      const res = validateImport(v, knownIds)
      if (!res.data) return setErrors(res.errors)
      if (!res.data.focusReports?.length) return setErrors(['This progress file has no score reports. Import it on the Progress page instead.'])
      for (const r of res.data.focusReports) await save(r)
      return
    }
    const r = validateFocusReport(v, 'report', errs)
    if (!r) return setErrors(errs)
    await save({ ...r, id: newId('report'), source: 'file', importedAt: new Date().toISOString() })
  }

  const remove = async (id: string) => {
    await p.setSetting('focusReports', reports.filter((r) => r.id !== id))
    setSelectedId(null)
  }

  const rows = selected ? analyseReport(selected, domains) : []
  const previous = selected ? reports.filter((r) => r.takenOn < selected.takenOn)[0] : undefined
  const delta = selected && previous ? compareReports(selected, previous) : {}
  const plan = rows.filter((r) => (r.priority ?? 0) > 0).slice(0, 3)

  return (
    <>
      <PageHeader title="Focus" intro="Bring in a score report and get a remediation plan ranked by exam weight and gap. The app only analyses the numbers you provide; it never fills in missing domains." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="How to add a report">
            {([['file', 'Import JSON'], ['manual', 'Enter manually'], ['app', 'Use my app results']] as const).map(([t, label]) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setErrors([]) }} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === t ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'}`}>{label}</button>
            ))}
          </div>
          <div className="mt-4" role="tabpanel">
            {tab === 'file' && (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300">Accepts a score report in the template format, or a CCDV-P Trainer progress file that contains score reports.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">
                    Choose JSON file
                    <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const r = await readJsonFile(f); if (r.ok) await fromValue(r.value); else setErrors([r.error]); e.target.value = '' }} />
                  </label>
                  <Button variant="secondary" onClick={() => downloadJson('ccdvp-score-report-template.json', reportTemplate)}>Download template</Button>
                </div>
                <label htmlFor="paste" className="mt-4 block text-sm font-medium">Or paste JSON</label>
                <textarea id="paste" value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} placeholder='{"takenOn": "2026-12-20", "domainPercentCorrect": {"D1": 68, "D2": 74}}' className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-navy-700 dark:bg-navy-800" />
                <Button className="mt-2" size="sm" disabled={!pasted.trim()} onClick={() => { try { void fromValue(JSON.parse(pasted)) } catch { setErrors(["That isn't valid JSON."]) } }}>Check and add</Button>
              </>
            )}
            {tab === 'manual' && <ManualForm onSave={(r) => void save(r)} setErrors={setErrors} />}
            {tab === 'app' && <AppReport onSave={(r) => void save(r)} />}
          </div>
          {errors.length > 0 && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-800 dark:text-rose-200">
              <p className="font-semibold">The report wasn't added:</p>
              <ul className="mt-1 list-disc pl-5">{errors.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold">Saved reports</h2>
          {reports.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {reports.map((r) => (
                <li key={r.id} className={`rounded-lg border p-2 text-sm ${selected?.id === r.id ? 'border-brand-500' : 'border-slate-200 dark:border-navy-700'}`}>
                  <button type="button" className="w-full text-left" onClick={() => setSelectedId(r.id)} aria-pressed={selected?.id === r.id}>
                    <span className="font-semibold">{r.label ?? 'Score report'}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{r.takenOn} · {r.source === 'app' ? 'from app results' : r.source === 'manual' ? 'entered manually' : 'imported'}{r.scaledScore ? ` · scaled ${r.scaledScore}` : ''}</span>
                  </button>
                  <button type="button" onClick={() => void remove(r.id)} className="mt-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400">Delete</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {!selected ? (
        <div className="mt-6"><EmptyState title="No report to analyse yet">Add one above. Without a report, Home and Progress still show readiness from your in-app answers.</EmptyState></div>
      ) : (
        <>
          <Card className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Weakness analysis: {selected.label ?? 'score report'} ({selected.takenOn})</h2>
              {previous && <span className="text-xs text-slate-500 dark:text-slate-400">Change compared with {previous.label ?? 'report'} of {previous.takenOn}</span>}
            </div>
            <div className="relative mt-3 overflow-x-auto">
              <table className="w-full min-w-[38rem] text-left text-sm">
                <caption className="sr-only">Domains ranked by priority</caption>
                <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="py-2">Domain</th>
                    <th scope="col" className="py-2 text-right">Weight</th>
                    <th scope="col" className="py-2 text-right">Reported</th>
                    {previous && <th scope="col" className="py-2 text-right">Change</th>}
                    <th scope="col" className="py-2 text-right">Gap to 75%</th>
                    <th scope="col" className="py-2 text-right">Priority</th>
                    <th scope="col" className="py-2 text-right">Band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                  {rows.map((r) => {
                    const c = delta[r.domain.id as DomainId]
                    return (
                      <tr key={r.domain.id}>
                        <td className="py-2 pr-2"><span className="mr-2 font-mono text-xs text-slate-500">{r.domain.id}</span>{r.domain.officialName}</td>
                        <td className="py-2 text-right tabular-nums">{r.domain.weightPercent}%</td>
                        <td className="py-2 text-right tabular-nums">{r.percent !== null ? `${r.percent}%` : '—'}</td>
                        {previous && <td className={`py-2 text-right tabular-nums ${c === undefined ? 'text-slate-400' : c >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{c === undefined ? '—' : `${c > 0 ? '+' : ''}${c}`}</td>}
                        <td className="py-2 text-right tabular-nums">{r.gap !== null ? r.gap : '—'}</td>
                        <td className="py-2 text-right font-semibold tabular-nums">{r.priority ?? '—'}</td>
                        <td className="py-2 text-right">{r.band === 'NOT IN REPORT' ? <Pill>NOT IN REPORT</Pill> : <BandBadge band={r.band} />}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Priority = exam weight × points below 75%. Domains not in the report are left out of the plan rather than guessed. Bands are study heuristics.</p>
          </Card>

          <h2 className="mt-8 mb-3 text-lg font-semibold">Remediation plan</h2>
          {plan.length === 0 ? (
            <EmptyState title="Every reported domain is at 75% or above">Keep your edge with Smart Mix practice and spaced review.</EmptyState>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {plan.map((r, i) => {
                const chs = chaptersFor(r.domain.id)
                const app = domainReadiness(p.answers, r.domain.id)
                return (
                  <Card key={r.domain.id}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-600 dark:text-accent-400">Priority {i + 1}</p>
                    <h3 className="mt-1 font-semibold">{r.domain.id} {r.domain.officialName}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      Why: reported {r.percent}%, {r.gap} points below 75%, and the domain is {r.domain.weightPercent}% of the exam.
                      {app.windowSize >= MIN_EVIDENCE ? ` In the app you're at ${app.accuracy}% over your last ${app.windowSize} answers.` : ' The app has too few answers in this domain to compare.'}
                    </p>
                    <h4 className="mt-3 text-sm font-semibold">1. Relearn</h4>
                    <ul className="mt-1 space-y-1 text-sm">
                      {chs.map((c) => (
                        <li key={c.id} className="flex items-center gap-2">
                          <Link to={`/learn/${c.id}`} className="flex-1 text-brand-600 hover:underline dark:text-brand-400">{c.id} {c.title}</Link>
                          {p.chapters[c.id]?.completedAt && <Pill tone="emerald">done</Pill>}
                        </li>
                      ))}
                    </ul>
                    <h4 className="mt-3 text-sm font-semibold">2. Practise</h4>
                    <div className="mt-2"><ButtonLink to={`/practice?domain=${r.domain.id}`} variant="secondary">Practise {r.domain.id}</ButtonLink></div>
                    <h4 className="mt-3 text-sm font-semibold">3. Retest</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300">When your in-app accuracy for {r.domain.id} is at 75% or above, take a coach-mode mock, then add your next report here to track the change.</p>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}

function ManualForm({ onSave, setErrors }: { onSave: (r: FocusReport) => void; setErrors: (e: string[]) => void }) {
  const [takenOn, setTakenOn] = useState('')
  const [label, setLabel] = useState('')
  const [scaled, setScaled] = useState('')
  const [vals, setVals] = useState<Record<string, string>>({})
  const submit = () => {
    const errs: string[] = []
    const domainPercentCorrect = Object.fromEntries(Object.entries(vals).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, Number(v)]))
    const r = validateFocusReport({ takenOn, scaledScore: scaled.trim() ? Number(scaled) : undefined, domainPercentCorrect }, 'report', errs)
    if (!r) return setErrors(errs)
    onSave({ ...r, id: newId('report'), label: label.trim() || 'Score report', source: 'manual', importedAt: new Date().toISOString() })
    setVals({})
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }}>
      <p className="text-sm text-slate-600 dark:text-slate-300">Copy the numbers from your report. Leave a domain blank if your report doesn't show it.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-sm">Name<input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Official attempt 1" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" /></label>
        <label className="text-sm">Date taken<input type="date" required value={takenOn} onChange={(e) => setTakenOn(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" /></label>
        <label className="text-sm">Scaled score (optional)<input type="number" min={100} max={1000} value={scaled} onChange={(e) => setScaled(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" /></label>
      </div>
      <fieldset className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <legend className="mb-1 text-sm font-medium">Percent correct by domain</legend>
        {domains.map((d) => (
          <label key={d.id} className="text-sm" title={d.officialName}>
            {d.id}
            <input type="number" min={0} max={100} step="0.1" value={vals[d.id] ?? ''} onChange={(e) => setVals({ ...vals, [d.id]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" />
          </label>
        ))}
      </fieldset>
      <Button type="submit" className="mt-4">Save report</Button>
    </form>
  )
}

function AppReport({ onSave }: { onSave: (r: FocusReport) => void }) {
  const { answers } = useProgress()
  const rows = domains.map((d) => domainReadiness(answers, d.id))
  const usable = rows.filter((r) => r.windowSize >= MIN_EVIDENCE && r.accuracy !== null)
  return (
    <div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Builds a report from your recent in-app answers. Only domains with at least {MIN_EVIDENCE} recent answers are included ({usable.length} of {domains.length} right now); the rest are left out.
      </p>
      <Button
        className="mt-3"
        disabled={!usable.length}
        onClick={() =>
          onSave({
            id: newId('report'),
            label: 'In-app snapshot',
            source: 'app',
            importedAt: new Date().toISOString(),
            takenOn: new Date().toISOString().slice(0, 10),
            domainPercentCorrect: Object.fromEntries(usable.map((r) => [r.domainId, r.accuracy as number])),
          })
        }
      >
        Create snapshot from app results
      </Button>
    </div>
  )
}
