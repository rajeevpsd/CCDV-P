import { useCallback, useEffect, useRef, useState } from 'react'
import { getQuestion } from '../../data/questionBank.ts'
import type { MockAttempt } from '../../lib/db.ts'
import { useProgress } from '../../lib/progress.tsx'
import { formatClock, scoreAttempt } from '../../lib/mock.ts'
import { isAnswerCorrect } from '../../lib/grading.ts'
import QuestionView, { Explanation, QuestionMetaRow } from '../../components/QuestionView.tsx'
import Dialog from '../../components/Dialog.tsx'
import { Button, Card, ProgressBar } from '../../components/ui.tsx'
import Icon from '../../components/Icon.tsx'

export default function MockRunner({ attempt, onSubmitted, onLeave }: { attempt: MockAttempt; onSubmitted: () => void; onLeave: () => void }) {
  const { saveMock, recordAnswer } = useProgress()
  const [a, setA] = useState<MockAttempt>(attempt)
  const [confirm, setConfirm] = useState(false)
  const [showNav, setShowNav] = useState(false)
  const ref = useRef(a)
  ref.current = a
  const submitting = useRef(false)

  const q = getQuestion(a.questionIds[a.currentIndex])!
  const selected = a.responses[q.id] ?? []
  const isCoach = a.mode === 'coach'
  const isChecked = a.checked.includes(q.id)
  const answered = a.questionIds.filter((id) => (a.responses[id] ?? []).length > 0).length
  const remaining = a.timeLimitSec !== null ? a.timeLimitSec - a.elapsedSec : null

  // Save whenever the learner changes something; the clock is saved separately below.
  useEffect(() => {
    void saveMock(ref.current)
  }, [a.responses, a.marked, a.checked, a.currentIndex, saveMock])

  const submit = useCallback(async () => {
    if (submitting.current) return
    submitting.current = true
    const cur = ref.current
    const result = scoreAttempt(cur, getQuestion)
    const done: MockAttempt = { ...cur, status: 'submitted', submittedAt: new Date().toISOString(), result }
    for (const id of cur.questionIds) {
      const sel = cur.responses[id] ?? []
      const qq = getQuestion(id)
      if (!qq || sel.length === 0) continue
      await recordAnswer({ questionId: id, domainId: qq.domainId, chapterId: qq.chapterId, selectedOptionIds: sel, correct: isAnswerCorrect(qq, sel), mode: cur.mode === 'exam' ? 'mock-exam' : 'mock-coach', mockAttemptId: cur.id })
    }
    await saveMock(done)
    onSubmitted()
  }, [recordAnswer, saveMock, onSubmitted])

  // Clock: counts real time while this page is open (and catches up after background throttling).
  useEffect(() => {
    let last = Date.now()
    let sinceSave = 0
    const t = setInterval(() => {
      const now = Date.now()
      const delta = Math.round((now - last) / 1000)
      if (delta < 1) return
      last += delta * 1000
      sinceSave += delta
      setA((s) => ({ ...s, elapsedSec: s.elapsedSec + delta }))
      if (sinceSave >= 15) {
        sinceSave = 0
        void saveMock(ref.current)
      }
    }, 1000)
    return () => {
      clearInterval(t)
      if (!submitting.current) void saveMock(ref.current)
    }
  }, [saveMock])

  useEffect(() => {
    if (remaining !== null && remaining <= 0) void submit()
  }, [remaining, submit])

  const go = (i: number) => {
    setA((s) => ({ ...s, currentIndex: Math.max(0, Math.min(s.questionIds.length - 1, i)) }))
    setShowNav(false)
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  const setSel = (sel: string[]) => setA((s) => ({ ...s, responses: { ...s.responses, [q.id]: sel } }))
  const toggleMark = () => setA((s) => ({ ...s, marked: s.marked.includes(q.id) ? s.marked.filter((x) => x !== q.id) : [...s.marked, q.id] }))
  const check = () => setA((s) => ({ ...s, checked: [...s.checked, q.id] }))
  const marked = a.marked.includes(q.id)
  const unanswered = a.questionIds.length - answered

  return (
    <div>
      <div className="sticky top-14 z-20 -mx-4 mb-4 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0 dark:border-navy-800 dark:bg-navy-950/95">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold">{isCoach ? 'Mock exam · Coach mode' : 'Mock exam · Exam conditions'}</p>
          <span className="text-sm text-slate-500 dark:text-slate-400">{answered} of {a.questionIds.length} answered</span>
          <span
            className={`ml-auto rounded-lg px-2.5 py-1 font-mono text-sm font-semibold tabular-nums ${remaining !== null && remaining < 600 ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-slate-200/70 dark:bg-navy-800'}`}
            role="timer"
            aria-label={remaining !== null ? 'Time remaining' : 'Time elapsed'}
          >
            {remaining !== null ? formatClock(remaining) : `${formatClock(a.elapsedSec)} elapsed`}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setShowNav((v) => !v)} aria-expanded={showNav} className="lg:hidden">Questions</Button>
          <Button size="sm" onClick={() => setConfirm(true)}>Submit</Button>
        </div>
        <div className="mt-2"><ProgressBar value={answered} max={a.questionIds.length} label="Questions answered" /></div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Question {a.currentIndex + 1} of {a.questionIds.length}</p>
              <div className="mt-1"><QuestionMetaRow q={q} showDifficulty={isCoach} /></div>
            </div>
            <button type="button" onClick={toggleMark} aria-pressed={marked} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${marked ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800'}`}>
              <Icon d="M5 21V4h11l-2 4 2 4H5" className="h-4 w-4" />
              {marked ? 'Marked for review' : 'Mark for review'}
            </button>
          </div>
          <div className="mt-4">
            <QuestionView q={q} selected={selected} onChange={setSel} revealed={isCoach && isChecked} />
          </div>
          {isCoach && isChecked && <Explanation q={q} correct={isAnswerCorrect(q, selected)} />}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button variant="secondary" onClick={() => go(a.currentIndex - 1)} disabled={a.currentIndex === 0}>Previous</Button>
            <div className="flex gap-2">
              {isCoach && !isChecked && <Button variant="secondary" onClick={check} disabled={selected.length !== q.selectCount}>Check answer</Button>}
              {a.currentIndex + 1 < a.questionIds.length ? <Button onClick={() => go(a.currentIndex + 1)}>Next</Button> : <Button onClick={() => setConfirm(true)}>Review and submit</Button>}
            </div>
          </div>
        </Card>

        <aside className={`${showNav ? 'block' : 'hidden'} lg:block`}>
          <Card className="lg:sticky lg:top-28">
            <h2 className="text-sm font-semibold">Question navigator</h2>
            <ol className="mt-3 grid grid-cols-7 gap-1.5 lg:grid-cols-5">
              {a.questionIds.map((id, i) => {
                const done = (a.responses[id] ?? []).length > 0
                const m = a.marked.includes(id)
                const cur = i === a.currentIndex
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={cur ? 'step' : undefined}
                      aria-label={`Question ${i + 1}${done ? ', answered' : ', not answered'}${m ? ', marked for review' : ''}`}
                      className={`relative h-8 w-full rounded-md text-xs font-semibold tabular-nums ${done ? 'bg-brand-600 text-white' : 'border border-slate-300 text-slate-600 dark:border-navy-700 dark:text-slate-300'} ${cur ? 'ring-2 ring-accent-500 ring-offset-1 dark:ring-offset-navy-900' : ''}`}
                    >
                      {i + 1}
                      {m && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ol>
            <ul className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-600" />Answered</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-slate-400" />Not answered</li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Marked for review ({a.marked.length})</li>
            </ul>
            <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={onLeave}>Save and leave</Button>
          </Card>
        </aside>
      </div>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Submit this mock exam?">
        <ul className="list-disc space-y-1 pl-5">
          <li>{answered} of {a.questionIds.length} questions answered.</li>
          {unanswered > 0 && <li><strong>{unanswered}</strong> unanswered question{unanswered === 1 ? '' : 's'} will be scored as incorrect.</li>}
          {a.marked.length > 0 && <li>{a.marked.length} question{a.marked.length === 1 ? ' is' : 's are'} marked for review.</li>}
        </ul>
        <p className="mt-3">You can't change answers after you submit.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>Keep working</Button>
          <Button onClick={() => { setConfirm(false); void submit() }}>Submit now</Button>
        </div>
      </Dialog>
    </div>
  )
}
