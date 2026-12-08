import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { chapters, getDomain, questionMeta } from '../data/meta.ts'
import { useChapter } from '../data/lessons.ts'
import { parseKnowledgeChecks, parseQuickRecall, partOrder } from '../data/lessonParts.ts'
import { useProgress } from '../lib/progress.tsx'
import { podcast, podcastSupported, usePodcast } from '../lib/podcast.ts'
import Markdown from '../components/Markdown.tsx'
import RevealList from '../components/Reveal.tsx'
import SourceList from '../components/SourceList.tsx'
import { Button, ButtonLink, Card, Loading, Pill } from '../components/ui.tsx'
import NotFound from './NotFound.tsx'
import TutorButton from '../components/TutorButton.tsx'
import VoiceControls from '../components/VoiceControls.tsx'
import { lessonPrompt, lessonRequests } from '../lib/tutor.ts'

export default function Chapter() {
  const { chapterId } = useParams()
  const loaded = useChapter(chapterId)
  const { chapters: progress, openChapter, setChapterComplete, ready } = useProgress()

  useEffect(() => {
    if (ready && chapterId && loaded.status === 'ready' && loaded.value) void openChapter(chapterId)
    // Record the visit once per chapter, after the store is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, chapterId, loaded.status])

  const chapter = loaded.status === 'ready' ? loaded.value : undefined
  const pod = usePodcast()

  if (loaded.status === 'loading') return <Loading what="chapter" />
  if (!chapter) return <NotFound />

  const domain = getDomain(chapter.domainId)!
  const idx = chapters.findIndex((c) => c.id === chapter.id)
  const prev = chapters[idx - 1]
  const next = chapters[idx + 1]
  const complete = Boolean(progress[chapter.id]?.completedAt)
  const meta = chapters[idx]
  const domainTracks = chapters.filter((c) => c.domainId === chapter.domainId)
  const onThis = pod.tracks[pod.trackIndex]?.id === chapter.id
  const qCount = questionMeta.filter((q) => q.chapterId === chapter.id).length

  /** Click a paragraph, list item or heading to start narration from that point. */
  const readFrom = (e: React.MouseEvent, key: string) => {
    if (!podcastSupported) return
    const target = e.target as HTMLElement
    if (target.closest('a, button, summary, input, pre, table, code')) return
    if (window.getSelection()?.toString()) return
    const block = target.closest('p, li, h3, h4, blockquote')
    const text = block?.textContent?.trim()
    if (!text) return
    if (onThis && pod.segments.length) podcast.jumpToSegment(key, text)
    else void podcast.play(`Chapter ${chapter.id}`, [meta], 0, key, text)
  }

  return (
    <article>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-slate-500 dark:text-slate-400">
        <Link to="/learn" className="hover:underline">Learn</Link>
        <span className="mx-2">/</span>
        <span>{domain.id} {domain.officialName}</span>
      </nav>
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="brand">{chapter.id}</Pill>
          <Pill>{domain.weightPercent}% of exam</Pill>
          {complete && <Pill tone="emerald">Completed</Pill>}
          {progress[chapter.id]?.listenedAt && <Pill tone="accent">Listened</Pill>}
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{chapter.title}</h1>
      </header>

      {podcastSupported ? (
        <Card className="mb-6 !p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-semibold">Listen</span>
            {onThis && pod.status === 'playing' ? (
              <Button size="sm" variant="secondary" onClick={() => podcast.pause()}>Pause</Button>
            ) : onThis && pod.status === 'paused' ? (
              <Button size="sm" onClick={() => podcast.resume()}>Resume</Button>
            ) : (
              <Button size="sm" onClick={() => void podcast.play(`Chapter ${chapter.id}`, [meta])}>Play chapter</Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => podcast.close()} disabled={!onThis || pod.status === 'idle'}>Stop</Button>
            <Button size="sm" variant="secondary" onClick={() => void podcast.play(`${domain.id} from ${chapter.id}`, domainTracks, domainTracks.findIndex((c) => c.id === chapter.id))}>
              Play {domain.id} from here
            </Button>
            <Link to="/learn/podcast" className="ml-auto text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">Podcast playlists</Link>
          </div>
          <div className="mt-2"><VoiceControls /></div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Click any paragraph to read from there. Narration uses your browser's speech engine, so voices and quality depend on your device. Your voice and speed are remembered. Code and tables are announced, not read out.</p>
        </Card>
      ) : (
        <p className="mb-6 text-xs text-slate-500 dark:text-slate-400">Narration isn't available in this browser.</p>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="space-y-6">
          {partOrder.map(({ key, title }) => {
            const part = chapter.parts[key]
            const checks = key === 'knowledgeChecks' ? parseKnowledgeChecks(part.body) : null
            const recall = key === 'quickRecall' ? parseQuickRecall(part.body) : null
            const speaking = onThis && pod.status !== 'idle' && pod.segments[pod.segmentIndex]?.id === key
            return (
              <section key={key} id={key} aria-labelledby={`h-${key}`} className={`scroll-mt-20 rounded-2xl border bg-white p-5 shadow-sm dark:bg-navy-900 ${speaking ? 'border-accent-500 ring-2 ring-accent-500/30' : 'border-slate-200 dark:border-navy-800'}`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 id={`h-${key}`} className="text-lg font-semibold">{title}</h2>
                  <div className="flex shrink-0 items-center gap-3">
                  <TutorButton label="Ask tutor" requests={lessonRequests} build={(r) => lessonPrompt(chapter, r, key)} />
                  {podcastSupported && (
                    <button type="button" onClick={() => (onThis && pod.segments.length ? podcast.jumpToSegment(key) : void podcast.play(`Chapter ${chapter.id}`, [meta], 0, key))} className="shrink-0 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400" aria-label={`Listen from ${title}`}>
                      Listen from here
                    </button>
                  )}
                  </div>
                </div>
                {checks ? <div className="mt-3"><RevealList items={checks} markdown /></div> : recall ? <div className="mt-3"><RevealList items={recall} /></div> : <div onClick={(e) => readFrom(e, key)} className={podcastSupported ? 'read-from' : undefined}><Markdown text={part.body} /></div>}
                <details className="mt-3 border-t border-slate-100 pt-2 dark:border-navy-800">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Sources ({part.sourceIds.length}){part.timeSensitive && part.verifiedOn ? ` · time-sensitive, verified ${part.verifiedOn}` : ''}
                  </summary>
                  <SourceList ids={part.sourceIds} />
                </details>
              </section>
            )
          })}

          <Card>
            <h2 className="text-lg font-semibold">Finish this chapter</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Mark it complete when you can answer the knowledge checks without looking. Completion feeds your progress on Home.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant={complete ? 'secondary' : 'primary'} onClick={() => void setChapterComplete(chapter.id, !complete)} disabled={!ready}>
                {complete ? 'Mark as not complete' : 'Mark chapter complete'}
              </Button>
              {qCount > 0 && <ButtonLink to={`/practice?chapter=${chapter.id}`} variant="secondary">Practise this chapter ({qCount} questions)</ButtonLink>}
              <TutorButton size="md" requests={lessonRequests} build={(r) => lessonPrompt(chapter, r)} />
            </div>
          </Card>

          <nav aria-label="Chapter navigation" className="flex flex-wrap justify-between gap-3">
            {prev ? <Link to={`/learn/${prev.id}`} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">← {prev.id} {prev.title}</Link> : <span />}
            {next && <Link to={`/learn/${next.id}`} className="text-right text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">{next.id} {next.title} →</Link>}
          </nav>
        </div>

        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">On this page</p>
            <ul className="space-y-1 text-sm">
              {partOrder.map(({ key, title }) => (
                <li key={key}>
                  <a href={`#${key}`} onClick={(e) => { e.preventDefault(); document.getElementById(key)?.scrollIntoView({ behavior: 'smooth' }) }} className={`block rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-navy-800 ${onThis && pod.segments[pod.segmentIndex]?.id === key ? 'font-semibold text-accent-600 dark:text-accent-400' : 'text-slate-600 dark:text-slate-300'}`}>
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </article>
  )
}
