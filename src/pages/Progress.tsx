import { readinessThresholds } from '../data/exam.ts'
import { BuildStatus, Card, PageHeader } from '../components/ui.tsx'

export default function Progress() {
  return (
    <>
      <PageHeader title="Progress" intro="Learning completion, practice accuracy, mock exam history and readiness by domain. Data is kept in your browser and can be exported or imported as JSON." />
      <BuildStatus phase="Phase 7">
        <p>Progress storage (IndexedDB), export and import, and readiness estimates are planned for Phase 7. No activity is recorded yet.</p>
      </BuildStatus>
      <Card className="mt-6">
        <h2 className="font-semibold">How readiness will be shown</h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
          <li><strong>READY</strong>: {readinessThresholds.ready}% or above</li>
          <li><strong>REVIEW</strong>: {readinessThresholds.review}% to below {readinessThresholds.ready}%</li>
          <li><strong>REPAIR</strong>: below {readinessThresholds.review}%</li>
          <li><strong>NOT STARTED</strong>: no attempts</li>
        </ul>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">These thresholds are study heuristics, not a conversion of the official 720 scaled passing score.</p>
      </Card>
    </>
  )
}
