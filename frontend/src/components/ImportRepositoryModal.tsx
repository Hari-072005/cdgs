import { useState, useEffect } from 'react'
import { Search, X, Plus, Lock, Unlock, Circle } from 'lucide-react'
import { api, getErrorMessage } from '../lib/api'
import toast from 'react-hot-toast'
import type { Repository } from './RepositoryCard'

interface GitHubRepo {
  id: number
  full_name: string
  name: string
  owner: { login: string }
  description: string | null
  private: boolean
  default_branch: string
  language: string | null
  html_url: string
  updated_at: string
}

interface ImportRepositoryModalProps {
  open: boolean
  onClose: () => void
  onImported: (repo: Repository) => void
  alreadyImportedIds: number[]
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  HTML: '#e34c26', CSS: '#563d7c', Go: '#00ADD8', Rust: '#dea584',
}

/**
 * Import Repository Modal — professional, no emojis.
 */
export default function ImportRepositoryModal({
  open,
  onClose,
  onImported,
  alreadyImportedIds,
}: ImportRepositoryModalProps) {
  const [githubRepos, setGithubRepos] = useState<GitHubRepo[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [importing, setImporting] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    api
      .get<{ success: boolean; data: { repos: GitHubRepo[] } }>('/github/repos')
      .then((res) => setGithubRepos(res.data.data.repos ?? []))
      .catch(() => toast.error('Failed to load GitHub repositories'))
      .finally(() => setLoading(false))
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const filtered = githubRepos.filter(
    (r) =>
      !search ||
      r.full_name.toLowerCase().includes(search.toLowerCase()) ||
      r.language?.toLowerCase().includes(search.toLowerCase()),
  )

  async function handleImport(ghRepo: GitHubRepo) {
    setImporting(ghRepo.id)
    try {
      const res = await api.post<{ success: boolean; data: { repository: Repository } }>(
        '/repositories',
        {
          github_repo_id: ghRepo.id,
          name: ghRepo.name,
          owner: ghRepo.owner.login,
          full_name: ghRepo.full_name,
          description: ghRepo.description,
          is_private: ghRepo.private,
          default_branch: ghRepo.default_branch,
          language: ghRepo.language,
          html_url: ghRepo.html_url,
        },
      )
      onImported(res.data.data.repository)
      toast.success(`${ghRepo.full_name} connected`)
      onClose()
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to connect repository'))
    } finally {
      setImporting(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(7,10,15,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-[10px] shadow-xl animate-scale-in"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        {/* Modal header */}
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Connect Repository
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Select a GitHub repository to connect to CDGS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost p-1.5"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search your repositories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              className="input pl-9 text-sm w-full"
            />
          </div>
        </div>

        {/* Repo list */}
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton h-12 rounded-[6px]" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state py-10">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {search ? `No results for "${search}"` : 'No repositories available'}
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
              {filtered.map((repo) => {
                const alreadyImported = alreadyImportedIds.includes(repo.id)
                const isImporting = importing === repo.id
                const langColor = repo.language ? (LANG_COLORS[repo.language] ?? '#9AA4B2') : null

                return (
                  <div
                    key={repo.id}
                    className="flex items-center justify-between px-5 py-3 transition-colors"
                    style={{ opacity: alreadyImported ? 0.5 : 1 }}
                    onMouseEnter={(e) => { if (!alreadyImported) e.currentTarget.style.background = 'var(--bg-hover)' }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                          {repo.full_name}
                        </span>
                        <span style={{ color: 'var(--text-disabled)', flexShrink: 0 }}>
                          {repo.private ? <Lock size={10} /> : <Unlock size={10} />}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        {repo.language && langColor && (
                          <span
                            className="flex items-center gap-1 text-[11px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Circle size={7} fill={langColor} style={{ color: langColor }} />
                            {repo.language}
                          </span>
                        )}
                        {repo.description && (
                          <span
                            className="text-[11px] truncate"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {repo.description}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="ml-4 shrink-0">
                      {alreadyImported ? (
                        <span className="text-xs" style={{ color: 'var(--text-disabled)' }}>
                          Connected
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isImporting}
                          onClick={() => { void handleImport(repo) }}
                          className="btn btn-primary btn-sm"
                        >
                          {isImporting ? (
                            <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.3" />
                              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                          ) : (
                            <Plus size={13} />
                          )}
                          {isImporting ? 'Connecting…' : 'Connect'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
