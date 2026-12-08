import { domains, questionsFor } from '../data/content.ts'
import { BuildStatus, Card, PageHeader } from '../components/ui.tsx'

export default function Practice() {
  return (
    <>
      <PageHeader title="Practice" intro="Scenario-based questions with explanations for every option, the developer decision being tested, and the exam lesson." />
      <BuildStatus phase="Phase 6">
        <p>Question practice (domain focus, difficulty, Smart Mix, bookmarks) is being built. The validated question bank is ready:</p>
      </BuildStatus>
      <Card className="mt-6">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Questions available per domain</caption>
          <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <tr>
              <th scope="col" className="py-2">Domain</th>
              <th scope="col" className="py-2 text-right">Questions</th>
              <th scope="col" className="py-2 text-right">Foundation / Intermediate / Advanced</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
            {domains.map((d) => {
              const qs = questionsFor(d.id)
              const n = (k: string) => qs.filter((q) => q.difficulty === k).length
              return (
                <tr key={d.id}>
                  <td className="py-2"><span className="mr-2 font-mono text-xs text-slate-500">{d.id}</span>{d.officialName}</td>
                  <td className="py-2 text-right tabular-nums">{qs.length}</td>
                  <td className="py-2 text-right tabular-nums">{n('foundation')} / {n('intermediate')} / {n('advanced')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </>
  )
}
