import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { domains, getChapterMeta } from '../../data/meta.ts'
import { getQuestion } from '../../data/questionBank.ts'
import { exam } from '../../data/exam.ts'
import type { MockAttempt } from '../../lib/db.ts'
import { isAnswerCorrect } from '../../lib/grading.ts'
import { formatClock, scoreAttempt } from '../../lib/mock.ts'
import { bandFor, MIN_EVIDENCE, pct } from '../../lib/stats.ts'
import QuestionView, { Explanation, QuestionMetaRow } from '../../components/QuestionView.tsx'
import BandBadge from '../../components/BandBadge.tsx'
import TutorButton from '../../components/TutorButton.tsx'
import { questionPrompt, questionRequests } from '../../lib/tutor.ts'
import { Button, ButtonLink, Card, PageHeader, Pill, ProgressBar, SourceNote } from '../../components/ui.tsx'

type Filter = 'all' | 'incorrect' | 'marked' | 'unanswered'

export default function MockResults({ attempt, onBack }: { attempt: MockAttempt; onBack: () => void }) {
  const result = attempt.result ?? scoreAttempt(attempt, getQuestion)
  const [filter, setFilter] = useState<Filter>('incorrect')
  const [open, setOpen] = useState<string | null>(null)
  const overall = pct(result.correct, result.total)
  const rows = attempt.questionIds.map((id, i) => {
    const q = getQuestion(id)!
    const sel = attempt.responses[id] ?? []
    return { i, q, sel, correct: isAnswerCorrect(q, sel), marked: attempt.marked.includes(id), answered: sel.length > 0 }
  })
  const shown = rows.filter((r) => (filter === 'incorrect' ? !r.correct : filter === 'marked' ? r.marked : filter === 'unanswered' ? !r.answered : true))

  // Chapters to revisit: count misses per chapter, then favour heavier domains on ties.
  const remediation = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of rows) if (!r.correct) m.set(r.q.chapterId, (m.get(r.q.chapterId) ?? 0) + 1)
    const weight = (cid: string) => domains.find((d) => d.id === cid.split('-')[0])?.weightPercent ?? 0
    return [...m.entries()].sort((x, y) => y[1] - x[1] || weight(y[0]) - weight(x[0])).slice(0, 6)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.id])

  return (
    <>
      <PageHeader title="Mock exam results" intro={`${attempt.mode === 'exam' ? 'Exam conditions' : 'Coach mode'} · submitted ${new Date(attempt.submittedAt ?? attempt.updatedAt).toLocaleString()} · time used ${formatClock(attempt.elapsedSec)}`} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500 dark:text-slate-400">Percent correct</p>
          <p className="text-5xl font-bold tabular-nums">{overall ?? 0}%</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{result.correct} of {result.total} correct</p>
          <div className="mt-3"><BandBadge band={bandFor(overall, result.total)} /></div>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            This is a percentage, not a scaled score. The real exam reports a scaled score from 100 to {exam.scoreScaleMax} with {exam.passingScore} to pass, and {exam.unscoredItems} of its {exam.totalItems} items are unscored. Study bands use the app's thresholds (READY 75%+, REVIEW 70–75%, REPAIR below 70%), which are study heuristics, not a conversion of the passing score.
          </p>
          <SourceNote>[EXAM GUIDE] §8 How the Exam Is Scored (p.11-12).</SourceNote>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onBack}>Back to mock exams</Button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="font-semibold">By domain</h2>
          <table className="mt-3 w-full text-left text-sm">
            <caption className="sr-only">Results by domain</caption>
            <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <tr>
                <th scope="col" className="py-1.5">Domain</th>
                <th scope="col" className="py-1.5">Score</th>
                <th scope="col" className="py-1.5 text-right">Correct</th>
                <th scope="col" className="py-1.5 text-right">Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {domains.map((d) => {
                const r = result.byDomain[d.id] ?? { correct: 0, total: 0 }
                const p = pct(r.correct, r.total)
                return (
                  <tr key={d.id}>
                    <td className="py-2 pr-3"><span className="mr-2 font-mono text-xs text-slate-500">{d.id}</span><span className="hidden sm:inline">{d.officialName}</span></td>
                    <td className="w-1/4 py-2"><ProgressBar value={r.correct} max={r.total} label={`${d.id} score`} tone="accent" /></td>
                    <td className="whitespace-nowrap py-2 pl-2 text-right tabular-nums">{r.correct}/{r.total}{p !== null ? ` · ${p}%` : ''}</td>
                    <td className="py-2 text-right"><BandBadge band={bandFor(p, r.total)} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Domains with fewer than {MIN_EVIDENCE} items in one mock show LOW EVIDENCE: too few questions for a band. Your readiness on Home combines mocks with practice.</p>
        </Card>
      </div>

      {remediation.length > 0 && (
        <Card className="mt-6">
          <h2 className="font-semibold">What to study next</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Chapters where you missed the most questions in this attempt (ties go to the heavier exam domain).</p>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {remediation.map(([cid, n]) => {
              const c = getChapterMeta(cid)
              return (
                <li key={cid} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-navy-700">
                  <Link to={`/learn/${cid}`} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">{cid} · {c?.title}</Link>
                  <Pill tone="rose">{n} missed</Pill>
                </li>
              )
            })}
          </ul>
          <div className="mt-4"><ButtonLink to="/practice" variant="secondary">Practise previously incorrect questions</ButtonLink></div>
        </Card>
      )}

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Review answers</h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter questions">
            {([
              ['incorrect', `Incorrect (${rows.filter((r) => !r.correct).length})`],
              ['marked', `Marked (${rows.filter((r) => r.marked).length})`],
              ['unanswered', `Unanswered (${rows.filter((r) => !r.answered).length})`],
              ['all', `All (${rows.length})`],
            ] as const).map(([f, label]) => (
              <Button key={f} size="sm" variant={filter === f ? 'primary' : 'secondary'} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</Button>
            ))}
          </div>
        </div>
        <ul className="mt-4 space-y-2">
          {shown.length === 0 && <li className="text-sm text-slate-500 dark:text-slate-400">No questions in this view.</li>}
          {shown.map((r) => (
            <li key={r.q.id} className="rounded-xl border border-slate-200 dark:border-navy-700">
              <button type="button" aria-expanded={open === r.q.id} onClick={() => setOpen(open === r.q.id ? null : r.q.id)} className="flex w-full items-start gap-3 p-3 text-left">
                <span className="w-8 shrink-0 font-mono text-xs leading-6 text-slate-400">{r.i + 1}</span>
                <Pill tone={r.correct ? 'emerald' : r.answered ? 'rose' : 'slate'}>{r.correct ? 'Correct' : r.answered ? 'Incorrect' : 'Unanswered'}</Pill>
                {r.marked && <Pill tone="amber">Marked</Pill>}
                <span className="flex-1 text-sm text-slate-700 dark:text-slate-300">{r.q.stem} <span className="text-xs text-slate-400">({r.q.domainId})</span></span>
              </button>
              {open === r.q.id && (
                <div className="border-t border-slate-200 p-4 dark:border-navy-700">
                  <QuestionMetaRow q={r.q} />
                  <div className="mt-3"><QuestionView q={r.q} selected={r.sel} onChange={() => {}} revealed locked /></div>
                  <Explanation q={r.q} correct={r.answered ? r.correct : null} />
                  <div className="mt-3 flex justify-end"><TutorButton requests={questionRequests} build={(req) => questionPrompt(r.q, r.sel, req, true)} /></div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
