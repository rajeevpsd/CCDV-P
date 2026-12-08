import VoiceControls from '../components/VoiceControls.tsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { chapters, domains, getChapterMeta } from '../data/meta.ts'
import { loadDomainChapters } from '../data/lessons.ts'
import { estimateMinutes, podcast, podcastSupported, usePodcast } from '../lib/podcast.ts'
import { useProgress } from '../lib/progress.tsx'
import type { ChapterMeta } from '../types/content'
import LearnTabs from '../components/LearnTabs.tsx'
import { Button, Card, EmptyState, PageHeader, Pill } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'

function useMinutes(rate: number) {
  const [mins, setMins] = useState<Record<string, number> | null>(null)
  useEffect(() => {
    let live = true
    Promise.all(domains.map((d) => loadDomainChapters(d.id))).then((all) => {
      if (live) setMins(Object.fromEntries(all.flat().map((c) => [c.id, estimateMinutes(c, rate)])))
    })
    return () => {
      live = false
    }
  }, [rate])
  return mins
}

const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)

export default function Podcast() {
  const s = usePodcast()
  const { chapters: progress } = useProgress()
  const mins = useMinutes(s.rate)
  const [open, setOpen] = useState<string | null>(null)
  const saved = podcast.savedPosition()
  const unfinished = chapters.filter((c) => !progress[c.id]?.completedAt)
  const total = (list: ChapterMeta[]) => (mins ? fmt(list.reduce((a, c) => a + (mins[c.id] ?? 0), 0)) : '…')
  const current = s.tracks[s.trackIndex]?.id

  if (!podcastSupported)
    return (
      <>
        <PageHeader title="Learn" />
        <LearnTabs />
        <EmptyState title="Audio isn't available in this browser">Podcast mode uses the browser's built-in speech. Try a current version of Chrome, Edge or Safari.</EmptyState>
      </>
    )

  const playlists: { id: string; name: string; hint: string; tracks: ChapterMeta[] }[] = [
    { id: 'all', name: 'Full course', hint: 'All 50 chapters in domain order', tracks: chapters },
    { id: 'unfinished', name: 'Unfinished chapters', hint: 'Chapters you have not marked complete', tracks: unfinished },
    ...domains.map((d) => ({ id: d.id, name: `${d.id} ${d.officialName}`, hint: `${d.weightPercent}% of the exam`, tracks: chapters.filter((c) => c.domainId === d.id) })),
  ]

  return (
    <>
      <PageHeader title="Learn" intro="Listen to the lessons like a podcast. Playback continues while you move around the app, and your place is remembered." />
      <LearnTabs />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Now playing</h2>
          {s.tracks.length ? (
            <div className="mt-2">
              <p className="text-lg font-semibold">{s.status === 'idle' ? 'Playlist finished' : `${s.tracks[s.trackIndex]?.id} · ${s.tracks[s.trackIndex]?.title}`}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{s.playlistName} · track {s.trackIndex + 1} of {s.tracks.length}</p>
              {s.segments.length > 0 && s.status !== 'idle' && (
                <ol className="mt-3 flex flex-wrap gap-1.5">
                  {s.segments.map((seg, i) => (
                    <li key={seg.id}>
                      <button type="button" onClick={() => podcast.jumpToSegment(seg.id)} aria-current={i === s.segmentIndex ? 'step' : undefined} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${i === s.segmentIndex ? 'border-accent-500 bg-accent-500/10 text-accent-700 dark:text-accent-300' : i < s.segmentIndex ? 'border-slate-200 text-slate-400 dark:border-navy-700' : 'border-slate-300 text-slate-600 dark:border-navy-700 dark:text-slate-300'}`}>
                        {seg.label}
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : saved ? (
            <div className="mt-2">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                You stopped at <strong>{saved.trackIds[saved.trackIndex]}</strong> in “{saved.playlistName}”.
              </p>
              <Button
                className="mt-3"
                onClick={() => {
                  const tracks = saved.trackIds.map((id) => getChapterMeta(id)).filter((x): x is ChapterMeta => Boolean(x))
                  void podcast.play(saved.playlistName, tracks, Math.min(saved.trackIndex, tracks.length - 1))
                }}
              >
                Resume from that chapter
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Nothing playing. Pick a playlist below.</p>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold">Voice and speed</h2>
          <VoiceControls layout="stacked" />
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Times are estimates at about 155 words a minute at 1×. Available voices depend on your device and browser. Your choice is remembered and also applies to chapter narration.</p>
        </Card>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Playlists</h2>
      <div className="space-y-3">
        {playlists.map((pl) => (
          <Card key={pl.id} className="!p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{pl.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{pl.hint} · {pl.tracks.length} chapters · {total(pl.tracks)}</p>
              </div>
              <Button size="sm" disabled={!pl.tracks.length} onClick={() => void podcast.play(pl.name, pl.tracks)}>
                <Icon d="M7 4l13 8-13 8z" className="h-4 w-4" /> Play
              </Button>
              <Button size="sm" variant="ghost" aria-expanded={open === pl.id} onClick={() => setOpen(open === pl.id ? null : pl.id)} disabled={!pl.tracks.length}>
                {open === pl.id ? 'Hide chapters' : 'Chapters'}
              </Button>
            </div>
            {open === pl.id && (
              <ol className="mt-3 divide-y divide-slate-100 border-t border-slate-100 dark:divide-navy-800 dark:border-navy-800">
                {pl.tracks.map((c, i) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="w-14 font-mono text-xs text-slate-400">{c.id}</span>
                    <Link to={`/learn/${c.id}`} className={`flex-1 hover:underline ${current === c.id ? 'font-semibold text-accent-600 dark:text-accent-400' : ''}`}>{c.title}</Link>
                    {progress[c.id]?.listenedAt && <Pill tone="accent">Listened</Pill>}
                    {progress[c.id]?.completedAt && <Pill tone="emerald">Completed</Pill>}
                    <span className="w-14 text-right text-xs text-slate-500 dark:text-slate-400">{mins ? `${mins[c.id]} min` : ''}</span>
                    <Button size="sm" variant="secondary" onClick={() => void podcast.play(pl.name, pl.tracks, i)} aria-label={`Play from ${c.id}`}>Play from here</Button>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        ))}
      </div>
    </>
  )
}
