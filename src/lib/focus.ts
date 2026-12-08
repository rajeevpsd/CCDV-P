import type { Domain, DomainId } from '../types/content'
import type { FocusReport } from './exchange.ts'
import { readinessThresholds } from '../data/exam.ts'
import { bandFor, type Band } from './stats.ts'

export interface FocusRow {
  domain: Domain
  percent: number | null
  gap: number | null
  priority: number | null
  band: Band | 'NOT IN REPORT'
}

/** Rank domains by blueprint weight × distance below READY. Domains missing from the report stay missing. */
export function analyseReport(report: FocusReport, domains: Domain[]): FocusRow[] {
  return domains
    .map((d) => {
      const v = report.domainPercentCorrect[d.id]
      if (typeof v !== 'number') return { domain: d, percent: null, gap: null, priority: null, band: 'NOT IN REPORT' as const }
      const gap = Math.max(0, readinessThresholds.ready - v)
      // A score report is a full-length measurement, so treat it as enough evidence for a band.
      return { domain: d, percent: v, gap, priority: Math.round(d.weightPercent * gap * 10) / 10, band: bandFor(v, Number.MAX_SAFE_INTEGER) }
    })
    .sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1) || b.domain.weightPercent - a.domain.weightPercent)
}

export function compareReports(latest: FocusReport, previous: FocusReport): Partial<Record<DomainId, number>> {
  const out: Partial<Record<DomainId, number>> = {}
  for (const [k, v] of Object.entries(latest.domainPercentCorrect) as [DomainId, number][]) {
    const p = previous.domainPercentCorrect[k]
    if (typeof p === 'number') out[k] = Math.round((v - p) * 10) / 10
  }
  return out
}

export const reportTemplate = {
  format: 'ccdvp-score-report-v1',
  label: 'Replace with a name, for example "Official attempt 1"',
  takenOn: 'YYYY-MM-DD',
  scaledScore: null,
  domainPercentCorrect: { D1: null, D2: null, D3: null, D4: null, D5: null, D6: null, D7: null, D8: null },
  note: 'Fill in only the numbers on your report. Remove scaledScore or any domain you do not have. Unfilled values are rejected on import.',
}
