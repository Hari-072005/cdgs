import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, LayoutDashboard, GitFork, Workflow, Plus, Moon, Sun, Monitor, LogOut } from 'lucide-react'
import { applyTheme, type Theme } from '../../lib/theme'
import { useAuthStore } from '../../store/authStore'
import { api } from '../../lib/api'

interface CommandItem {
  id: string
  label: string
  description?: string
  icon: React.ReactNode
  action: () => void
  category: string
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

/**
 * CDGS Command Palette — Cmd/Ctrl+K
 * Professional developer tool search interface.
 */
export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { clearUser } = useAuthStore()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const navigate_ = useCallback(
    (path: string) => {
      navigate(path)
      onClose()
    },
    [navigate, onClose],
  )

  const switchTheme = useCallback((theme: Theme) => {
    applyTheme(theme)
    onClose()
  }, [onClose])

  const commands: CommandItem[] = [
    {
      id: 'dashboard',
      label: 'Overview',
      description: 'Go to dashboard',
      icon: <LayoutDashboard size={14} />,
      action: () => navigate_('/dashboard'),
      category: 'Navigate',
    },
    {
      id: 'repositories',
      label: 'Repositories',
      description: 'Browse connected repositories',
      icon: <GitFork size={14} />,
      action: () => navigate_('/repositories'),
      category: 'Navigate',
    },
    {
      id: 'pipeline',
      label: 'Pipeline Runs',
      description: 'View all pipeline executions',
      icon: <Workflow size={14} />,
      action: () => navigate_('/dashboard'),
      category: 'Navigate',
    },
    {
      id: 'connect',
      label: 'Connect Repository',
      description: 'Import a GitHub repository',
      icon: <Plus size={14} />,
      action: () => navigate_('/repositories'),
      category: 'Actions',
    },
    {
      id: 'theme-dark',
      label: 'Switch to Dark',
      icon: <Moon size={14} />,
      action: () => switchTheme('dark'),
      category: 'Theme',
    },
    {
      id: 'theme-light',
      label: 'Switch to Light',
      icon: <Sun size={14} />,
      action: () => switchTheme('light'),
      category: 'Theme',
    },
    {
      id: 'theme-system',
      label: 'Use System Theme',
      icon: <Monitor size={14} />,
      action: () => switchTheme('system'),
      category: 'Theme',
    },
    {
      id: 'signout',
      label: 'Sign Out',
      description: 'End your CDGS session',
      icon: <LogOut size={14} />,
      action: async () => {
        try { await api.post('/auth/logout') } catch {}
        clearUser()
        navigate_('/login')
      },
      category: 'Account',
    },
  ]

  const filtered = query.trim()
    ? commands.filter(
        (c) =>
          c.label.toLowerCase().includes(query.toLowerCase()) ||
          c.description?.toLowerCase().includes(query.toLowerCase()) ||
          c.category.toLowerCase().includes(query.toLowerCase()),
      )
    : commands

  // Group by category
  const grouped = filtered.reduce<Record<string, CommandItem[]>>((acc, cmd) => {
    ;(acc[cmd.category] ??= []).push(cmd)
    return acc
  }, {})

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const item = filtered[activeIndex]
        if (item) void item.action()
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, filtered, activeIndex, onClose])

  if (!open) return null

  let globalIndex = 0

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[20vh]"
      style={{ background: 'rgba(7,10,15,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="w-full max-w-lg animate-scale-in rounded-[12px] overflow-hidden shadow-xl"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          boxShadow: '0 24px 48px -12px rgba(0,0,0,0.7)',
        }}
      >
        {/* Search input */}
        <div
          className="flex items-center gap-3 px-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            autoFocus
            type="text"
            placeholder="Search commands..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0) }}
            className="w-full bg-transparent text-sm py-3.5 outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd
            className="text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0"
            style={{
              background: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
            }}
          >
            ESC
          </kbd>
        </div>

        {/* Commands list */}
        <div className="py-2 max-h-80 overflow-y-auto" role="listbox">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <div
                className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                {category}
              </div>
              {items.map((item) => {
                const idx = globalIndex++
                const isActive = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => void item.action()}
                    className="w-full text-left flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-100"
                    style={{
                      background: isActive ? 'var(--bg-hover)' : 'transparent',
                      color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {item.icon}
                    </span>
                    <span>
                      <span className="font-medium">{item.label}</span>
                      {item.description && (
                        <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                          {item.description}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No results for "{query}"
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center gap-4 px-4 py-2 text-[10px]"
          style={{
            borderTop: '1px solid var(--border)',
            color: 'var(--text-muted)',
          }}
        >
          <span><kbd className="font-mono">↑↓</kbd> navigate</span>
          <span><kbd className="font-mono">↵</kbd> select</span>
          <span><kbd className="font-mono">ESC</kbd> close</span>
        </div>
      </div>
    </div>
  )
}
