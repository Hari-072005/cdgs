import { useState, useEffect, useRef, useCallback } from 'react'
import { Bell, CheckCheck, GitCommit, Workflow, GitFork, RefreshCw, Inbox } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../lib/api'

interface Notification {
  id: string
  type: string
  title: string
  body: string
  /** Matches the `is_read` column returned by the notifications API. */
  is_read: boolean
  created_at: string
  repository?: { name: string; full_name: string }
}

interface NotificationsResponse {
  success: boolean
  data: { notifications: Notification[]; unreadCount: number }
}

const POLL_INTERVAL_MS = 30_000

const TYPE_ICONS: Record<string, React.ReactNode> = {
  push_received:    <GitCommit size={13} />,
  pipeline_queued:  <Inbox size={13} />,
  pipeline_success: <Workflow size={13} />,
  pipeline_failed:  <Workflow size={13} />,
  docs_generated:   <GitCommit size={13} />,
  repo_synced:      <RefreshCw size={13} />,
}

/**
 * Notification bell. Loads on mount (so the unread badge is accurate on first
 * paint), polls in the background, and refreshes when opened.
 */
export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true)
    try {
      const res = await api.get<NotificationsResponse>('/notifications')
      const list = res.data.data.notifications ?? []
      setNotifications(list)
      setUnreadCount(res.data.data.unreadCount ?? list.filter((n) => !n.is_read).length)
    } catch {
      // Silent: the bell should never break the header.
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial load + background polling (only while the tab is visible)
  useEffect(() => {
    void fetchNotifications(true)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void fetchNotifications()
    }, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [fetchNotifications])

  // Refresh when the panel opens
  useEffect(() => {
    if (open) void fetchNotifications()
  }, [open, fetchNotifications])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  async function markAllRead() {
    try {
      await api.post('/notifications/read')
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnreadCount(0)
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
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        onClick={() => setOpen((p) => !p)}
        className="relative btn btn-ghost p-2 h-8 w-8"
      >
        <Bell size={15} />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-semibold flex items-center justify-center"
              style={{ background: 'var(--accent)', color: '#fff', border: '1px solid var(--bg-surface)' }}
              aria-hidden="true"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-full mt-2 w-80 rounded-[10px] shadow-xl overflow-hidden z-50"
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
              {unreadCount > 0 && (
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
              {loading && notifications.length === 0 ? (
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
                notifications.map((n, idx) => (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, x: 6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.16, delay: Math.min(idx * 0.025, 0.25) }}
                    className="flex items-start gap-3 px-4 py-3 transition-colors"
                    style={{
                      background: !n.is_read ? 'var(--bg-hover)' : 'transparent',
                      borderBottom: '1px solid var(--border-muted)',
                    }}
                  >
                    <span className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {TYPE_ICONS[n.type] ?? <GitFork size={13} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-xs font-medium truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {n.title}
                      </p>
                      {n.body && (
                        <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {n.body}
                        </p>
                      )}
                      {n.repository && (
                        <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                          {n.repository.full_name}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[10px]" style={{ color: 'var(--text-disabled)' }}>
                        {timeAgo(n.created_at)}
                      </span>
                      {!n.is_read && (
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--accent)' }} aria-hidden="true" />
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
