import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Search, LayoutDashboard, GitFork, Workflow, Plus, Moon, Sun, Monitor, LogOut, FileText, Loader2,
} from 'lucide-react'
import { applyTheme, type Theme } from '../../lib/theme'
import { useAuthStore } from '../../store/authStore'
import { api } from '../../lib/api'

interface CommandItem {
  id: string
  label: string
  description?: string
  icon: React.ReactNode
  action: () => void | Promise<void>
  category: string
  /** Extra text used only for matching. */
  keywords?: string
}

interface RepoLite {
  id: string
  full_name: string
  name: string
  language?: string | null
}

interface DocLite {
  id: string
  title: string
  file_path: string
  doc_type: string
  repoId: string
  repoName: string
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

const MAX_REPOS_FOR_DOC_INDEX = 8
const MAX_RESULTS_PER_GROUP = 8

function matches(item: CommandItem, q: string): boolean {
  if (!q) return true
  const hay = `${item.label} ${item.description ?? ''} ${item.category} ${item.keywords ?? ''}`.toLowerCase()
  return q.split(/\s+/).every((token) => hay.includes(token))
}

/**
 * CDGS Command Palette (Cmd/Ctrl+K).
 * Static actions plus live search across connected repositories and their
 * latest generated documentation.
 */
export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { clearUser } = useAuthStore()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [repos, setRepos] = useState<RepoLite[]>([])
  const [docs, setDocs] = useState<DocLite[]>([])
  const [indexing, setIndexing] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const go = useCallback(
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

  // Index repositories + latest docs when the palette opens
  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)

    let cancelled = false
    setIndexing(true)

    api
      .get<{ success: boolean; data: { repositories: RepoLite[] } }>('/repositories')
      .then(async (res) => {
        const list = res.data.data.repositories ?? []
        if (cancelled) return
        setRepos(list)

        const results = await Promise.allSettled(
          list.slice(0, MAX_REPOS_FOR_DOC_INDEX).map((repo) =>
            api
              .get<{ success: boolean; data: { documents: { id: string; title: string; file_path: string; doc_type: string }[] } }>(
                `/repositories/${repo.id}/docs/latest`,
              )
              .then((r) =>
                (r.data.data.documents ?? []).map<DocLite>((d) => ({
                  id: d.id,
                  title: d.title || d.file_path,
                  file_path: d.file_path,
                  doc_type: d.doc_type,
                  repoId: repo.id,
                  repoName: repo.full_name,
                })),
              ),
          ),
        )
        if (cancelled) return
        setDocs(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])))
      })
      .catch(() => {
        /* palette still works with static commands */
      })
      .finally(() => {
        if (!cancelled) setIndexing(false)
      })

    return () => {
      cancelled = true
    }
  }, [open])

  const staticCommands = useMemo<CommandItem[]>(() => [
    {
      id: 'dashboard',
      label: 'Overview',
      description: 'Go to dashboard',
      icon: <LayoutDashboard size={14} />,
      action: () => go('/dashboard'),
      category: 'Navigate',
      keywords: 'home dashboard overview',
    },
    {
      id: 'repositories',
      label: 'Repositories',
      description: 'Browse connected repositories',
      icon: <GitFork size={14} />,
      action: () => go('/repositories'),
      category: 'Navigate',
    },
    {
      id: 'pipeline',
      label: 'Pipeline Runs',
      description: 'View all pipeline executions',
      icon: <Workflow size={14} />,
      action: () => go('/dashboard'),
      category: 'Navigate',
      keywords: 'jobs runs logs',
    },
    {
      id: 'connect',
      label: 'Connect Repository',
      description: 'Import a GitHub repository',
      icon: <Plus size={14} />,
      action: () => go('/repositories'),
      category: 'Actions',
      keywords: 'import add github',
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
        go('/login')
      },
      category: 'Account',
      keywords: 'logout',
    },
  ], [go, switchTheme, clearUser])

  const repoCommands = useMemo<CommandItem[]>(
    () =>
      repos.map((r) => ({
        id: `repo-${r.id}`,
        label: r.full_name,
        description: r.language ?? undefined,
        icon: <GitFork size={14} />,
        action: () => go(`/repositories/${r.id}`),
        category: 'Repositories',
        keywords: `repo repository ${r.name}`,
      })),
    [repos, go],
  )

  const docCommands = useMemo<CommandItem[]>(
    () =>
      docs.map((d) => ({
        id: `doc-${d.id}`,
        label: d.title,
        description: `${d.repoName} · ${d.file_path}`,
        icon: <FileText size={14} />,
        action: () => go(`/repositories/${d.repoId}?doc=${encodeURIComponent(d.id)}`),
        category: 'Documentation',
        keywords: `doc docs ${d.doc_type} ${d.file_path}`,
      })),
    [docs, go],
  )

  // Flat, indexed result list. Computed once per render (no mutation in JSX).
  const { groups, flat } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pools: CommandItem[][] = q
      ? [staticCommands, repoCommands, docCommands]
      : [staticCommands, repoCommands.slice(0, 5)]

    const grouped = new Map<string, CommandItem[]>()
    for (const pool of pools) {
      const perGroup = new Map<string, number>()
      for (const item of pool) {
        if (!matches(item, q)) continue
        const used = perGroup.get(item.category) ?? 0
        if (used >= MAX_RESULTS_PER_GROUP) continue
        perGroup.set(item.category, used + 1)
        const bucket = grouped.get(item.category) ?? []
        bucket.push(item)
        grouped.set(item.category, bucket)
      }
    }

    const flatList: CommandItem[] = []
    const groupList = Array.from(grouped.entries()).map(([category, items]) => {
      const start = flatList.length
      flatList.push(...items)
      return { category, items, start }
    })

    return { groups: groupList, flat: flatList }
  }, [query, staticCommands, repoCommands, docCommands])

  // Keep active index in range when results change
  useEffect(() => {
    setActiveIndex((i) => Math.min(i, Math.max(flat.length - 1, 0)))
  }, [flat.length])

  // Scroll the active option into view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  useEffect(() => {
    if (!open) return

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, flat.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const item = flat[activeIndex]
        if (item) void item.action()
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, flat, activeIndex, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[200] flex items-start justify-center pt-[20vh]"
          style={{ background: 'rgba(7,10,15,0.75)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        >
          <motion.div
            key="palette"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-lg rounded-[12px] overflow-hidden shadow-xl"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              boxShadow: '0 24px 48px -12px rgba(0,0,0,0.7)',
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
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
                placeholder="Search commands, repositories, documentation…"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActiveIndex(0) }}
                className="w-full bg-transparent text-sm py-3.5 outline-none"
                style={{ color: 'var(--text-primary)' }}
                aria-controls="command-palette-list"
                aria-activedescendant={flat[activeIndex] ? `cmd-${flat[activeIndex].id}` : undefined}
              />
              {indexing ? (
                <Loader2 size={14} className="animate-spin shrink-0" style={{ color: 'var(--text-muted)' }} />
              ) : (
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
              )}
            </div>

            {/* Results */}
            <div ref={listRef} id="command-palette-list" className="py-2 max-h-80 overflow-y-auto" role="listbox">
              {groups.map(({ category, items, start }) => (
                <div key={category}>
                  <div
                    className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {category}
                  </div>
                  {items.map((item, offset) => {
                    const idx = start + offset
                    const isActive = idx === activeIndex
                    return (
                      <button
                        key={item.id}
                        id={`cmd-${item.id}`}
                        data-index={idx}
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
                        <span className="shrink-0" style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}>
                          {item.icon}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium">{item.label}</span>
                          {item.description && (
                            <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                              {item.description}
                            </span>
                          )}
                        </span>
                        {isActive && (
                          <kbd className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-disabled)' }}>↵</kbd>
                        )}
                      </button>
                    )
                  })}
                </div>
              ))}
              {flat.length === 0 && (
                <div className="px-4 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                  {indexing ? 'Indexing repositories and documentation…' : `No results for "${query}"`}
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
              <span className="ml-auto">
                {repos.length} repos · {docs.length} docs indexed
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
