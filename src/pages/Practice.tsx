import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { questions, getQuestion } from '../data/questionBank.ts'
import { chapters, domains, getChapterMeta } from '../data/meta.ts'
import type { DomainId, Question } from '../types/content'
import { useProgress } from '../lib/progress.tsx'
import { filterQuestions, sourceLabels, type Difficulty, type PracticeFilter, type PracticeSource } from '../lib/practice.ts'
import { isAnswerCorrect } from '../lib/grading.ts'
import { rng, shuffle } from '../lib/random.ts'
import { diagnosticSet, dueForReview, smartMixSet, spacedReviewSet, weakAreasSet } from '../lib/adaptive.ts'
import type { AnswerMode } from '../lib/db.ts'
import { MIN_EVIDENCE } from '../lib/stats.ts'
import { pct } from '../lib/stats.ts'
import QuestionView, { Explanation, QuestionMetaRow } from '../components/QuestionView.tsx'
import { Button, Card, EmptyState, PageHeader, Pill, ProgressBar } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'
import TutorButton from '../components/TutorButton.tsx'
import { questionPrompt, questionRequests } from '../lib/tutor.ts'

type Result = { id: string; correct: boolean; selected: string[] }

type SessionSpec = { items: { question: Question; reason?: string }[]; mode: AnswerMode; title: string; intro?: string }

const weights = Object.fromEntries(domains.map((d) => [d.id, d.weightPercent]))

export default function Practice() {
  const [params] = useSearchParams()
  const [session, setSession] = useState<SessionSpec | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)

  const initial: PracticeFilter = {
    source: params.get('set') === 'incorrect' ? 'incorrect' : 'all',
    domains: params.get('domain') && domains.some((d) => d.id === params.get('domain')) ? [params.get('domain') as DomainId] : [],
    chapterId: params.get('chapter') && getChapterMeta(params.get('chapter')!) ? params.get('chapter') : null,
    difficulties: [],
  }
  const preset = params.get('set')

  if (results && session)
    return (
      <Summary
        results={results}
        onRetry={(ids) => {
          setResults(null)
          setSession({ items: ids.map((id) => ({ question: getQuestion(id)!, reason: 'Retry: missed in your last session' })).filter((p) => p.question), mode: 'practice', title: 'Retry missed questions' })
        }}
        onNew={() => {
          setResults(null)
          setSession(null)
        }}
      />
    )
  if (session) return <Session key={session.items.map((p) => p.question.id).join()} spec={session} onFinish={setResults} onQuit={(r) => (r.length ? setResults(r) : setSession(null))} />
  return <Setup initial={initial} preset={preset} onStart={setSession} />
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-200 dark:hover:bg-navy-800'}`}
    >
      {children}
    </button>
  )
}

const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

function Setup({ initial, preset, onStart }: { initial: PracticeFilter; preset: string | null; onStart: (s: SessionSpec) => void }) {
  const { answers, bookmarks, ready } = useProgress()
  const [f, setF] = useState<PracticeFilter>(initial)
  const [count, setCount] = useState<number | 'all'>(10)
  const matches = useMemo(() => filterQuestions(questions, f, answers, bookmarks), [f, answers, bookmarks])
  const chapterOptions = chapters.filter((c) => !f.domains.length || f.domains.includes(c.domainId))
  const start = () => {
    const picked = shuffle(matches)
    const items = (count === 'all' ? picked : picked.slice(0, count)).map((q) => ({ question: q }))
    onStart({ items, mode: 'practice', title: sourceLabels[f.source].label })
  }

  return (
    <>
      <PageHeader title="Practice" intro="Original scenario questions with an explanation for every option. Pick what to practise; your answers are saved in this browser." />
      <AdaptiveSets preset={preset} onStart={onStart} />
      <h2 className="mt-8 mb-3 text-lg font-semibold">Build your own set</h2>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Question set</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(sourceLabels) as PracticeSource[]).map((s) => (
              <label key={s} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${f.source === s ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 dark:border-navy-700'}`}>
                <input type="radio" name="source" checked={f.source === s} onChange={() => setF({ ...f, source: s })} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-sm font-semibold">{sourceLabels[s].label}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{sourceLabels[s].hint}</span>
                </span>
              </label>
            ))}
          </div>

          <h2 className="mt-6 font-semibold">Domains</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip on={!f.domains.length} onClick={() => setF({ ...f, domains: [], chapterId: null })}>All</Chip>
            {domains.map((d) => (
              <Chip key={d.id} on={f.domains.includes(d.id)} onClick={() => setF({ ...f, domains: toggleIn(f.domains, d.id), chapterId: null })}>
                <span title={d.officialName}>{d.id}</span>
              </Chip>
            ))}
          </div>

          <label className="mt-6 block font-semibold" htmlFor="chapter">Chapter</label>
          <select
            id="chapter"
            value={f.chapterId ?? ''}
            onChange={(e) => setF({ ...f, chapterId: e.target.value || null })}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800"
          >
            <option value="">Any chapter</option>
            {chapterOptions.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.title}</option>)}
          </select>

          <h2 className="mt-6 font-semibold">Difficulty</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip on={!f.difficulties.length} onClick={() => setF({ ...f, difficulties: [] })}>Any</Chip>
            {(['foundation', 'intermediate', 'advanced'] as Difficulty[]).map((d) => (
              <Chip key={d} on={f.difficulties.includes(d)} onClick={() => setF({ ...f, difficulties: toggleIn(f.difficulties, d) })}>{d}</Chip>
            ))}
          </div>
        </Card>

        <Card className="h-fit lg:sticky lg:top-6">
          <p className="text-sm text-slate-500 dark:text-slate-400">Matching questions</p>
          <p className="text-3xl font-bold">{ready ? matches.length : '…'}</p>
          <h2 className="mt-4 text-sm font-semibold">Session length</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {([5, 10, 20, 'all'] as const).map((n) => <Chip key={n} on={count === n} onClick={() => setCount(n)}>{n === 'all' ? 'All' : n}</Chip>)}
          </div>
          <Button className="mt-5 w-full" disabled={!ready || matches.length === 0} onClick={start}>
            Start {count === 'all' || count > matches.length ? matches.length : count} questions
          </Button>
          {ready && matches.length === 0 && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              {f.source === 'incorrect' ? 'No incorrect answers to review for these filters.' : f.source === 'bookmarked' ? 'No bookmarked questions match. Use the bookmark button during practice to save one.' : f.source === 'new' ? "You've answered every question that matches." : 'No questions match these filters.'}
            </p>
          )}
        </Card>
      </div>
    </>
  )
}

function Session({ spec, onFinish, onQuit }: { spec: SessionSpec; onFinish: (r: Result[]) => void; onQuit: (r: Result[]) => void }) {
  const items = spec.items
  const { recordAnswer, bookmarks, toggleBookmark } = useProgress()
  const [i, setI] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const q = items[i].question
  const reason = items[i].reason
  const correct = checked ? isAnswerCorrect(q, selected) : null
  const bookmarked = bookmarks.has(q.id)

  const check = async () => {
    const ok = isAnswerCorrect(q, selected)
    setChecked(true)
    setResults((r) => [...r, { id: q.id, correct: ok, selected }])
    await recordAnswer({ questionId: q.id, domainId: q.domainId, chapterId: q.chapterId, selectedOptionIds: selected, correct: ok, mode: spec.mode })
  }
  const next = () => {
    if (i + 1 >= items.length) return onFinish(results)
    setI(i + 1)
    setSelected([])
    setChecked(false)
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{spec.title}</h1>
          {spec.intro && <p className="text-sm text-slate-500 dark:text-slate-400">{spec.intro}</p>}
        </div>
        <Button variant="ghost" size="sm" onClick={() => onQuit(results)}>{results.length ? 'End session and see results' : 'Leave session'}</Button>
      </div>
      <div className="mb-4 flex items-center gap-3">
        <ProgressBar value={i + (checked ? 1 : 0)} max={items.length} label="Session progress" />
        <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{i + 1} / {items.length}</span>
      </div>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <QuestionMetaRow q={q} />
          <button type="button" onClick={() => void toggleBookmark(q.id)} aria-pressed={bookmarked} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${bookmarked ? 'text-amber-600 dark:text-amber-300' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800'}`}>
            <Icon d="M6 3h12v18l-6-4-6 4z" className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
            {bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
        </div>
        {reason && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400"><span className="font-semibold">Why this question: </span>{reason}</p>}
        <div className="mt-4">
          <QuestionView q={q} selected={selected} onChange={setSelected} revealed={checked} />
        </div>
        {checked && <Explanation q={q} correct={correct} />}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {checked && <TutorButton size="md" requests={questionRequests} build={(r) => questionPrompt(q, selected, r, true)} />}
          {!checked ? (
            <Button onClick={() => void check()} disabled={selected.length !== q.selectCount}>
              Check answer
            </Button>
          ) : (
            <Button onClick={next}>{i + 1 >= items.length ? 'See results' : 'Next question'}</Button>
          )}
        </div>
      </Card>
    </>
  )
}

function Summary({ results, onRetry, onNew }: { results: Result[]; onRetry: (ids: string[]) => void; onNew: () => void }) {
  const correct = results.filter((r) => r.correct).length
  const wrong = results.filter((r) => !r.correct)
  const byDomain = new Map<string, { c: number; t: number }>()
  for (const r of results) {
    const q = getQuestion(r.id)!
    const d = byDomain.get(q.domainId) ?? { c: 0, t: 0 }
    d.t++
    if (r.correct) d.c++
    byDomain.set(q.domainId, d)
  }
  return (
    <>
      <PageHeader title="Session results" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500 dark:text-slate-400">Score</p>
          <p className="text-4xl font-bold">{correct}<span className="text-xl font-medium text-slate-400"> / {results.length}</span></p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{pct(correct, results.length)}% correct</p>
          <div className="mt-5 flex flex-col gap-2">
            {wrong.length > 0 && <Button onClick={() => onRetry(wrong.map((r) => r.id))}>Retry the {wrong.length} you missed</Button>}
            <Button variant="secondary" onClick={onNew}>New session</Button>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">By domain</h2>
          <ul className="mt-3 space-y-2">
            {[...byDomain.entries()].sort().map(([d, v]) => (
              <li key={d} className="flex items-center gap-3 text-sm">
                <span className="w-8 font-mono text-xs">{d}</span>
                <ProgressBar value={v.c} max={v.t} label={`${d} correct`} tone="accent" />
                <span className="w-16 shrink-0 text-right text-slate-600 dark:text-slate-300">{v.c}/{v.t}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card className="mt-6">
        <h2 className="font-semibold">Questions in this session</h2>
        {results.length === 0 ? (
          <EmptyState title="No answers recorded" />
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 dark:divide-navy-800">
            {results.map((r) => {
              const q = getQuestion(r.id)!
              return (
                <li key={r.id} className="flex items-start gap-3 py-2 text-sm">
                  <Pill tone={r.correct ? 'emerald' : 'rose'}>{r.correct ? 'Correct' : 'Missed'}</Pill>
                  <span className="flex-1 text-slate-700 dark:text-slate-300">
                    {q.scenario.length > 150 ? `${q.scenario.slice(0, 150).trimEnd()}…` : q.scenario} <strong className="font-medium">{q.stem}</strong>
                    <span className="ml-1 text-xs text-slate-400">({q.id})</span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </>
  )
}

function AdaptiveSets({ preset, onStart }: { preset: string | null; onStart: (s: SessionSpec) => void }) {
  const { answers, ready } = useProgress()
  const [size, setSize] = useState(15)
  const due = dueForReview(answers).length
  const weak = weakAreasSet(questions, answers, weights, size, rng(1)).domains
  const seed = () => rng(Date.now() % 2 ** 31)
  const cards = [
    {
      id: 'diagnostic',
      title: 'Diagnostic',
      body: `24 questions, 3 from each domain across difficulty levels. It gives every domain a first reading so the Study Coach has evidence to work with.`,
      disabled: false,
      start: () => onStart({ items: diagnosticSet(questions, domains.map((d) => d.id), seed()), mode: 'diagnostic', title: 'Diagnostic', intro: '3 questions per domain. Answer without notes for an honest baseline.' }),
      cta: 'Start diagnostic',
    },
    {
      id: 'smart',
      title: 'Smart Mix',
      body: 'About 40% questions you missed or that are due for spaced review, 30% from your weakest domains, and the rest new questions spread by exam weight. Difficulty follows your accuracy in each domain.',
      disabled: false,
      start: () => onStart({ items: smartMixSet(questions, answers, weights, size, seed()), mode: 'practice', title: 'Smart Mix', intro: 'Each question shows why it was chosen.' }),
      cta: `Start ${size} questions`,
    },
    {
      id: 'weak',
      title: 'Weak Areas',
      body: weak.length
        ? `Focuses on ${weak.map((w) => `${w.readiness.domainId} (${w.readiness.accuracy}%)`).join(', ')}: domains below 75% with at least ${MIN_EVIDENCE} recent answers, weighted by exam weight and gap.`
        : `Needs at least ${MIN_EVIDENCE} recent answers in a domain that is below 75%. No domain qualifies yet${answers.length ? '' : '; start with the diagnostic'}.`,
      disabled: !weak.length,
      start: () => onStart({ items: weakAreasSet(questions, answers, weights, size, seed()).picks, mode: 'practice', title: 'Weak Areas' }),
      cta: `Start ${size} questions`,
    },
    {
      id: 'review',
      title: 'Spaced review',
      body: due ? `${due} question${due === 1 ? ' is' : 's are'} due. Each correct answer in a row pushes the next check further out: 1, 3, 7, 14, then 30 days.` : 'Nothing is due. Questions you answer correctly come back after 1, 3, 7, 14 and 30 days.',
      disabled: !due,
      start: () => onStart({ items: spacedReviewSet(questions, answers, size), mode: 'practice', title: 'Spaced review' }),
      cta: `Review ${Math.min(due, size)} due`,
    },
  ]
  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Adaptive practice</h2>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          Questions per set
          <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-navy-700 dark:bg-navy-800">
            {[10, 15, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.id} className={`flex flex-col ${preset === c.id ? 'ring-2 ring-accent-500' : ''}`}>
            <h3 className="font-semibold">{c.title}</h3>
            <p className="mt-1 flex-1 text-sm text-slate-600 dark:text-slate-300">{c.body}</p>
            <Button className="mt-4" size="sm" variant={preset === c.id ? 'primary' : 'secondary'} disabled={!ready || c.disabled} onClick={c.start}>{c.cta}</Button>
          </Card>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">These sets are chosen by fixed, explained rules from your saved answers. They are not generated by AI.</p>
    </>
  )
}
