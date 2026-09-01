import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FileCode2, Copy, Check, X, ExternalLink } from 'lucide-react'
import { api } from '../lib/api'

interface FileContentData {
  file: {
    path: string
    name: string
    size: number
    sha: string
    content: string
    html_url: string
  }
  editUrl: string
}

interface FileViewerModalProps {
  repoId: string
  filePath: string | null
  onClose: () => void
}

function formatBytes(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * FileViewerModal — IDE-style code viewer. No emojis. Lucide icons.
 * JetBrains Mono, line numbers, copy, external link.
 */
export default function FileViewerModal({ repoId, filePath, onClose }: FileViewerModalProps) {
  const [data, setData] = useState<FileContentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!filePath) return
    setLoading(true)
    api
      .get<{ success: boolean; data: FileContentData }>(
        `/repositories/${repoId}/file?path=${encodeURIComponent(filePath)}`,
      )
      .then((res) => setData(res.data.data))
      .catch(() => {
        toast.error('Failed to load file content.')
        onClose()
      })
      .finally(() => setLoading(false))
  }, [repoId, filePath, onClose])

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  if (!filePath) return null

  const lines = data?.file.content ? data.file.content.split('\n') : []

  function handleCopy() {
    if (!data?.file.content) return
    void navigator.clipboard.writeText(data.file.content).then(() => {
      setCopied(true)
      toast.success('Copied to clipboard')
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${filePath}`}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0"
        style={{ background: 'rgba(7,10,15,0.82)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        className="relative w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden animate-scale-in rounded-[10px]"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          boxShadow: '0 24px 48px -12px rgba(0,0,0,0.7)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3 shrink-0"
          style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <FileCode2 size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div className="min-w-0">
              <h2
                className="text-sm font-medium font-mono truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {filePath}
              </h2>
              {data && (
                <p className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {formatBytes(data.file.size)} · {lines.length} lines · {data.file.sha.slice(0, 7)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {data?.editUrl && (
              <a
                href={data.editUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm flex items-center gap-1.5"
              >
                <ExternalLink size={12} />
                GitHub
              </a>
            )}
            <button
              type="button"
              onClick={handleCopy}
              disabled={!data?.file.content}
              className="btn btn-secondary btn-sm"
            >
              {copied ? <Check size={12} style={{ color: 'var(--status-success)' }} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost p-1.5 h-8 w-8"
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div
          className="flex-1 overflow-y-auto overflow-x-auto p-0"
          style={{
            background: '#070A0F',
            fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
            fontSize: '12.5px',
            lineHeight: 1.65,
          }}
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Loading file…</p>
            </div>
          ) : !data?.file.content ? (
            <div className="py-16 text-center" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
              Binary or empty file — cannot be previewed.
            </div>
          ) : (
            <div className="table w-full select-text border-collapse">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className="table-row"
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div
                    className="table-cell text-right pr-4 select-none w-12 py-0.5"
                    style={{
                      color: '#3D4A5C',
                      borderRight: '1px solid #161E2B',
                      fontSize: '11px',
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div
                    className="table-cell whitespace-pre break-all leading-relaxed pl-4 py-0.5"
                    style={{ color: '#9AA4B2' }}
                  >
                    {line || ' '}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
