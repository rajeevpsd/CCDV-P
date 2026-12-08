import { getSource } from '../data/sources.ts'
import { SourceLabelBadge } from './Markdown.tsx'

export default function SourceList({ ids, compact = false }: { ids: string[]; compact?: boolean }) {
  const list = ids.map((id) => ({ id, s: getSource(id) }))
  return (
    <ul className={`space-y-1 text-xs text-slate-500 dark:text-slate-400 ${compact ? '' : 'mt-2'}`}>
      {list.map(({ id, s }) => (
        <li key={id} className="flex flex-wrap items-center gap-1">
          {s ? (
            <>
              <SourceLabelBadge label={s.label} />
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-brand-600 dark:hover:text-brand-400">
                  {s.document}
                </a>
              ) : (
                <span>{s.document}</span>
              )}
              {s.location && !s.url && <span>· {s.location}</span>}
            </>
          ) : (
            <span>Source gap: verification required ({id})</span>
          )}
        </li>
      ))}
    </ul>
  )
}
