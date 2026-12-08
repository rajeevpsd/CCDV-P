import { domains, questionsFor } from '../data/content.ts'
import { exam } from '../data/exam.ts'
import { allocateByWeight } from '../data/mockBlueprint.ts'
import { BuildStatus, Card, PageHeader, SourceNote } from '../components/ui.tsx'

export default function MockExam() {
  const allocation = allocateByWeight(domains, exam.totalItems)
  return (
    <>
      <PageHeader title="Mock exam" intro={`Full-length, blueprint-weighted mock exams: ${exam.totalItems} items in ${exam.durationMinutes} minutes, with timed, untimed and exam-condition modes.`} />
      <BuildStatus phase="Phase 6">
        <p>The exam player, question navigator, mark-for-review and results report are being built. Answers will never be shown during an exam-condition attempt.</p>
      </BuildStatus>
      <Card className="mt-6">
        <h2 className="font-semibold">Blueprint distribution for a {exam.totalItems}-item mock</h2>
        <table className="mt-3 w-full text-left text-sm">
          <caption className="sr-only">Mock exam items per domain</caption>
          <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <tr>
              <th scope="col" className="py-2">Domain</th>
              <th scope="col" className="py-2 text-right">Weight</th>
              <th scope="col" className="py-2 text-right">Items per mock</th>
              <th scope="col" className="py-2 text-right">Eligible questions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
            {domains.map((d) => (
              <tr key={d.id}>
                <td className="py-2"><span className="mr-2 font-mono text-xs text-slate-500">{d.id}</span>{d.officialName}</td>
                <td className="py-2 text-right tabular-nums">{d.weightPercent}%</td>
                <td className="py-2 text-right tabular-nums">{allocation[d.id]}</td>
                <td className="py-2 text-right tabular-nums">{questionsFor(d.id).filter((q) => q.mockEligible).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <SourceNote>Weights: [EXAM GUIDE] §5 (p.4). Items are allocated by weight with the largest-remainder method so they total {exam.totalItems}.</SourceNote>
      </Card>
    </>
  )
}
