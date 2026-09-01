import { useState, useEffect, useRef } from 'react'
import { Bell, CheckCheck, GitCommit, Workflow, GitFork, RefreshCw } from 'lucide-react'
import { api } from '../lib/api'

interface Notification {
  id: string
  type: string
  title: string
  body: string
  read: boolean
  created_at: string
  repository?: { name: string; full_name: string }
}

const TYPE_ICONS: Record<string, React.ReactNode> = {
  pipeline_complete: <Workflow size={13} />,
  pipeline_failed:   <Workflow size={13} />,
  doc_generated:     <GitCommit size={13} />,
  repo_synced:       <RefreshCw size={13} />,
}

/**
 * Notification bell — professional slide-in panel. No emojis.
 */
export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const unread = notifications.filter((n) => !n.read).length

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    if (!open) return
    setLoading(true)
    api
      .get<{ success: boolean; data: { notifications: Notification[] } }>('/notifications')
      .then((res) => setNotifications(res.data.data.notifications ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [open])

  async function markAllRead() {
    try {
      await api.post('/notifications/read')
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } catch {}
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return `${Math.floor(hrs / 24)}d ago`
  }

  return (
    <div ref={ref} className="relative">
      <button
        id="header-notifications"
        type="button"
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
        onClick={() => setOpen((p) => !p)}
        className="relative btn btn-ghost p-2 h-8 w-8"
      >
        <Bell size={15} />
        {unread > 0 && (
          <span
            className="absolute top-1 right-1 w-2 h-2 rounded-full"
            style={{ background: 'var(--accent)' }}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-80 rounded-[10px] shadow-xl animate-slide-down overflow-hidden z-50"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Notifications
            </span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="flex items-center gap-1.5 text-xs transition-colors"
                style={{ color: 'var(--accent)' }}
              >
                <CheckCheck size={12} />
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="space-y-2 p-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-12 rounded-[6px]" />
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="empty-state py-10">
                <Bell size={20} className="mb-2" style={{ color: 'var(--text-disabled)' }} />
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No notifications</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start gap-3 px-4 py-3 transition-colors"
                  style={{
                    background: !n.read ? 'var(--bg-hover)' : 'transparent',
                    borderBottom: '1px solid var(--border-muted)',
                  }}
                >
                  <span
                    className="mt-0.5 shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {TYPE_ICONS[n.type] ?? <GitFork size={13} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {n.title}
                    </p>
                    {n.repository && (
                      <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                        {n.repository.full_name}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] shrink-0" style={{ color: 'var(--text-disabled)' }}>
                    {timeAgo(n.created_at)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
