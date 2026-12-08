import { useState } from 'react'
import { useProgress } from '../lib/progress.tsx'
import { isTutorUrl } from '../lib/exchange.ts'
import Dialog from './Dialog.tsx'
import { Button } from './ui.tsx'

/**
 * "Ask AI Tutor": copies a context prompt for the learner's Claude.ai Project and opens it.
 * The app sends nothing; the learner pastes the prompt themselves.
 */
export default function TutorButton({ requests, build, label = 'Ask AI Tutor', size = 'sm' }: { requests: string[]; build: (request: string) => string; label?: string; size?: 'sm' | 'md' }) {
  const { settings, setSetting } = useProgress()
  const saved = typeof settings.tutorProjectUrl === 'string' ? settings.tutorProjectUrl : ''
  const [open, setOpen] = useState(false)
  const [request, setRequest] = useState(requests[0])
  const [custom, setCustom] = useState('')
  const [url, setUrl] = useState(saved)
  const [status, setStatus] = useState<string | null>(null)
  const text = build(custom.trim() || request)
  const urlOk = isTutorUrl(url)

  const copy = async (andOpen: boolean) => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus(andOpen ? 'Copied. Paste it into the chat that just opened.' : 'Copied to your clipboard.')
    } catch {
      setStatus("Your browser blocked clipboard access. Select the text above and copy it manually.")
    }
    if (andOpen && urlOk) {
      if (url !== saved) void setSetting('tutorProjectUrl', url)
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <>
      <Button size={size} variant="secondary" onClick={() => { setOpen(true); setStatus(null); setUrl(saved) }}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" /></svg>
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Ask your Claude.ai tutor">
        <p>Copy this context into your CCDV-P Claude.ai Project. The app doesn't send anything itself, and it doesn't see the tutor's reply.</p>
        <fieldset className="mt-3 space-y-1.5">
          <legend className="text-sm font-semibold text-slate-800 dark:text-slate-100">What do you want?</legend>
          {requests.map((r) => (
            <label key={r} className="flex gap-2 text-sm">
              <input type="radio" name="tutor-request" checked={!custom.trim() && request === r} onChange={() => { setRequest(r); setCustom('') }} className="mt-1 accent-brand-600" />
              {r}
            </label>
          ))}
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Or write your own request" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-navy-700 dark:bg-navy-800" />
        </fieldset>
        <label className="mt-3 block text-sm font-semibold text-slate-800 dark:text-slate-100" htmlFor="tutor-preview">Context to paste</label>
        <textarea id="tutor-preview" readOnly value={text} rows={8} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-navy-700 dark:bg-navy-800" />
        <label className="mt-3 block text-sm font-semibold text-slate-800 dark:text-slate-100" htmlFor="tutor-url">Your Claude.ai Project link</label>
        <input id="tutor-url" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://claude.ai/project/…" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-navy-700 dark:bg-navy-800" />
        {url && !urlOk && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">Use an https://claude.ai/ link.</p>}
        {!url && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Open your project in Claude.ai and copy its address. It's saved in this browser.</p>}
        {status && <p role="status" className="mt-3 text-sm font-medium text-accent-700 dark:text-accent-300">{status}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>
          <Button variant="secondary" onClick={() => void copy(false)}>Copy only</Button>
          <Button onClick={() => void copy(true)} disabled={!urlOk}>Copy and open Claude.ai</Button>
        </div>
      </Dialog>
    </>
  )
}
