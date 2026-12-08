import { useId } from 'react'
import { podcast, usePodcast, useVoices } from '../lib/podcast.ts'

export const RATES = [0.75, 0.9, 1, 1.15, 1.25, 1.5, 1.75, 2]

/** Lists English voices first, then the rest, each group by name. */
function sortVoices(voices: SpeechSynthesisVoice[]) {
  const en = (v: SpeechSynthesisVoice) => (v.lang.toLowerCase().startsWith('en') ? 0 : 1)
  return [...voices].sort((a, b) => en(a) - en(b) || a.name.localeCompare(b.name))
}

/**
 * Speed and voice pickers for narration. The choice is shared by the chapter reader,
 * the Podcast page and the mini player, and is remembered on this device.
 */
export default function VoiceControls({ layout = 'inline' }: { layout?: 'inline' | 'stacked' | 'compact' }) {
  const s = usePodcast()
  const voices = sortVoices(useVoices())
  const id = useId()
  const select = 'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-navy-700 dark:bg-navy-800'
  const known = !s.voiceURI || voices.some((v) => v.voiceURI === s.voiceURI)

  const speed = (
    <select id={`${id}-rate`} value={s.rate} onChange={(e) => podcast.setRate(Number(e.target.value))} className={layout === 'compact' ? `${select} !px-1.5 !py-1 text-xs` : select}>
      {[...new Set([...RATES, s.rate])].sort((a, b) => a - b).map((r) => <option key={r} value={r}>{r}×</option>)}
    </select>
  )
  const voice = (
    <select id={`${id}-voice`} value={s.voiceURI ?? ''} onChange={(e) => podcast.setVoice(e.target.value || null)} className={layout === 'compact' ? `${select} !py-1 max-w-[12rem] text-xs` : `${select} w-full ${layout === 'inline' ? 'sm:w-auto sm:min-w-[16rem]' : ''}`}>
      <option value="">Browser default voice</option>
      {!known && <option value={s.voiceURI!}>Saved voice (not on this device)</option>}
      {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
    </select>
  )

  if (layout === 'compact') {
    return (
      <div className="flex items-center gap-1.5">
        <label htmlFor={`${id}-rate`} className="sr-only">Speed</label>
        {speed}
        <label htmlFor={`${id}-voice`} className="sr-only">Voice</label>
        <span className="hidden xl:block">{voice}</span>
      </div>
    )
  }
  if (layout === 'stacked') {
    return (
      <div>
        <label className="mt-3 block text-sm" htmlFor={`${id}-voice`}>Voice</label>
        <div className="mt-1">{voice}</div>
        <label className="mt-3 block text-sm" htmlFor={`${id}-rate`}>Speed</label>
        <div className="mt-1">{speed}</div>
        {voices.length === 0 && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Your browser hasn't listed any voices yet, so the default voice is used.</p>}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`${id}-rate`} className="text-sm text-slate-600 dark:text-slate-300">Speed</label>
      {speed}
      <label htmlFor={`${id}-voice`} className="text-sm text-slate-600 dark:text-slate-300">Voice</label>
      {voice}
    </div>
  )
}
