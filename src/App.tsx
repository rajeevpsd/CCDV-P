import { Route, Routes } from 'react-router'
import Layout from './components/Layout.tsx'
import Home from './pages/Home.tsx'
import Practice from './pages/Practice.tsx'
import MockExam from './pages/MockExam.tsx'
import Learn from './pages/Learn.tsx'
import Focus from './pages/Focus.tsx'
import Glossary from './pages/Glossary.tsx'
import Progress from './pages/Progress.tsx'
import NotFound from './pages/NotFound.tsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="practice" element={<Practice />} />
        <Route path="mock-exam" element={<MockExam />} />
        <Route path="learn" element={<Learn />} />
        <Route path="focus" element={<Focus />} />
        <Route path="glossary" element={<Glossary />} />
        <Route path="progress" element={<Progress />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
