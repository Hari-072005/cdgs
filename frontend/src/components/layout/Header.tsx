import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { NavLink } from 'react-router-dom'
import { Search, Sun, Moon } from 'lucide-react'
import CdgsLogo from '../ui/CdgsLogo'
import NotificationBell from '../NotificationBell'
import UserMenu from '../UserMenu'
import AuthButton from '../AuthButton'
import CommandPalette from '../ui/CommandPalette'
import { useAuthStore } from '../../store/authStore'
import { applyTheme, getStoredTheme, resolveTheme } from '../../lib/theme'

const NAV_PUBLIC = [
  { to: '/', label: 'Overview', end: true },
] as const

const NAV_PROTECTED = [
  { to: '/dashboard',    label: 'Overview',       end: false },
  { to: '/repositories', label: 'Repositories',   end: false },
] as const

/**
 * CDGS Global Header
 * Compact, professional, consistent across all pages.
 * No emojis. No "v2.0". No oversized branding.
 */
export default function Header() {
  const { isAuthenticated, user, isLoading } = useAuthStore()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  useEffect(() => {
    setTheme(resolveTheme(getStoredTheme()))
  }, [])

  // Cmd/Ctrl+K shortcut
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setPaletteOpen((p) => !p)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  const navLinks = isAuthenticated ? NAV_PROTECTED : NAV_PUBLIC

  return (
    <>
      <header
        className="sticky top-0 z-50 h-14 flex items-center"
        style={{
          background: 'rgba(7,10,15,0.88)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">

          {/* Left: Logo */}
          <Link
            to="/"
            id="header-logo"
            className="flex items-center shrink-0 focus-visible:outline-none"
            aria-label="CDGS Home"
          >
            <CdgsLogo size={22} />
          </Link>

          {/* Center: Navigation */}
          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-1">
            {navLinks.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `nav-item text-sm px-3 py-1.5 rounded-[6px] transition-all duration-150 ${
                    isActive ? 'active font-medium' : ''
                  }`
                }
                style={({ isActive }) => ({
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  background: isActive ? 'var(--bg-elevated)' : 'transparent',
                })}
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            {/* Search / Command palette trigger */}
            <button
              id="header-search"
              type="button"
              aria-label="Open command palette (Ctrl+K)"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:flex items-center gap-2 h-8 px-3 rounded-[6px] text-xs transition-all duration-150"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              <Search size={13} />
              <span>Search...</span>
              <kbd
                className="ml-2 text-[10px] px-1 py-0.5 rounded font-mono"
                style={{ background: 'var(--bg-hover)', color: 'var(--text-disabled)' }}
              >
                ⌘K
              </kbd>
            </button>

            {/* Mobile search icon */}
            <button
              type="button"
              aria-label="Open command palette"
              onClick={() => setPaletteOpen(true)}
              className="md:hidden btn btn-ghost p-2 h-8 w-8"
            >
              <Search size={15} />
            </button>

            {/* Theme toggle */}
            <button
              id="header-theme"
              type="button"
              aria-label="Toggle theme"
              onClick={toggleTheme}
              className="btn btn-ghost p-2 h-8 w-8"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {/* Notification bell — authed only */}
            {isAuthenticated && <NotificationBell />}

            {/* Divider */}
            <div
              className="h-5 w-px hidden sm:block"
              style={{ background: 'var(--border)' }}
            />

            {/* Auth control */}
            {isLoading ? (
              <div
                className="h-7 w-7 rounded-full skeleton"
                aria-label="Loading"
              />
            ) : isAuthenticated && user ? (
              <UserMenu user={user} />
            ) : (
              <AuthButton size="sm" />
            )}
          </div>
        </div>
      </header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  )
}
