import { readinessThresholds } from '../data/exam.ts'
import { BuildStatus, Card, PageHeader } from '../components/ui.tsx'

export default function Progress() {
  return (
    <>
      <PageHeader title="Progress" intro="Learning completion, practice accuracy, mock exam history and readiness by domain. Data is kept in your browser and can be exported or imported as JSON." />
      <BuildStatus phase="Phase 7">
        <p>Your study activity is already saved in this browser, and Home shows your readiness by domain. The full progress report, revision history, and JSON export and import come in Phase 7.</p>
      </BuildStatus>
      <Card className="mt-6">
        <h2 className="font-semibold">How readiness is shown</h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
          <li><strong>READY</strong>: {readinessThresholds.ready}% or above</li>
          <li><strong>REVIEW</strong>: {readinessThresholds.review}% to below {readinessThresholds.ready}%</li>
          <li><strong>REPAIR</strong>: below {readinessThresholds.review}%</li>
          <li><strong>NOT STARTED</strong>: no attempts</li>
          <li><strong>LOW EVIDENCE</strong>: fewer than 10 recent answers in the domain, so no band yet</li>
        </ul>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">These thresholds are study heuristics, not a conversion of the official 720 scaled passing score.</p>
      </Card>
    </>
  )
}
