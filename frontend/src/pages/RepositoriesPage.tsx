import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { api, getErrorMessage } from '../lib/api'
import type { Repository } from '../components/RepositoryCard'
import RepositoryTable from '../components/RepositoryTable'
import RepositoryCard from '../components/RepositoryCard'
import ImportRepositoryModal from '../components/ImportRepositoryModal'
import { Search, Plus, LayoutGrid, List, RefreshCw } from 'lucide-react'

/**
 * RepositoriesPage — /repositories (protected)
 * Professional repository catalog. No emojis.
 */
export default function RepositoriesPage() {
  const [repos, setRepos] = useState<Repository[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterVisibility, setFilterVisibility] = useState<'all' | 'public' | 'private'>('all')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  useEffect(() => {
    fetchRepos()
  }, [])

  function fetchRepos() {
    setLoading(true)
    api
      .get<{ success: boolean; data: { repositories: Repository[] } }>('/repositories')
      .then((res) => setRepos(res.data.data.repositories ?? []))
      .catch(() => toast.error('Failed to load repositories'))
      .finally(() => setLoading(false))
  }

  async function handleDelete(id: string) {
    const repo = repos.find((r) => r.id === id)
    if (!repo) return
    if (!window.confirm(`Disconnect "${repo.full_name}"? This only removes the CDGS connection.`)) return

    setDeleting(id)
    try {
      await api.delete(`/repositories/${id}`)
      setRepos((prev) => prev.filter((r) => r.id !== id))
      toast.success(`${repo.full_name} disconnected`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to disconnect repository'))
    } finally {
      setDeleting(null)
    }
  }

  function handleImported(repo: Repository) {
    setRepos((prev) => [repo, ...prev])
  }

  const filteredRepos = useMemo(() => {
    return repos.filter((r) => {
      const q = searchQuery.toLowerCase()
      const matchSearch = !q
        || r.full_name.toLowerCase().includes(q)
        || (r.description?.toLowerCase().includes(q))
        || (r.language?.toLowerCase().includes(q))

      const matchVis =
        filterVisibility === 'all' ? true
        : filterVisibility === 'public' ? !r.is_private
        : r.is_private

      return matchSearch && matchVis
    })
  }, [repos, searchQuery, filterVisibility])

  const importedIds = repos.map((r) => r.github_repo_id as unknown as number)

  return (
    <div
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in"
      style={{ color: 'var(--text-primary)' }}
    >
      {/* ── Page Header ── */}
      <div
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-6"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ letterSpacing: '-0.025em' }}>
            Repositories
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {repos.length > 0
              ? `${repos.length} connected codebase${repos.length !== 1 ? 's' : ''} with automated documentation pipelines`
              : 'Connect GitHub repositories to start generating documentation'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={fetchRepos}
            className="btn btn-secondary btn-sm"
            aria-label="Refresh repositories"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            id="open-import-modal"
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} />
            Connect Repository
          </button>
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Visibility filter */}
          <div
            className="flex items-center p-0.5 rounded-[6px]"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
          >
            {(['all', 'public', 'private'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterVisibility(mode)}
                className="text-xs font-medium px-3 py-1 rounded-[5px] capitalize transition-all duration-150"
                style={{
                  background: filterVisibility === mode ? 'var(--bg-surface)' : 'transparent',
                  color: filterVisibility === mode ? 'var(--text-primary)' : 'var(--text-muted)',
                  border: filterVisibility === mode ? '1px solid var(--border)' : '1px solid transparent',
                }}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* View toggle */}
          <div
            className="flex items-center p-0.5 rounded-[6px]"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className="p-1.5 rounded-[5px] transition-all duration-150"
              style={{
                background: viewMode === 'table' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'table' ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
              title="Table view"
            >
              <List size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className="p-1.5 rounded-[5px] transition-all duration-150"
              style={{
                background: viewMode === 'grid' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
              title="Grid view"
            >
              <LayoutGrid size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-14 rounded-[8px]" />
          ))}
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="empty-state py-16 rounded-[8px]" style={{ border: '1px dashed var(--border)' }}>
          <div
            className="w-10 h-10 rounded-[8px] flex items-center justify-center mb-3"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
          >
            <Search size={18} />
          </div>
          <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            {searchQuery ? `No results for "${searchQuery}"` : 'No repositories connected'}
          </p>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            {searchQuery ? 'Try a different search term' : 'Connect a GitHub repository to start generating documentation'}
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} />
            Connect Repository
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <motion.div
          key={`table-${filteredRepos.length}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          <RepositoryTable
            repositories={filteredRepos}
            onDelete={(id) => { void handleDelete(id) }}
            isDeleting={deleting}
          />
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRepos.map((repo, idx) => (
            <motion.div
              key={repo.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24, delay: Math.min(idx * 0.045, 0.4), ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2 }}
            >
              <RepositoryCard
                repo={repo}
                onDelete={(id) => { void handleDelete(id) }}
                isDeleting={deleting === repo.id}
              />
            </motion.div>
          ))}
        </div>
      )}

      <ImportRepositoryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onImported={handleImported}
        alreadyImportedIds={importedIds}
      />
    </div>
  )
}
