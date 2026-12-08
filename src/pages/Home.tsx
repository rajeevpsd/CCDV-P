import { useState } from 'react'
import { Link } from 'react-router'
import { chapters, chaptersFor, domains, examGuideVersion, getChapterMeta, questionMeta } from '../data/meta.ts'
import { exam } from '../data/exam.ts'
import { useProgress } from '../lib/progress.tsx'
import { daysUntil, domainReadiness, MIN_EVIDENCE, pct, READINESS_WINDOW, studyStreak, weightedReadiness } from '../lib/stats.ts'
import DomainWeights from '../components/DomainWeights.tsx'
import BandBadge from '../components/BandBadge.tsx'
import { Button, ButtonLink, Card, PageHeader, SourceNote, Stat } from '../components/ui.tsx'

export default function Home() {
  const p = useProgress()
  const examDate = typeof p.settings.examDate === 'string' ? p.settings.examDate : null
  const readiness = domains.map((d) => domainReadiness(p.answers, d.id))
  const weighted = weightedReadiness(readiness, Object.fromEntries(domains.map((d) => [d.id, d.weightPercent])))
  const completed = chapters.filter((c) => p.chapters[c.id]?.completedAt).length
  const correct = p.answers.filter((a) => a.correct).length
  const answeredQs = new Set(p.answers.map((a) => a.questionId)).size
  const streak = studyStreak([
    ...p.answers.map((a) => a.answeredAt),
    ...Object.values(p.chapters).flatMap((c) => [c.lastOpenedAt, c.completedAt ?? c.lastOpenedAt]),
    ...p.mocks.map((m) => m.updatedAt),
  ])
  const active = p.mocks.find((m) => m.status === 'active')
  const lastMock = p.mocks.find((m) => m.status === 'submitted')
  const lastOpened = Object.values(p.chapters).sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt))[0]
  const nextChapter = chapters.find((c) => !p.chapters[c.id]?.completedAt)
  const hasActivity = p.answers.length > 0 || completed > 0 || p.mocks.length > 0

  return (
    <>
      <PageHeader
        title="Prepare for CCDV-P"
        intro={`Blueprint-aligned lessons and original practice questions for the ${exam.name} exam, based on Exam Guide version ${examGuideVersion}.`}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold">Next step</h2>
          {!p.ready ? (
            <p className="mt-3 text-sm text-slate-500">Loading your progress…</p>
          ) : active ? (
            <NextStep title="Finish your mock exam" why={`You have an unfinished ${active.mode === 'exam' ? 'exam-condition' : 'coach-mode'} attempt with ${Object.keys(active.responses).length} of ${active.questionIds.length} answered.`} to={`/mock-exam?attempt=${active.id}`} cta="Resume mock exam" />
          ) : lastOpened && !lastOpened.completedAt && getChapterMeta(lastOpened.chapterId) ? (
            <NextStep title={`Continue ${lastOpened.chapterId}: ${getChapterMeta(lastOpened.chapterId)!.title}`} why="It's the chapter you opened most recently and haven't marked complete." to={`/learn/${lastOpened.chapterId}`} cta="Resume chapter" />
          ) : nextChapter ? (
            <NextStep
              title={`${completed === 0 ? 'Start with' : 'Next chapter:'} ${nextChapter.id}: ${nextChapter.title}`}
              why={completed === 0 ? 'Domain 1 introduces the agent concepts the other domains build on.' : 'It is the first chapter, in blueprint order, that you have not completed.'}
              to={`/learn/${nextChapter.id}`}
              cta="Open chapter"
            />
          ) : (
            <NextStep title="Take a full mock exam" why="You have completed every chapter. A timed mock shows how well it holds up under exam conditions." to="/mock-exam" cta="Go to mock exams" />
          )}
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">A fixed rule picks this step: an unfinished mock first, then your last open chapter, then the next chapter in order. The personalised Study Coach comes in the next release.</p>
        </Card>

        <ExamDateCard examDate={examDate} onSave={(v) => void p.setSetting('examDate', v)} ready={p.ready} />

        <Card className="lg:col-span-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-semibold">Your progress</h2>
            {hasActivity && <p className="text-xs text-slate-500 dark:text-slate-400">Saved in this browser</p>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Chapters completed" value={`${completed} / ${chapters.length}`} />
            <Stat label="Questions answered" value={`${answeredQs} / ${questionMeta.length}`} hint={p.answers.length ? `${p.answers.length} answers in total` : undefined} />
            <Stat label="Overall accuracy" value={p.answers.length ? `${pct(correct, p.answers.length)}%` : '—'} hint={p.answers.length ? 'All answers, practice and mocks' : 'No answers yet'} />
            <Stat label="Study streak" value={`${streak} day${streak === 1 ? '' : 's'}`} hint="Days in a row with any activity" />
          </div>
          {lastMock?.result && (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              Last mock exam: <strong>{pct(lastMock.result.correct, lastMock.result.total)}%</strong> ({lastMock.result.correct}/{lastMock.result.total}) on {new Date(lastMock.submittedAt ?? lastMock.updatedAt).toLocaleDateString()}.{' '}
              <Link className="font-semibold text-brand-600 hover:underline dark:text-brand-400" to={`/mock-exam?attempt=${lastMock.id}`}>View results</Link>
            </p>
          )}
        </Card>

        <Card className="lg:col-span-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-semibold">Domain readiness</h2>
            <p className="text-sm">
              Blueprint-weighted: <strong>{weighted !== null ? `${weighted}%` : 'not enough evidence yet'}</strong>
            </p>
          </div>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">Readiness by exam domain</caption>
              <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="py-2">Domain</th>
                  <th scope="col" className="py-2 text-right">Weight</th>
                  <th scope="col" className="py-2 text-right">Chapters</th>
                  <th scope="col" className="py-2 text-right">Recent answers</th>
                  <th scope="col" className="py-2 text-right">Accuracy</th>
                  <th scope="col" className="py-2 text-right">Band</th>
                  <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {domains.map((d, i) => {
                  const r = readiness[i]
                  const chs = chaptersFor(d.id)
                  return (
                    <tr key={d.id}>
                      <td className="py-2 pr-2"><span className="mr-2 font-mono text-xs text-slate-500">{d.id}</span>{d.officialName}</td>
                      <td className="py-2 text-right tabular-nums">{d.weightPercent}%</td>
                      <td className="py-2 text-right tabular-nums">{chs.filter((c) => p.chapters[c.id]?.completedAt).length}/{chs.length}</td>
                      <td className="py-2 text-right tabular-nums">{r.windowSize}</td>
                      <td className="py-2 text-right tabular-nums">{r.accuracy !== null ? `${r.accuracy}%` : '—'}</td>
                      <td className="py-2 text-right"><BandBadge band={r.band} /></td>
                      <td className="py-2 pl-3 text-right"><Link to={`/practice?domain=${d.id}`} className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">Practise</Link></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Accuracy uses each domain's last {READINESS_WINDOW} answers (practice and mocks). A band needs at least {MIN_EVIDENCE} answers; the weighted figure needs that in every domain. Bands: READY 75%+, REVIEW 70–75%, REPAIR below 70%. These are study heuristics, not a prediction of your scaled exam score.
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold">Exam blueprint</h2>
          <div className="mt-4"><DomainWeights /></div>
          <SourceNote>[EXAM GUIDE] §5 blueprint table (p.4).</SourceNote>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Exam at a glance</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat label="Items" value={exam.totalItems} hint={`${exam.scoredItems} scored, ${exam.unscoredItems} unscored`} />
            <Stat label="Time" value={`${exam.durationMinutes} min`} />
            <Stat label="Pass mark" value={exam.passingScore} hint={`on a scale to ${exam.scoreScaleMax}`} />
            <Stat label="Domains" value={domains.length} />
          </div>
          <SourceNote>[EXAM GUIDE] §4 Exam Details at a Glance (p.3) and §8 How the Exam Is Scored (p.11-12).</SourceNote>
        </Card>
      </div>
    </>
  )
}

function NextStep({ title, why, to, cta }: { title: string; why: string; to: string; cta: string }) {
  return (
    <div className="mt-3">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Why: {why}</p>
      <div className="mt-4"><ButtonLink to={to}>{cta}</ButtonLink></div>
    </div>
  )
}

function ExamDateCard({ examDate, onSave, ready }: { examDate: string | null; onSave: (v: string | null) => void; ready: boolean }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(examDate ?? '')
  const days = examDate ? daysUntil(examDate) : null
  return (
    <Card>
      <h2 className="text-lg font-semibold">Exam countdown</h2>
      {examDate && !editing ? (
        <>
          <p className="mt-3 text-4xl font-bold tabular-nums">{days! >= 0 ? days : 0}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {days! > 0 ? `day${days === 1 ? '' : 's'} until your exam on ${new Date(examDate + 'T00:00').toLocaleDateString()}` : days === 0 ? 'Your exam is today. Good luck!' : `Your exam date (${examDate}) has passed.`}
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => { setValue(examDate); setEditing(true) }}>Change date</Button>
            <Button size="sm" variant="ghost" onClick={() => onSave(null)}>Clear</Button>
          </div>
        </>
      ) : (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (value) {
              onSave(value)
              setEditing(false)
            }
          }}
        >
          <label htmlFor="exam-date" className="text-sm text-slate-600 dark:text-slate-300">Add your exam date to see a countdown.</label>
          <input id="exam-date" type="date" value={value} onChange={(e) => setValue(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800" />
          <div className="mt-3 flex gap-2">
            <Button size="sm" type="submit" disabled={!value || !ready}>Save date</Button>
            {editing && <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
          </div>
        </form>
      )}
    </Card>
  )
}
