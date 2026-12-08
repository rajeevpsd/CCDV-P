import { Link } from 'react-router'
import type { Question } from '../types/content'
import { getChapterMeta, getDomain } from '../data/meta.ts'
import { Inline } from './Markdown.tsx'
import SourceList from './SourceList.tsx'
import { Pill } from './ui.tsx'
import Icon from './Icon.tsx'

const diffTone = { foundation: 'accent', intermediate: 'brand', advanced: 'amber' } as const

export function QuestionMetaRow({ q, showDifficulty = true }: { q: Question; showDifficulty?: boolean }) {
  const d = getDomain(q.domainId)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Pill tone="brand">{q.domainId}</Pill>
      <span className="text-xs text-slate-500 dark:text-slate-400">{d?.officialName}</span>
      {showDifficulty && <Pill tone={diffTone[q.difficulty]}>{q.difficulty}</Pill>}
    </div>
  )
}

/**
 * One question with its options. `revealed` shows which options were right and why;
 * leave it false whenever answers must stay hidden (exam-condition mocks).
 */
export default function QuestionView({
  q,
  selected,
  onChange,
  revealed,
  locked = false,
}: {
  q: Question
  selected: string[]
  onChange: (next: string[]) => void
  revealed: boolean
  locked?: boolean
}) {
  const multi = q.type === 'multiple'
  const toggle = (id: string) => {
    if (locked || revealed) return
    if (!multi) return onChange([id])
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id))
    else if (selected.length < q.selectCount) onChange([...selected, id])
  }
  return (
    <div>
      <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300"><Inline text={q.scenario} /></p>
      <p className="mt-4 font-semibold text-slate-900 dark:text-white"><Inline text={q.stem} /></p>
      <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{multi ? `Choose ${q.selectCount}.` : 'Choose 1.'}</p>
      <fieldset className="mt-3 space-y-2">
        <legend className="sr-only">Answer options</legend>
        {q.options.map((o) => {
          const isSel = selected.includes(o.id)
          const state = revealed ? (o.isCorrect ? 'correct' : isSel ? 'wrong' : 'plain') : isSel ? 'selected' : 'plain'
          const styles = {
            correct: 'border-emerald-600 bg-emerald-500/10 dark:border-emerald-400',
            wrong: 'border-rose-600 bg-rose-500/10 dark:border-rose-400',
            selected: 'border-brand-500 bg-brand-500/5 ring-1 ring-brand-500',
            plain: 'border-slate-200 hover:border-slate-300 dark:border-navy-700 dark:hover:border-navy-700/80',
          }[state]
          const blocked = !isSel && multi && selected.length >= q.selectCount
          return (
            <div key={o.id} className={`rounded-xl border transition-colors ${styles}`}>
              <label className={`flex gap-3 p-3 ${locked || revealed ? 'cursor-default' : blocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type={multi ? 'checkbox' : 'radio'}
                  name={`q-${q.id}`}
                  value={o.id}
                  checked={isSel}
                  disabled={locked || revealed || blocked}
                  onChange={() => toggle(o.id)}
                  className="mt-1 h-4 w-4 shrink-0 accent-brand-600"
                />
                <span className="flex-1 text-sm text-slate-800 dark:text-slate-200">
                  <span className="mr-2 font-mono font-semibold text-slate-500">{o.id}.</span>
                  <Inline text={o.text} />
                </span>
                {revealed && (o.isCorrect || isSel) && (
                  <span className={`shrink-0 text-xs font-semibold ${o.isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                    {o.isCorrect ? (isSel ? 'Correct · your answer' : 'Correct') : 'Your answer'}
                  </span>
                )}
              </label>
              {revealed && <p className="border-t border-slate-200/70 px-3 py-2 pl-10 text-sm text-slate-600 dark:border-navy-700 dark:text-slate-300"><Inline text={o.rationale} /></p>}
            </div>
          )
        })}
      </fieldset>
    </div>
  )
}

export function Explanation({ q, correct }: { q: Question; correct: boolean | null }) {
  const ch = getChapterMeta(q.chapterId)
  return (
    <div className="mt-5 space-y-4 rounded-xl bg-slate-50 p-4 dark:bg-navy-800/60">
      {correct !== null && (
        <p className={`flex items-center gap-2 font-semibold ${correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
          <Icon d={correct ? 'M5 12l5 5 9-11' : 'M6 6l12 12M18 6L6 18'} className="h-5 w-5" />
          {correct ? 'Correct' : 'Not quite'}
        </p>
      )}
      <div>
        <h3 className="text-sm font-semibold">Explanation</h3>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300"><Inline text={q.explanation} /></p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Developer decision</h3>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300"><Inline text={q.developerDecision} /></p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Exam lesson</h3>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300"><Inline text={q.examLesson} /></p>
        </div>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-slate-200 pt-3 dark:border-navy-700">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Sources</h3>
          <SourceList ids={q.sourceIds} compact />
          {q.dependsOnTimeSensitiveFact && q.factsVerifiedOn && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Depends on product details that can change; last checked against the docs on {q.factsVerifiedOn}.</p>}
        </div>
        {ch && (
          <Link to={`/learn/${ch.id}`} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Study {ch.id}: {ch.title} →
          </Link>
        )}
      </div>
    </div>
  )
}
