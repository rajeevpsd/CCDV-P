import { useState } from 'react'
import { currentTheme, setTheme, type Theme } from '../lib/theme.ts'
import Icon from './Icon.tsx'

const SUN = 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 16a4 4 0 100-8 4 4 0 000 8z'
const MOON = 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z'

export default function ThemeToggle() {
  const [theme, setLocal] = useState<Theme>(() => currentTheme())
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => {
        setTheme(next)
        setLocal(next)
      }}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800"
      aria-label={`Switch to ${next} theme`}
    >
      <Icon d={theme === 'dark' ? SUN : MOON} className="h-4 w-4" />
      <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  )
}
