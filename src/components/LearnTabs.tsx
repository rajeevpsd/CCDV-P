import { NavLink } from 'react-router'

export default function LearnTabs() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold ${isActive ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'}`
  return (
    <nav aria-label="Learn sections" className="mb-6 flex gap-2">
      <NavLink to="/learn" end className={cls}>Chapters</NavLink>
      <NavLink to="/learn/podcast" className={cls}>Podcast</NavLink>
    </nav>
  )
}
