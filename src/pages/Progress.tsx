import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { chapters, chaptersFor, domains } from '../data/meta.ts'
import { useProgress } from '../lib/progress.tsx'
import { buildExport, validateImport, type ImportResult } from '../lib/exchange.ts'
import { downloadJson, knownIds, readJsonFile } from '../lib/known.ts'
import { domainReadiness, localDay, MIN_EVIDENCE, pct, READINESS_WINDOW, studyStreak, weightedReadiness } from '../lib/stats.ts'
import type { AnswerRecord } from '../lib/db.ts'
import BandBadge from '../components/BandBadge.tsx'
import Dialog from '../components/Dialog.tsx'
import StudyCoach from '../components/StudyCoach.tsx'
import { Button, Card, EmptyState, PageHeader, Pill, ProgressBar, Stat } from '../components/ui.tsx'

const modeLabel: Record<AnswerRecord['mode'], string> = { practice: 'Practice', diagnostic: 'Diagnostic', 'mock-exam': 'Mock (exam conditions)', 'mock-coach': 'Mock (coach)' }

function trend(answers: AnswerRecord[]) {
  const recent = answers.slice(-READINESS_WINDOW)
  const before = answers.slice(-2 * READINESS_WINDOW, -READINESS_WINDOW)
  if (recent.length < MIN_EVIDENCE || before.length < MIN_EVIDENCE) return null
  return (pct(recent.filter((a) => a.correct).length, recent.length) ?? 0) - (pct(before.filter((a) => a.correct).length, before.length) ?? 0)
}

export default function Progress() {
  const p = useProgress()
  const fileRef = useRef<HTMLInputElement>(null)
  const [imported, setImported] = useState<ImportResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetText, setResetText] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const weights = Object.fromEntries(domains.map((d) => [d.id, d.weightPercent]))
  const rows = domains.map((d) => ({ d, r: domainReadiness(p.answers, d.id), t: trend(p.answers.filter((a) => a.domainId === d.id)) }))
  const weighted = weightedReadiness(rows.map((x) => x.r), weights)
  const completed = chapters.filter((c) => p.chapters[c.id]?.completedAt).length
  const listened = chapters.filter((c) => p.chapters[c.id]?.listenedAt).length
  const submitted = p.mocks.filter((m) => m.status === 'submitted')
  const byMode = (Object.keys(modeLabel) as AnswerRecord['mode'][]).map((m) => {
    const list = p.answers.filter((a) => a.mode === m)
    return { m, n: list.length, acc: pct(list.filter((a) => a.correct).length, list.length) }
  })

  // Revision history: the last 14 days of activity.
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (13 - i))
    return localDay(d.toISOString())
  })
  const perDay = days.map((day) => ({
    day,
    answers: p.answers.filter((a) => localDay(a.answeredAt) === day).length,
    chapters: Object.values(p.chapters).filter((c) => c.completedAt && localDay(c.completedAt) === day).length,
    mocks: submitted.filter((m) => m.submittedAt && localDay(m.submittedAt) === day).length,
  }))
  const maxAnswers = Math.max(1, ...perDay.map((x) => x.answers))
  const streak = studyStreak([...p.answers.map((a) => a.answeredAt), ...Object.values(p.chapters).map((c) => c.lastOpenedAt), ...p.mocks.map((m) => m.updatedAt)])

  const onFile = async (f: File | undefined) => {
    setFileError(null)
    setImported(null)
    if (!f) return
    const r = await readJsonFile(f)
    if (!r.ok) return setFileError(r.error)
    setImported(validateImport(r.value, knownIds))
  }

  const doImport = async (mode: 'merge' | 'replace') => {
    if (!imported?.data || importing) return
    setImporting(true)
    try {
      await p.importData(imported.data, mode)
    } finally {
      setImporting(false)
    }
    setNotice(`Imported ${imported.data.attempts.length} answers, ${imported.data.chapterProgress?.length ?? 0} chapter records, ${imported.data.mockAttempts?.length ?? 0} mock attempts (${mode === 'merge' ? 'merged with' : 'replacing'} your existing data).`)
    setImported(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <>
      <PageHeader title="Progress" intro="Everything you've done in the app, saved in this browser. Export it to keep a backup or move to another computer." />
      {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Chapters completed" value={`${completed}/${chapters.length}`} hint={`${listened} listened to`} />
        <Stat label="Answers" value={p.answers.length} hint={`${new Set(p.answers.map((a) => a.questionId)).size} different questions`} />
        <Stat label="Accuracy" value={p.answers.length ? `${pct(p.answers.filter((a) => a.correct).length, p.answers.length)}%` : '—'} />
        <Stat label="Mock exams" value={submitted.length} />
        <Stat label="Weighted readiness" value={weighted !== null ? `${weighted}%` : '—'} hint={weighted === null ? `Needs ${MIN_EVIDENCE}+ recent answers in every domain` : 'Blueprint-weighted'} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Domain performance</h2>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">Performance by domain</caption>
              <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="py-2">Domain</th>
                  <th scope="col" className="py-2 text-right">Chapters</th>
                  <th scope="col" className="py-2 text-right">All answers</th>
                  <th scope="col" className="py-2 text-right">Recent accuracy</th>
                  <th scope="col" className="py-2 text-right">Trend</th>
                  <th scope="col" className="py-2 text-right">Band</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {rows.map(({ d, r, t }) => {
                  const chs = chaptersFor(d.id)
                  return (
                    <tr key={d.id}>
                      <td className="py-2 pr-2"><span className="mr-2 font-mono text-xs text-slate-500">{d.id}</span>{d.officialName}</td>
                      <td className="py-2 text-right tabular-nums">{chs.filter((c) => p.chapters[c.id]?.completedAt).length}/{chs.length}</td>
                      <td className="py-2 text-right tabular-nums">{r.attempts}</td>
                      <td className="py-2 text-right tabular-nums">{r.accuracy !== null ? `${r.accuracy}% (${r.windowSize})` : '—'}</td>
                      <td className={`py-2 text-right tabular-nums ${t === null ? 'text-slate-400' : t >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{t === null ? '—' : `${t > 0 ? '+' : ''}${Math.round(t * 10) / 10} pts`}</td>
                      <td className="py-2 text-right"><BandBadge band={r.band} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Recent accuracy uses the last {READINESS_WINDOW} answers per domain. Trend compares them with the {READINESS_WINDOW} before, once both have at least {MIN_EVIDENCE}. Bands are study heuristics, not a prediction of your scaled score.</p>
        </Card>

        <Card>
          <h2 className="font-semibold">Accuracy by activity</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {byMode.map((x) => (
              <li key={x.m} className="flex justify-between gap-3"><span>{modeLabel[x.m]}</span><span className="tabular-nums text-slate-600 dark:text-slate-300">{x.n ? `${x.acc}% of ${x.n}` : 'none yet'}</span></li>
            ))}
          </ul>
          <h2 className="mt-6 font-semibold">Revision history</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Answers per day, last 14 days · streak {streak} day{streak === 1 ? '' : 's'}</p>
          <ol className="mt-3 flex h-24 items-end gap-1" aria-label="Answers per day">
            {perDay.map((x) => (
              <li key={x.day} className="flex flex-1 flex-col items-center justify-end" title={`${x.day}: ${x.answers} answers, ${x.chapters} chapters completed, ${x.mocks} mocks`}>
                <span className="sr-only">{x.day}: {x.answers} answers, {x.chapters} chapters completed, {x.mocks} mocks</span>
                <span className={`w-full rounded-t ${x.mocks ? 'bg-accent-500' : 'bg-brand-500'}`} style={{ height: `${Math.max(x.answers || x.chapters ? 6 : 2, (x.answers / maxAnswers) * 88)}px`, opacity: x.answers || x.chapters || x.mocks ? 1 : 0.2 }} />
              </li>
            ))}
          </ol>
          <p className="mt-1 flex justify-between text-[0.65rem] text-slate-400"><span>{days[0]}</span><span>today</span></p>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">Mock exam history</h2>
        {submitted.length === 0 ? (
          <div className="mt-3"><EmptyState title="No mock exams yet"><Link to="/mock-exam" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Go to mock exams</Link></EmptyState></div>
        ) : (
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <caption className="sr-only">Mock exam results</caption>
              <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="py-2">Date</th>
                  <th scope="col" className="py-2">Mode</th>
                  <th scope="col" className="py-2 text-right">Score</th>
                  {domains.map((d) => <th key={d.id} scope="col" className="py-2 text-right font-mono">{d.id}</th>)}
                  <th scope="col" className="py-2"><span className="sr-only">Results</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {submitted.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2">{new Date(m.submittedAt ?? m.createdAt).toLocaleDateString()}</td>
                    <td className="py-2"><Pill tone={m.mode === 'exam' ? 'brand' : 'accent'}>{m.mode === 'exam' ? 'Exam' : 'Coach'}</Pill></td>
                    <td className="py-2 text-right font-semibold tabular-nums">{m.result ? `${pct(m.result.correct, m.result.total)}%` : '—'}</td>
                    {domains.map((d) => {
                      const r = m.result?.byDomain[d.id]
                      return <td key={d.id} className="py-2 text-right tabular-nums text-slate-600 dark:text-slate-300">{r ? `${pct(r.correct, r.total)}%` : '—'}</td>
                    })}
                    <td className="py-2 pl-3 text-right"><Link to={`/mock-exam?attempt=${m.id}`} className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">Results</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Learning completion</h2>
          <ul className="mt-3 space-y-2">
            {domains.map((d) => {
              const chs = chaptersFor(d.id)
              const done = chs.filter((c) => p.chapters[c.id]?.completedAt).length
              return (
                <li key={d.id} className="flex items-center gap-3 text-sm">
                  <span className="w-8 font-mono text-xs">{d.id}</span>
                  <ProgressBar value={done} max={chs.length} label={`${d.id} chapters completed`} tone="accent" />
                  <span className="w-12 shrink-0 text-right tabular-nums text-slate-600 dark:text-slate-300">{done}/{chs.length}</span>
                </li>
              )
            })}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Bookmarked questions ({p.bookmarks.size})</h3>
          {p.bookmarks.size ? (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{[...p.bookmarks].sort().join(', ')} · <Link to="/practice" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">practise them</Link> (choose “Bookmarked”)</p>
          ) : (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">None yet. Use the bookmark button during practice.</p>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold">Your data</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Progress stays in this browser. Export a JSON file to back it up or to continue on another computer, then import it there.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => downloadJson(`ccdvp-progress-${localDay(new Date().toISOString())}.json`, buildExport(p))} disabled={!p.ready}>Export progress (JSON)</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={!p.ready || importing}>Import progress…</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose a progress file to import" disabled={importing} onChange={(e) => void onFile(e.target.files?.[0])} />
            <Button variant="ghost" className="text-rose-600 dark:text-rose-400" onClick={() => setResetOpen(true)} disabled={!p.ready}>Reset all progress</Button>
          </div>
          {fileError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{fileError}</p>}
          {imported && (
            <div className="mt-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-navy-700" role="status">
              {imported.data ? (
                <>
                  <p className="font-semibold">File checked: ready to import</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {imported.data.attempts.length} answers, {imported.data.chapterProgress?.length ?? 0} chapter records, {imported.data.bookmarks?.length ?? 0} bookmarks, {imported.data.mockAttempts?.length ?? 0} mock attempts, {imported.data.focusReports?.length ?? 0} score reports{imported.data.exportedAt ? `, exported ${new Date(imported.data.exportedAt).toLocaleString()}` : ''}.
                  </p>
                  {imported.warnings.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-amber-700 dark:text-amber-300">{imported.warnings.length} item(s) will be skipped</summary><ul className="mt-1 list-disc pl-5 text-xs">{imported.warnings.slice(0, 20).map((w) => <li key={w}>{w}</li>)}</ul></details>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void doImport('merge')} disabled={importing}>Merge with my data</Button>
                    <Button size="sm" variant="secondary" onClick={() => void doImport('replace')} disabled={importing}>Replace my data</Button>
                    <Button size="sm" variant="ghost" onClick={() => setImported(null)}>Cancel</Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-semibold text-rose-700 dark:text-rose-300">This file can't be imported</p>
                  <ul className="mt-1 list-disc pl-5 text-xs">{imported.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}</ul>
                  {imported.errors.length > 20 && <p className="mt-1 text-xs">…and {imported.errors.length - 20} more.</p>}
                </>
              )}
            </div>
          )}
        </Card>
      </div>

      <StudyCoach limit={5} className="mt-6" />

      <Dialog open={resetOpen} onClose={() => { setResetOpen(false); setResetText('') }} title="Reset all progress?">
        <p>This deletes every answer, chapter record, bookmark, mock attempt, score report and setting in this browser. Export first if you might want it back.</p>
        <label className="mt-3 block text-sm font-medium" htmlFor="reset-confirm">Type RESET to confirm</label>
        <input id="reset-confirm" value={resetText} onChange={(e) => setResetText(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" autoComplete="off" />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => { setResetOpen(false); setResetText('') }}>Cancel</Button>
          <Button variant="danger" disabled={resetText !== 'RESET'} onClick={async () => { await p.resetAll(); setResetOpen(false); setResetText(''); setNotice('All progress was reset.') }}>Delete everything</Button>
        </div>
      </Dialog>
    </>
  )
}
