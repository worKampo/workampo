import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const THEME_KEY = 'workampo:theme'

const isTheme = (value: unknown): value is Theme =>
  value === 'light' || value === 'dark' || value === 'system'

// The page (<html data-theme>) first, because it outlives a refusing storage; then storage; else «system».
function readTheme(): Theme {
  const onPage = document.documentElement.dataset.theme
  if (isTheme(onPage)) return onPage
  try {
    const kept = localStorage.getItem(THEME_KEY)
    return kept === 'light' || kept === 'dark' ? kept : 'system'
  } catch {
    return 'system'
  }
}

// Reads and changes the theme choice; it is kept in storage and on <html data-theme>, so it lasts the visit
// even if the browser refuses to store it.
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readTheme)

  useEffect(() => {
    // jsdom has no matchMedia: without it the system counts as light.
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle(
        'dark',
        theme === 'dark' || (theme === 'system' && !!media?.matches),
      )
    apply()
    if (theme !== 'system' || !media) return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  const setTheme = (next: Theme) => {
    setThemeState(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {}
  }

  return { theme, setTheme }
}
