import type React from 'react'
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
    <section className={`relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900 ${className}`}>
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

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' }

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...rest }: ButtonProps) {
  const v = {
    primary: 'bg-brand-600 text-white hover:bg-brand-500 disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-navy-700 dark:disabled:text-slate-400',
    secondary: 'border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-navy-700 dark:text-slate-200 dark:hover:bg-navy-800',
    ghost: 'text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-navy-800',
    danger: 'bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50',
  }[variant]
  const s = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
  return <button type={type} className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed ${s} ${v} ${className}`} {...rest} />
}

export function Pill({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'brand' | 'accent' | 'amber' | 'rose' | 'emerald' }) {
  const t = {
    slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    brand: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
    accent: 'bg-accent-500/10 text-accent-600 dark:text-accent-400',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    rose: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    emerald: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  }[tone]
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${t}`}>{children}</span>
}

export function ProgressBar({ value, max = 100, label, tone = 'brand' }: { value: number; max?: number; label: string; tone?: 'brand' | 'accent' }) {
  const p = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100))
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
      <div className={`h-full rounded-full transition-[width] ${tone === 'brand' ? 'bg-brand-500' : 'bg-accent-500'}`} style={{ width: `${p}%` }} />
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-navy-700">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">{children}</div>}
    </div>
  )
}

export function Loading({ what = 'content' }: { what?: string }) {
  return <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400" role="status">Loading {what}…</p>
}
