import { useCallback, useEffect, useRef, useState } from 'react'

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

export type NarrationState = 'idle' | 'playing' | 'paused'

/**
 * Browser text-to-speech over a list of segments (one per lesson part). Long text is split
 * into sentence-sized chunks because some browsers stop long utterances early.
 */
export function useNarration(segments: { id: string; text: string }[]) {
  const [state, setState] = useState<NarrationState>('idle')
  const [current, setCurrent] = useState<string | null>(null)
  const [rate, setRate] = useState(1)
  const queue = useRef<{ id: string; text: string }[]>([])
  const cancelled = useRef(false)

  const stop = useCallback(() => {
    if (!speechSupported) return
    cancelled.current = true
    queue.current = []
    window.speechSynthesis.cancel()
    setState('idle')
    setCurrent(null)
  }, [])

  useEffect(() => stop, [stop])

  const speakNext = useCallback(() => {
    const next = queue.current.shift()
    if (!next || cancelled.current) {
      if (!cancelled.current) {
        setState('idle')
        setCurrent(null)
      }
      return
    }
    setCurrent(next.id)
    const u = new SpeechSynthesisUtterance(next.text)
    u.rate = rate
    u.onend = () => speakNext()
    u.onerror = () => speakNext()
    window.speechSynthesis.speak(u)
  }, [rate])

  const play = useCallback(
    (fromId?: string) => {
      if (!speechSupported) return
      window.speechSynthesis.cancel()
      cancelled.current = false
      const start = fromId ? Math.max(0, segments.findIndex((s) => s.id === fromId)) : 0
      queue.current = segments.slice(start).flatMap((s) => chunk(s.text).map((text) => ({ id: s.id, text })))
      setState('playing')
      speakNext()
    },
    [segments, speakNext],
  )

  const pause = useCallback(() => {
    if (!speechSupported) return
    window.speechSynthesis.pause()
    setState('paused')
  }, [])

  const resume = useCallback(() => {
    if (!speechSupported) return
    window.speechSynthesis.resume()
    setState('playing')
  }, [])

  return { supported: speechSupported, state, current, rate, setRate, play, pause, resume, stop }
}

export function chunk(text: string, max = 220): string[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  let buf = ''
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > max && buf) {
      out.push(buf)
      buf = s
    } else buf = (buf + ' ' + s).trim()
  }
  if (buf) out.push(buf)
  return out
}
