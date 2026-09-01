import { Link } from 'react-router-dom'
import { Lock, Unlock, ArrowRight, Circle, Trash2 } from 'lucide-react'
import type { Repository } from './RepositoryCard'

interface RepositoryTableProps {
  repositories: Repository[]
  onDelete: (id: string) => void
  isDeleting: string | null
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  HTML: '#e34c26', CSS: '#563d7c', Go: '#00ADD8', Rust: '#dea584',
  Java: '#b07219', 'C++': '#f34b7d', PHP: '#4F5D95', Ruby: '#701516', C: '#555555',
}

/**
 * Repository table — dense, professional. No emojis.
 */
export default function RepositoryTable({ repositories, onDelete, isDeleting }: RepositoryTableProps) {
  return (
    <div
      className="rounded-[8px] overflow-hidden"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
    >
      <div className="overflow-x-auto">
        <table className="data-table" aria-label="Connected repositories">
          <thead>
            <tr>
              <th>Repository</th>
              <th>Visibility</th>
              <th>Language</th>
              <th>Branch</th>
              <th>Added</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {repositories.map((repo) => {
              const langColor = repo.language ? (LANG_COLORS[repo.language] ?? '#9AA4B2') : null
              return (
                <tr key={repo.id}>
                  {/* Name */}
                  <td>
                    <div>
                      <Link
                        to={`/repositories/${repo.id}`}
                        className="text-sm font-medium hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {repo.full_name}
                      </Link>
                      {repo.description && (
                        <p
                          className="text-[11px] mt-0.5 truncate max-w-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {repo.description}
                        </p>
                      )}
                    </div>
                  </td>

                  {/* Visibility */}
                  <td>
                    <span
                      className="inline-flex items-center gap-1 text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {repo.is_private ? <Lock size={10} /> : <Unlock size={10} />}
                      {repo.is_private ? 'Private' : 'Public'}
                    </span>
                  </td>

                  {/* Language */}
                  <td>
                    {repo.language && langColor ? (
                      <span
                        className="inline-flex items-center gap-1.5 text-xs"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Circle size={8} fill={langColor} style={{ color: langColor, flexShrink: 0 }} />
                        {repo.language}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-disabled)' }}>—</span>
                    )}
                  </td>

                  {/* Branch */}
                  <td>
                    <span
                      className="text-xs font-mono px-1.5 py-0.5 rounded-[4px]"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
                    >
                      {repo.default_branch}
                    </span>
                  </td>

                  {/* Added */}
                  <td>
                    <span className="text-xs" style={{ color: 'var(--text-disabled)' }}>
                      {new Date(repo.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/repositories/${repo.id}`}
                        className="btn btn-ghost btn-sm flex items-center gap-1"
                        style={{ color: 'var(--accent)' }}
                      >
                        Open
                        <ArrowRight size={11} />
                      </Link>
                      <button
                        type="button"
                        disabled={isDeleting === repo.id}
                        onClick={() => onDelete(repo.id)}
                        className="btn btn-ghost btn-sm p-1.5"
                        aria-label={`Disconnect ${repo.name}`}
                        title="Disconnect repository"
                      >
                        <Trash2
                          size={13}
                          style={{ color: isDeleting === repo.id ? 'var(--text-disabled)' : 'var(--text-muted)' }}
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
