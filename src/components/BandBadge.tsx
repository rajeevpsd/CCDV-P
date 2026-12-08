import type { Band } from '../lib/stats.ts'
import { Pill } from './ui.tsx'

const tone = { READY: 'emerald', REVIEW: 'amber', REPAIR: 'rose', 'LOW EVIDENCE': 'slate', 'NOT STARTED': 'slate' } as const

export default function BandBadge({ band }: { band: Band }) {
  return <Pill tone={tone[band]}>{band}</Pill>
}
