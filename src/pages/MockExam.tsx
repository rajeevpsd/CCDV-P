import { useSearchParams } from 'react-router'
import { useProgress } from '../lib/progress.tsx'
import { Loading } from '../components/ui.tsx'
import MockIntro from './mock/MockIntro.tsx'
import MockRunner from './mock/MockRunner.tsx'
import MockResults from './mock/MockResults.tsx'

export default function MockExam() {
  const [params, setParams] = useSearchParams()
  const { mocks, ready } = useProgress()
  if (!ready) return <Loading what="mock exams" />
  const id = params.get('attempt')
  const attempt = id ? mocks.find((m) => m.id === id) : undefined
  const open = (attemptId: string | null) => setParams(attemptId ? { attempt: attemptId } : {})
  if (attempt?.status === 'active') return <MockRunner key={attempt.id} attempt={attempt} onSubmitted={() => open(attempt.id)} onLeave={() => open(null)} />
  if (attempt?.status === 'submitted') return <MockResults attempt={attempt} onBack={() => open(null)} />
  return <MockIntro onOpen={open} />
}
