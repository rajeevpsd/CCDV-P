import { BuildStatus, PageHeader } from '../components/ui.tsx'

export default function Focus() {
  return (
    <>
      <PageHeader title="Focus" intro="Import a performance report as JSON, see your weakest domains, and get a prioritised remediation plan with recommended lessons and targeted practice." />
      <BuildStatus phase="Phase 7">
        <p>Report import, validation and weakness analysis are planned for Phase 7. Missing performance data will never be filled in or estimated.</p>
      </BuildStatus>
    </>
  )
}
