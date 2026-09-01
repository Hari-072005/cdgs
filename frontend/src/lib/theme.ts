/**
 * CDGS Theme Engine
 * Manages dark / light / system theme selection.
 * Persists to localStorage. Applies data-theme attribute to <html>.
 */

export type Theme = 'dark' | 'light' | 'system'

const STORAGE_KEY = 'cdgs-theme'

/** Read stored preference, defaulting to 'system' */
export function getStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light' || stored === 'system') return stored
  } catch {}
  return 'system'
}

/** Get the effective resolved theme (never 'system') */
export function resolveTheme(theme: Theme): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  return theme
}

/** Apply theme to document */
export function applyTheme(theme: Theme): void {
  const resolved = resolveTheme(theme)
  const html = document.documentElement

  if (resolved === 'light') {
    html.setAttribute('data-theme', 'light')
    html.classList.remove('dark')
    html.classList.add('light')
  } else {
    html.removeAttribute('data-theme')
    html.classList.remove('light')
    html.classList.add('dark')
  }

  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {}
}

/** Initialise theme ASAP (called from index.html inline script to prevent flash) */
export function initTheme(): void {
  applyTheme(getStoredTheme())

  // Listen for system preference changes
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (getStoredTheme() === 'system') {
      applyTheme('system')
    }
  })
}
