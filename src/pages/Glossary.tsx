import { BuildStatus, PageHeader } from '../components/ui.tsx'

export default function Glossary() {
  return (
    <>
      <PageHeader title="Glossary" intro="Searchable technical terms with domain filters, related concepts and common confusions." />
      <BuildStatus phase="Phase 6">
        <p>No glossary terms have been written yet. The glossary schema is ready, and the terms are written and validated alongside the Glossary screen.</p>
      </BuildStatus>
    </>
  )
}
