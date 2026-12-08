import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import Layout from './components/Layout.tsx'
import Home from './pages/Home.tsx'
import NotFound from './pages/NotFound.tsx'

// Each section loads on first visit, so the first page stays small.
const Learn = lazy(() => import('./pages/Learn.tsx'))
const Chapter = lazy(() => import('./pages/Chapter.tsx'))
const StudyPlan = lazy(() => import('./pages/StudyPlan.tsx'))
const DecisionLab = lazy(() => import('./pages/DecisionLab.tsx'))
const Podcast = lazy(() => import('./pages/Podcast.tsx'))
const Practice = lazy(() => import('./pages/Practice.tsx'))
const MockExam = lazy(() => import('./pages/MockExam.tsx'))
const Focus = lazy(() => import('./pages/Focus.tsx'))
const Glossary = lazy(() => import('./pages/Glossary.tsx'))
const Progress = lazy(() => import('./pages/Progress.tsx'))

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="learn" element={<Learn />} />
        <Route path="learn/podcast" element={<Podcast />} />
        <Route path="learn/:chapterId" element={<Chapter />} />
        <Route path="practice" element={<Practice />} />
        <Route path="decision-lab" element={<DecisionLab />} />
        <Route path="decision-lab/:exerciseId" element={<DecisionLab />} />
        <Route path="mock-exam" element={<MockExam />} />
        <Route path="study-plan" element={<StudyPlan />} />
        <Route path="focus" element={<Focus />} />
        <Route path="glossary" element={<Glossary />} />
        <Route path="progress" element={<Progress />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
