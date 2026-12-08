import { chapters, examGuideVersion, questions } from '../data/content.ts'
import { exam } from '../data/exam.ts'
import DomainWeights from '../components/DomainWeights.tsx'
import { ButtonLink, Card, PageHeader, SourceNote, Stat } from '../components/ui.tsx'

export default function Home() {
  const mockEligible = questions.filter((q) => q.mockEligible).length
  return (
    <>
      <PageHeader
        title="Prepare for CCDV-P"
        intro={`Blueprint-aligned lessons and original practice questions for the ${exam.name} exam, based on Exam Guide version ${examGuideVersion}.`}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold">Exam at a glance</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Items" value={exam.totalItems} hint={`${exam.scoredItems} scored, ${exam.unscoredItems} unscored`} />
            <Stat label="Time" value={`${exam.durationMinutes} min`} />
            <Stat label="Pass mark" value={exam.passingScore} hint={`on a scale to ${exam.scoreScaleMax}`} />
            <Stat label="Domains" value={8} />
          </div>
          <SourceNote>[EXAM GUIDE] §4 Exam Details at a Glance (p.3) and §8 How the Exam Is Scored (p.11-12).</SourceNote>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Your progress</h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            No study activity is recorded yet, so there is no readiness estimate. Progress tracking and the Study Coach arrive in a later release.
          </p>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Start with Domain 1, the foundation for the rest of the blueprint.</p>
          <div className="mt-4">
            <ButtonLink to="/learn">Open the lessons</ButtonLink>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold">Exam blueprint</h2>
          <div className="mt-4">
            <DomainWeights />
          </div>
          <SourceNote>[EXAM GUIDE] §5 blueprint table (p.4).</SourceNote>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Study content</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat label="Lesson chapters" value={chapters.length} />
            <Stat label="Questions" value={questions.length} hint={`${mockEligible} eligible for scored mocks`} />
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            All questions are original. None is copied from the Exam Guide's sample items.
          </p>
        </Card>
      </div>
    </>
  )
}
