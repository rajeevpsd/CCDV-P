import { Link } from 'react-router'
import { chapters, chaptersFor, domains, getChapterMeta } from '../data/meta.ts'
import { useProgress } from '../lib/progress.tsx'
import { ButtonLink, Card, PageHeader, ProgressBar } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'
import LearnTabs from '../components/LearnTabs.tsx'

export default function Learn() {
  const { chapters: progress, ready } = useProgress()
  const done = chapters.filter((c) => progress[c.id]?.completedAt).length
  const last = Object.values(progress).sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt))[0]
  const lastMeta = last ? getChapterMeta(last.chapterId) : undefined
  const nextUp = chapters.find((c) => !progress[c.id]?.completedAt)

  return (
    <>
      <PageHeader
        title="Learn"
        intro="Lessons for every exam domain. Each chapter covers what to know, how it works, a worked example, a decision framework, exam signals, common traps and knowledge checks, with source labels on every part."
      />
      <LearnTabs />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          {ready && lastMeta ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent-600 dark:text-accent-400">Continue where you left off</p>
              <h2 className="mt-1 text-lg font-semibold">{lastMeta.title}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{lastMeta.id} · opened {new Date(last.lastOpenedAt).toLocaleDateString()}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink to={`/learn/${lastMeta.id}`}>Resume chapter</ButtonLink>
                {nextUp && nextUp.id !== lastMeta.id && <ButtonLink to={`/learn/${nextUp.id}`} variant="secondary">First unfinished: {nextUp.id}</ButtonLink>}
              </div>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent-600 dark:text-accent-400">Start here</p>
              <h2 className="mt-1 text-lg font-semibold">{chapters[0].title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">Domain 1 sets up the agent concepts the other domains build on.</p>
              <div className="mt-4"><ButtonLink to={`/learn/${chapters[0].id}`}>Open the first chapter</ButtonLink></div>
            </>
          )}
        </Card>
        <Card>
          <p className="text-sm font-semibold">Chapters completed</p>
          <p className="mt-1 text-3xl font-bold">{done}<span className="text-lg font-medium text-slate-400"> / {chapters.length}</span></p>
          <div className="mt-3"><ProgressBar value={done} max={chapters.length} label="Chapters completed" tone="accent" /></div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">You mark a chapter complete at the end of it.</p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {domains.map((d) => {
          const chs = chaptersFor(d.id)
          const dDone = chs.filter((c) => progress[c.id]?.completedAt).length
          return (
            <Card key={d.id}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">
                  <span className="mr-2 font-mono text-xs text-slate-500 dark:text-slate-400">{d.id}</span>
                  {d.officialName}
                </h2>
                <span className="shrink-0 rounded-full bg-brand-500/10 px-2 py-0.5 text-xs font-semibold text-brand-600 dark:text-brand-400">{d.weightPercent}%</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <ProgressBar value={dDone} max={chs.length} label={`${d.id} chapters completed`} tone="accent" />
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{dDone}/{chs.length}</span>
              </div>
              <ol className="mt-3 space-y-0.5 text-sm">
                {chs.map((c) => {
                  const complete = Boolean(progress[c.id]?.completedAt)
                  return (
                    <li key={c.id}>
                      <Link to={`/learn/${c.id}`} className="flex gap-2 rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800">
                        <span className="font-mono text-xs leading-5 text-slate-400">{c.id.split('-')[1]}</span>
                        <span className="flex-1">{c.title}</span>
                        {complete && (
                          <span className="text-accent-600 dark:text-accent-400" title="Completed">
                            <Icon d="M5 12l5 5 9-11" className="h-4 w-4" />
                            <span className="sr-only">Completed</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )
        })}
      </div>
    </>
  )
}
