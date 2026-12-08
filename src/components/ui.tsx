import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function PageHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {intro && <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-300">{intro}</p>}
    </header>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900 ${className}`}>
      {children}
    </section>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-800">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  )
}

export function ButtonLink({ to, children, variant = 'primary' }: { to: string; children: ReactNode; variant?: 'primary' | 'secondary' }) {
  const styles =
    variant === 'primary'
      ? 'bg-brand-600 text-white hover:bg-brand-500'
      : 'border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-200 dark:hover:bg-navy-800'
  return (
    <Link to={to} className={`inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${styles}`}>
      {children}
    </Link>
  )
}

/** Honest status for a section whose interactive features ship in a later phase. */
export function BuildStatus({ phase, children }: { phase: string; children: ReactNode }) {
  return (
    <Card className="border-dashed">
      <p className="text-sm font-semibold text-accent-600 dark:text-accent-400">In development · {phase}</p>
      <div className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300">{children}</div>
    </Card>
  )
}

export function SourceNote({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{children}</p>
}
