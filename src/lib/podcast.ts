// Podcast engine: plays lessons as audio with the browser's speech synthesis.
// A single module-level instance, so playback continues while the learner moves
// between pages. Pause is implemented as cancel-and-remember, which works the same
// in every browser (native pause/resume is unreliable in some).
import { useSyncExternalStore } from 'react'
import type { Chapter, ChapterMeta, DomainId } from '../types/content'
import { loadDomainChapters } from '../data/lessons.ts'
import { partOrder } from '../data/lessonParts.ts'
import { toSpeech } from '../components/Markdown.tsx'
import { chunk } from './speech.ts'

export const podcastSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

export interface Segment {
  id: string
  label: string
  chunks: string[]
}

export interface PodcastState {
  status: 'idle' | 'loading' | 'playing' | 'paused'
  playlistName: string
  tracks: ChapterMeta[]
  trackIndex: number
  segmentIndex: number
  chunkIndex: number
  segments: Segment[]
  rate: number
  voiceURI: string | null
}

const STORAGE_KEY = 'ccdvp-podcast'
const WORDS_PER_MINUTE = 155

export function chapterSegments(c: Chapter): Segment[] {
  return [
    { id: 'title', label: 'Introduction', chunks: [`Chapter ${c.id.replace('-C', ', chapter ')}. ${c.title}.`] },
    ...partOrder.map((p) => ({ id: p.key, label: p.title, chunks: chunk(`${p.title}. ${toSpeech(c.parts[p.key].body)}`) })),
  ]
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '')

/**
 * Find which chunk of a segment holds the start of a paragraph the learner clicked.
 * Compares letters and digits only, so Markdown and punctuation differences don't matter.
 * Returns 0 when the text can't be found.
 */
export function locateChunk(chunks: string[], paragraph: string): number {
  const needle = norm(paragraph).slice(0, 40)
  if (needle.length < 8) return 0
  let joined = ''
  const starts: number[] = []
  for (const c of chunks) {
    starts.push(joined.length)
    joined += norm(c)
  }
  for (let len = needle.length; len >= 8; len -= 8) {
    const at = joined.indexOf(needle.slice(0, len))
    if (at >= 0) {
      let i = 0
      while (i + 1 < starts.length && starts[i + 1] <= at) i++
      return i
    }
  }
  return 0
}

export function estimateMinutes(c: Chapter, rate = 1): number {
  const words = chapterSegments(c).flatMap((s) => s.chunks).join(' ').split(/\s+/).length
  return Math.max(1, Math.round(words / (WORDS_PER_MINUTE * rate)))
}

async function loadChapter(meta: ChapterMeta): Promise<Chapter | undefined> {
  const chs = await loadDomainChapters(meta.domainId as DomainId)
  return chs.find((c) => c.id === meta.id)
}

type Saved = Pick<PodcastState, 'playlistName' | 'trackIndex' | 'segmentIndex' | 'rate' | 'voiceURI'> & { trackIds: string[] }

class PodcastEngine {
  state: PodcastState = { status: 'idle', playlistName: '', tracks: [], trackIndex: 0, segmentIndex: 0, chunkIndex: 0, segments: [], rate: 1, voiceURI: null }
  private listeners = new Set<() => void>()
  private generation = 0
  onTrackFinished: ((chapterId: string) => void) | null = null

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null
      if (saved) this.state = { ...this.state, rate: saved.rate ?? 1, voiceURI: saved.voiceURI ?? null }
    } catch {
      /* ignore */
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getState = () => this.state

  private set(patch: Partial<PodcastState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
    this.persist()
  }

  private persist() {
    const s = this.state
    try {
      const saved: Saved = { playlistName: s.playlistName, trackIds: s.tracks.map((t) => t.id), trackIndex: s.trackIndex, segmentIndex: s.segmentIndex, rate: s.rate, voiceURI: s.voiceURI }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch {
      /* storage may be unavailable */
    }
  }

  /** The last playlist and position, so the Podcast page can offer "Resume". */
  savedPosition(): Saved | null {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Saved | null
      return s && s.trackIds?.length ? s : null
    } catch {
      return null
    }
  }

  async play(playlistName: string, tracks: ChapterMeta[], trackIndex = 0, segmentId?: string, paragraph?: string) {
    if (!podcastSupported || !tracks.length) return
    this.halt()
    this.set({ status: 'loading', playlistName, tracks, trackIndex, segmentIndex: 0, chunkIndex: 0, segments: [] })
    await this.loadTrack(trackIndex, segmentId, 0, paragraph)
  }

  private async loadTrack(trackIndex: number, segmentId?: string, segmentIndex = 0, paragraph?: string): Promise<void> {
    const meta = this.state.tracks[trackIndex]
    if (!meta) {
      this.finishPlaylist()
      return
    }
    const gen = ++this.generation
    this.set({ status: 'loading', trackIndex })
    const chapter = await loadChapter(meta)
    if (gen !== this.generation) return
    if (!chapter) return this.loadTrack(trackIndex + 1)
    const segments = chapterSegments(chapter)
    const idx = segmentId ? Math.max(0, segments.findIndex((s) => s.id === segmentId)) : Math.min(segmentIndex, segments.length - 1)
    const chunkIndex = paragraph && segments[idx] ? locateChunk(segments[idx].chunks, paragraph) : 0
    this.set({ segments, segmentIndex: idx, chunkIndex, status: 'playing' })
    this.updateMediaSession()
    this.speak()
  }

  private speak() {
    const s = this.state
    const seg = s.segments[s.segmentIndex]
    if (!seg) return
    const text = seg.chunks[s.chunkIndex]
    const gen = ++this.generation
    const u = new SpeechSynthesisUtterance(text)
    u.rate = s.rate
    if (s.voiceURI) {
      const v = window.speechSynthesis.getVoices().find((x) => x.voiceURI === s.voiceURI)
      if (v) u.voice = v
    }
    const advance = () => {
      if (gen !== this.generation || this.state.status !== 'playing') return
      this.advance()
    }
    u.onend = advance
    u.onerror = advance
    window.speechSynthesis.speak(u)
  }

  private advance() {
    const s = this.state
    const seg = s.segments[s.segmentIndex]
    if (seg && s.chunkIndex + 1 < seg.chunks.length) {
      this.set({ chunkIndex: s.chunkIndex + 1 })
      return this.speak()
    }
    if (s.segmentIndex + 1 < s.segments.length) {
      this.set({ segmentIndex: s.segmentIndex + 1, chunkIndex: 0 })
      return this.speak()
    }
    const finished = s.tracks[s.trackIndex]
    if (finished) this.onTrackFinished?.(finished.id)
    void this.loadTrack(s.trackIndex + 1)
  }

  private finishPlaylist() {
    this.halt()
    this.set({ status: 'idle', segmentIndex: 0, chunkIndex: 0 })
  }

  /** Stop speech without changing the position. */
  private halt() {
    this.generation++
    if (podcastSupported) window.speechSynthesis.cancel()
  }

  pause() {
    if (this.state.status !== 'playing') return
    this.halt()
    this.set({ status: 'paused' })
  }

  resume() {
    if (this.state.status !== 'paused') return
    this.set({ status: 'playing' })
    this.speak()
  }

  toggle() {
    if (this.state.status === 'playing') this.pause()
    else if (this.state.status === 'paused') this.resume()
  }

  close() {
    this.halt()
    this.set({ status: 'idle', tracks: [], segments: [], playlistName: '', trackIndex: 0, segmentIndex: 0, chunkIndex: 0 })
  }

  seekSegment(delta: number) {
    const s = this.state
    const i = s.segmentIndex + delta
    if (i < 0) return this.seekTrack(-1, true)
    if (i >= s.segments.length) return this.seekTrack(1)
    this.halt()
    this.set({ segmentIndex: i, chunkIndex: 0, status: 'playing' })
    this.speak()
  }

  seekTrack(delta: number, toEnd = false) {
    const i = this.state.trackIndex + delta
    if (i < 0 || i >= this.state.tracks.length) return
    this.halt()
    void this.loadTrack(i, undefined, toEnd ? 99 : 0)
  }

  jumpToSegment(id: string, paragraph?: string) {
    const i = this.state.segments.findIndex((s) => s.id === id)
    if (i < 0) return
    this.halt()
    const chunkIndex = paragraph ? locateChunk(this.state.segments[i].chunks, paragraph) : 0
    this.set({ segmentIndex: i, chunkIndex, status: 'playing' })
    this.speak()
  }

  setRate(rate: number) {
    this.set({ rate })
    if (this.state.status === 'playing') {
      this.halt()
      this.set({ status: 'playing' })
      this.speak()
    }
  }

  setVoice(voiceURI: string | null) {
    this.set({ voiceURI })
    if (this.state.status === 'playing') {
      this.halt()
      this.set({ status: 'playing' })
      this.speak()
    }
  }

  private updateMediaSession() {
    try {
      if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
      const t = this.state.tracks[this.state.trackIndex]
      navigator.mediaSession.metadata = new MediaMetadata({ title: t ? `${t.id} ${t.title}` : 'CCDV-P lesson', artist: 'CCDV-P Trainer', album: this.state.playlistName })
      navigator.mediaSession.setActionHandler('play', () => this.resume())
      navigator.mediaSession.setActionHandler('pause', () => this.pause())
      navigator.mediaSession.setActionHandler('nexttrack', () => this.seekTrack(1))
      navigator.mediaSession.setActionHandler('previoustrack', () => this.seekTrack(-1))
    } catch {
      /* optional */
    }
  }
}

export const podcast = new PodcastEngine()

export function usePodcast(): PodcastState {
  return useSyncExternalStore(podcast.subscribe, podcast.getState, podcast.getState)
}

export function useVoices(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(subscribeVoices, getVoices, getVoices)
}

let voiceCache: SpeechSynthesisVoice[] = []
function getVoices() {
  if (!podcastSupported) return voiceCache
  const v = window.speechSynthesis.getVoices()
  if (v.length !== voiceCache.length) voiceCache = v
  return voiceCache
}
function subscribeVoices(fn: () => void) {
  if (!podcastSupported) return () => {}
  window.speechSynthesis.addEventListener('voiceschanged', fn)
  return () => window.speechSynthesis.removeEventListener('voiceschanged', fn)
}
