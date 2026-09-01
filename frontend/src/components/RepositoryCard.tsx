import { Link } from 'react-router-dom'
import { Lock, Unlock, ArrowRight, Circle } from 'lucide-react'

export interface Repository {
  id: string
  github_repo_id: number
  owner: string
  name: string
  full_name: string
  description: string | null
  is_private: boolean
  default_branch: string
  language: string | null
  html_url: string
  created_at: string
  updated_at: string
}

interface RepositoryCardProps {
  repo: Repository
  onDelete: (id: string) => void
  isDeleting: boolean
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  HTML: '#e34c26', CSS: '#563d7c', Go: '#00ADD8', Rust: '#dea584',
  Java: '#b07219', 'C++': '#f34b7d', PHP: '#4F5D95', Ruby: '#701516', C: '#555555',
}

/**
 * Repository card — compact, professional. No emojis. Lucide icons.
 */
export default function RepositoryCard({ repo, onDelete, isDeleting }: RepositoryCardProps) {
  const langColor = repo.language ? (LANG_COLORS[repo.language] ?? '#9AA4B2') : null

  return (
    <div
      className="rounded-[8px] transition-all duration-150 flex flex-col"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-hover)'
        e.currentTarget.style.transform = 'translateY(-1px)'
        e.currentTarget.style.boxShadow = 'var(--shadow-md)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border)'
        e.currentTarget.style.transform = 'translateY(0)'
        e.currentTarget.style.boxShadow = 'none'
      }}
    >
      {/* Card body */}
      <div className="p-4 flex-1">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <Link
              to={`/repositories/${repo.id}`}
              className="text-sm font-semibold hover:underline truncate block"
              style={{ color: 'var(--text-primary)' }}
            >
              {repo.name}
            </Link>
            <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {repo.owner}
            </p>
          </div>
          <span
            className="flex items-center gap-1 text-[10px] font-medium shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            {repo.is_private ? <Lock size={10} /> : <Unlock size={10} />}
            {repo.is_private ? 'Private' : 'Public'}
          </span>
        </div>

        {/* Description */}
        {repo.description && (
          <p
            className="text-xs leading-relaxed line-clamp-2 mb-3"
            style={{ color: 'var(--text-secondary)' }}
          >
            {repo.description}
          </p>
        )}

        {/* Language + Branch */}
        <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {langColor && repo.language && (
            <span className="flex items-center gap-1">
              <Circle size={8} fill={langColor} style={{ color: langColor }} />
              {repo.language}
            </span>
          )}
          <span className="font-mono">{repo.default_branch}</span>
        </div>
      </div>

      {/* Footer actions */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <Link
          to={`/repositories/${repo.id}`}
          className="flex items-center gap-1.5 text-xs font-medium transition-colors"
          style={{ color: 'var(--accent)' }}
        >
          Open Workspace
          <ArrowRight size={11} />
        </Link>
        <button
          type="button"
          disabled={isDeleting}
          onClick={() => onDelete(repo.id)}
          className="text-[11px] transition-colors disabled:opacity-40"
          style={{ color: 'var(--text-disabled)' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--status-error)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-disabled)')}
        >
          {isDeleting ? 'Removing…' : 'Disconnect'}
        </button>
      </div>
    </div>
  )
}
