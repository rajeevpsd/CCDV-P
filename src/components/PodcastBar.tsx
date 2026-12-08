import { useEffect } from 'react'
import { Link } from 'react-router'
import { podcast, usePodcast } from '../lib/podcast.ts'
import { useProgress } from '../lib/progress.tsx'
import Icon from './Icon.tsx'
import VoiceControls from './VoiceControls.tsx'

/** Mini player shown on every page while a podcast playlist is loaded. */
export default function PodcastBar() {
  const s = usePodcast()
  const { markListened, ready } = useProgress()

  useEffect(() => {
    if (!ready) return
    podcast.onTrackFinished = (id) => void markListened(id)
    return () => {
      podcast.onTrackFinished = null
    }
  }, [markListened, ready])

  if (!s.tracks.length) return null
  const track = s.tracks[s.trackIndex]
  const seg = s.segments[s.segmentIndex]
  const finished = s.status === 'idle'
  const btn = 'grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-navy-800'

  return (
    <div role="region" aria-label="Podcast player" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:left-64 dark:border-navy-800 dark:bg-navy-900/95">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {finished ? 'Playlist finished' : track ? <Link to={`/learn/${track.id}`} className="hover:underline">{track.id} · {track.title}</Link> : ''}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            {s.status === 'loading' ? 'Loading…' : finished ? s.playlistName : `${seg?.label ?? ''} · track ${s.trackIndex + 1} of ${s.tracks.length} · ${s.playlistName}`}
          </p>
        </div>
        {!finished && (
          <>
            <button type="button" className={btn} onClick={() => podcast.seekSegment(-1)} aria-label="Previous section">
              <Icon d="M11 18l-6-6 6-6M19 18l-6-6 6-6" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => podcast.toggle()}
              disabled={s.status === 'loading'}
              aria-label={s.status === 'playing' ? 'Pause' : 'Play'}
              className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white hover:bg-brand-500 disabled:opacity-60"
            >
              <Icon d={s.status === 'playing' ? 'M8 5v14M16 5v14' : 'M7 4l13 8-13 8z'} className="h-5 w-5" />
            </button>
            <button type="button" className={btn} onClick={() => podcast.seekSegment(1)} aria-label="Next section">
              <Icon d="M13 6l6 6-6 6M5 6l6 6-6 6" className="h-4 w-4" />
            </button>
            <button type="button" className={`${btn} hidden sm:grid`} onClick={() => podcast.seekTrack(1)} disabled={s.trackIndex + 1 >= s.tracks.length} aria-label="Next chapter">
              <Icon d="M5 5l9 7-9 7zM18 5v14" className="h-4 w-4" />
            </button>
            <div className="hidden sm:block"><VoiceControls layout="compact" /></div>
          </>
        )}
        {finished && (
          <button type="button" onClick={() => void podcast.play(s.playlistName, s.tracks, 0)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-slate-100 dark:text-brand-400 dark:hover:bg-navy-800">
            Play again
          </button>
        )}
        <Link to="/learn/podcast" className="hidden rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:block dark:text-slate-300 dark:hover:bg-navy-800">Playlist</Link>
        <button type="button" className={btn} onClick={() => podcast.close()} aria-label="Close player">
          <Icon d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
