import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { questions, getQuestion } from '../data/questionBank.ts'
import { chapters, domains, getChapterMeta } from '../data/meta.ts'
import type { DomainId, Question } from '../types/content'
import { useProgress } from '../lib/progress.tsx'
import { filterQuestions, sourceLabels, type Difficulty, type PracticeFilter, type PracticeSource } from '../lib/practice.ts'
import { isAnswerCorrect } from '../lib/grading.ts'
import { shuffle } from '../lib/random.ts'
import { pct } from '../lib/stats.ts'
import QuestionView, { Explanation, QuestionMetaRow } from '../components/QuestionView.tsx'
import { Button, Card, EmptyState, PageHeader, Pill, ProgressBar } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'

type Result = { id: string; correct: boolean; selected: string[] }

export default function Practice() {
  const [params] = useSearchParams()
  const [session, setSession] = useState<Question[] | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)

  const initial: PracticeFilter = {
    source: 'all',
    domains: params.get('domain') && domains.some((d) => d.id === params.get('domain')) ? [params.get('domain') as DomainId] : [],
    chapterId: params.get('chapter') && getChapterMeta(params.get('chapter')!) ? params.get('chapter') : null,
    difficulties: [],
  }

  if (results && session)
    return (
      <Summary
        results={results}
        onRetry={(ids) => {
          setResults(null)
          setSession(ids.map((id) => getQuestion(id)!).filter(Boolean))
        }}
        onNew={() => {
          setResults(null)
          setSession(null)
        }}
      />
    )
  if (session) return <Session key={session.map((q) => q.id).join()} items={session} onFinish={setResults} onQuit={(r) => (r.length ? setResults(r) : setSession(null))} />
  return <Setup initial={initial} onStart={setSession} />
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

function Setup({ initial, onStart }: { initial: PracticeFilter; onStart: (qs: Question[]) => void }) {
  const { answers, bookmarks, ready } = useProgress()
  const [f, setF] = useState<PracticeFilter>(initial)
  const [count, setCount] = useState<number | 'all'>(10)
  const matches = useMemo(() => filterQuestions(questions, f, answers, bookmarks), [f, answers, bookmarks])
  const chapterOptions = chapters.filter((c) => !f.domains.length || f.domains.includes(c.domainId))
  const start = () => {
    const picked = shuffle(matches)
    onStart(count === 'all' ? picked : picked.slice(0, count))
  }

  return (
    <>
      <PageHeader title="Practice" intro="Original scenario questions with an explanation for every option. Pick what to practise; your answers are saved in this browser." />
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
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Adaptive Smart Mix and Weak Areas modes arrive with the Study Coach in the next phase.</p>
        </Card>
      </div>
    </>
  )
}

function Session({ items, onFinish, onQuit }: { items: Question[]; onFinish: (r: Result[]) => void; onQuit: (r: Result[]) => void }) {
  const { recordAnswer, bookmarks, toggleBookmark } = useProgress()
  const [i, setI] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const q = items[i]
  const correct = checked ? isAnswerCorrect(q, selected) : null
  const bookmarked = bookmarks.has(q.id)

  const check = async () => {
    const ok = isAnswerCorrect(q, selected)
    setChecked(true)
    setResults((r) => [...r, { id: q.id, correct: ok, selected }])
    await recordAnswer({ questionId: q.id, domainId: q.domainId, chapterId: q.chapterId, selectedOptionIds: selected, correct: ok, mode: 'practice' })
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
        <h1 className="text-xl font-bold">Practice</h1>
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
        <div className="mt-4">
          <QuestionView q={q} selected={selected} onChange={setSelected} revealed={checked} />
        </div>
        {checked && <Explanation q={q} correct={correct} />}
        <div className="mt-5 flex justify-end gap-2">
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
