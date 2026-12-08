import { useState } from 'react'
import { domains } from '../../data/meta.ts'
import { questions } from '../../data/questionBank.ts'
import { exam } from '../../data/exam.ts'
import { allocateByWeight } from '../../data/mockBlueprint.ts'
import { useProgress } from '../../lib/progress.tsx'
import { assembleForm } from '../../lib/mock.ts'
import { newId, rng } from '../../lib/random.ts'
import { pct } from '../../lib/stats.ts'
import type { MockAttempt } from '../../lib/db.ts'
import Dialog from '../../components/Dialog.tsx'
import { Button, Card, EmptyState, PageHeader, Pill, SourceNote } from '../../components/ui.tsx'

type Mode = 'exam' | 'coach'

export default function MockIntro({ onOpen }: { onOpen: (id: string | null) => void }) {
  const { mocks, saveMock, deleteMock } = useProgress()
  const [mode, setMode] = useState<Mode>('exam')
  const [timed, setTimed] = useState(true)
  const [discard, setDiscard] = useState<MockAttempt | null>(null)
  const allocation = allocateByWeight(domains, exam.totalItems)
  const active = mocks.find((m) => m.status === 'active')
  const history = mocks.filter((m) => m.status === 'submitted')
  const eligible = (d: string) => questions.filter((q) => q.domainId === d && q.mockEligible).length

  const start = async () => {
    const used = new Set(mocks.flatMap((m) => m.questionIds))
    const plan = assembleForm(questions, allocation, used, rng(Date.now() % 2 ** 31))
    const now = new Date().toISOString()
    const isTimed = mode === 'exam' ? true : timed
    const attempt: MockAttempt = {
      id: newId('mock'),
      mode,
      timed: isTimed,
      createdAt: now,
      updatedAt: now,
      status: 'active',
      questionIds: plan.questionIds,
      responses: {},
      marked: [],
      checked: [],
      currentIndex: 0,
      timeLimitSec: isTimed ? exam.durationMinutes * 60 : null,
      elapsedSec: 0,
    }
    await saveMock(attempt)
    onOpen(attempt.id)
  }

  return (
    <>
      <PageHeader title="Mock exam" intro={`Full-length, blueprint-weighted mock exams: ${exam.totalItems} items in ${exam.durationMinutes} minutes.`} />

      {active && (
        <Card className="mb-6 border-brand-500/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">You have a mock exam in progress</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Started {new Date(active.createdAt).toLocaleString()} · {active.mode === 'exam' ? 'Exam conditions' : 'Coach mode'} · {Object.keys(active.responses).length} of {active.questionIds.length} answered
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => onOpen(active.id)}>Resume</Button>
              <Button variant="secondary" onClick={() => setDiscard(active)}>Discard</Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Choose a mode</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              ['exam', 'Exam conditions', `${exam.durationMinutes}-minute timer. No answers or explanations until you submit.`],
              ['coach', 'Coach mode', 'Check any answer as you go and read the explanation. Good for a first full-length run.'],
            ] as const).map(([m, label, hint]) => (
              <label key={m} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${mode === m ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 dark:border-navy-700'}`}>
                <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          {mode === 'coach' && (
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="accent-brand-600" />
              Use the {exam.durationMinutes}-minute timer (untick for untimed)
            </label>
          )}
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            <li>Questions are drawn by blueprint weight, preferring ones you haven't seen in earlier mocks.</li>
            <li>Your answers save as you go. If you leave, resume from this page; the timer pauses while you're away.</li>
            <li>When time runs out, the attempt is submitted automatically.</li>
          </ul>
          <Button className="mt-5" onClick={() => void start()} disabled={Boolean(active)}>
            Start {mode === 'exam' ? 'exam-condition' : 'coach-mode'} mock
          </Button>
          {active && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Finish or discard the attempt in progress first.</p>}
        </Card>

        <Card>
          <h2 className="font-semibold">Items per domain</h2>
          <table className="mt-3 w-full text-left text-sm">
            <caption className="sr-only">Mock exam items per domain</caption>
            <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <tr>
                <th scope="col" className="py-1.5">Domain</th>
                <th scope="col" className="py-1.5 text-right">Weight</th>
                <th scope="col" className="py-1.5 text-right">Items</th>
                <th scope="col" className="py-1.5 text-right">Pool</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {domains.map((d) => (
                <tr key={d.id}>
                  <td className="py-1.5 font-mono text-xs" title={d.officialName}>{d.id}</td>
                  <td className="py-1.5 text-right tabular-nums">{d.weightPercent}%</td>
                  <td className="py-1.5 text-right tabular-nums">{allocation[d.id]}</td>
                  <td className="py-1.5 text-right tabular-nums">{eligible(d.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <SourceNote>Weights: [EXAM GUIDE] §5 (p.4). Items are allocated by weight with the largest-remainder method so they total {exam.totalItems}.</SourceNote>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">Mock exam history</h2>
        {history.length === 0 ? (
          <div className="mt-3"><EmptyState title="No completed mock exams yet">Your results will appear here after you submit one.</EmptyState></div>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 dark:divide-navy-800">
            {history.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="w-44 text-slate-600 dark:text-slate-300">{new Date(m.submittedAt ?? m.createdAt).toLocaleString()}</span>
                <Pill tone={m.mode === 'exam' ? 'brand' : 'accent'}>{m.mode === 'exam' ? 'Exam conditions' : 'Coach'}</Pill>
                <span className="font-semibold tabular-nums">{m.result ? `${pct(m.result.correct, m.result.total)}%` : '—'}</span>
                <span className="text-slate-500 dark:text-slate-400">{m.result ? `${m.result.correct}/${m.result.total} correct` : ''}</span>
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => onOpen(m.id)}>View results</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={Boolean(discard)} onClose={() => setDiscard(null)} title="Discard this attempt?">
        <p>Your answers in this attempt will be deleted and won't count toward your progress. This can't be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscard(null)}>Keep it</Button>
          <Button variant="danger" onClick={() => { if (discard) void deleteMock(discard.id); setDiscard(null) }}>Discard attempt</Button>
        </div>
      </Dialog>
    </>
  )
}
