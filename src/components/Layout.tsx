import { Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { navItems } from './nav.ts'
import Icon from './Icon.tsx'
import ThemeToggle from './ThemeToggle.tsx'
import { Loading } from './ui.tsx'
import { useProgress } from '../lib/progress.tsx'
import PodcastBar from './PodcastBar.tsx'
import { usePodcast } from '../lib/podcast.ts'

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {navItems.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white'
              }`
            }
          >
            <Icon d={item.icon} />
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy-900 text-accent-400 dark:bg-navy-800">
        <Icon d="M5 17l5-10 4 7 2-3 3 6" className="h-5 w-5" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">CCDV-P Trainer</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Claude Developer Professional</p>
      </div>
    </div>
  )
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const podcastOpen = usePodcast().tracks.length > 0

  const firstRender = useRef(true)

  // After in-app navigation, move focus to the main region so keyboard and screen-reader users
  // land on the new content. Skip the initial load so the browser keeps its normal focus.
  useEffect(() => {
    setMenuOpen(false)
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#main"
        onClick={(e) => {
          // HashRouter owns the URL hash, so move focus without changing it.
          e.preventDefault()
          const main = document.getElementById('main')
          main?.focus()
          main?.scrollIntoView()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-6 lg:flex lg:flex-col dark:border-navy-800 dark:bg-navy-900">
        <Brand />
        <nav aria-label="Main" className="mt-8 flex-1">
          <NavList />
        </nav>
        <ThemeToggle />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-navy-800 dark:bg-navy-900/90">
        <Brand />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            className="rounded-lg border border-slate-200 p-2 dark:border-navy-700"
          >
            <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
            <Icon d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
          </button>
        </div>
      </header>
      {menuOpen && (
        <nav id="mobile-nav" aria-label="Main" className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-navy-800 dark:bg-navy-900">
          <NavList onNavigate={() => setMenuOpen(false)} />
        </nav>
      )}

      <main id="main" tabIndex={-1} className={`mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-8 ${podcastOpen ? 'pb-28' : ''}`}>
        <StorageNotice />
        <Suspense fallback={<Loading what="page" />}>
          <Outlet />
        </Suspense>
      </main>
      <PodcastBar />
    </div>
  )
}

function StorageNotice() {
  const { ready, persistent } = useProgress()
  if (!ready || persistent) return null
  return (
    <p role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
      This browser isn't letting the app save data, so your progress lasts only until you close the tab.
    </p>
  )
}
