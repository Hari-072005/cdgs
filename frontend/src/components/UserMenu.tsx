import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, User, GitFork, LogOut, Sun, Moon, Monitor } from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore, type AuthUser } from '../store/authStore'
import { applyTheme, getStoredTheme } from '../lib/theme'
import toast from 'react-hot-toast'

interface UserMenuProps {
  user: AuthUser
}

/**
 * User menu dropdown — professional GitHub-connected account controls.
 * No emojis. Lucide icons.
 */
export default function UserMenu({ user }: UserMenuProps) {
  const { clearUser } = useAuthStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  async function handleLogout() {
    setOpen(false)
    try {
      await api.post('/auth/logout')
      clearUser()
      toast.success('Signed out')
      navigate('/login')
    } catch {
      clearUser()
      navigate('/login')
    }
  }

  function handleTheme(theme: 'dark' | 'light' | 'system') {
    applyTheme(theme)
    setOpen(false)
  }

  const displayName = user.githubName ?? user.githubLogin
  const currentTheme = getStoredTheme()

  return (
    <div ref={ref} className="relative">
      <button
        id="user-menu"
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
        className="flex items-center gap-2 h-8 pl-1.5 pr-2 rounded-[6px] transition-all duration-150"
        style={{
          background: open ? 'var(--bg-hover)' : 'transparent',
          border: open ? '1px solid var(--border-hover)' : '1px solid transparent',
        }}
      >
        {user.githubAvatarUrl ? (
          <img
            src={user.githubAvatarUrl}
            alt={displayName}
            className="h-6 w-6 rounded-full"
          />
        ) : (
          <span
            className="h-6 w-6 rounded-full flex items-center justify-center text-xs font-semibold"
            style={{ background: 'var(--accent)', color: '#fff' }}
          >
            {displayName[0]?.toUpperCase()}
          </span>
        )}
        <ChevronDown
          size={12}
          style={{ color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
        />
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-56 rounded-[10px] shadow-xl animate-scale-in z-50 overflow-hidden"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          {/* User info header */}
          <div
            className="px-4 py-3"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {displayName}
            </p>
            <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
              @{user.githubLogin}
            </p>
          </div>

          {/* Nav items */}
          <div className="py-1">
            {[
              { to: '/profile', icon: <User size={13} />, label: 'Account' },
              { to: '/repositories', icon: <GitFork size={13} />, label: 'Repositories' },
            ].map(({ to, icon, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-4 py-2 text-sm transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {icon}
                {label}
              </Link>
            ))}
          </div>

          {/* Theme section */}
          <div
            className="py-1"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <p className="px-4 py-1 text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-disabled)' }}>
              Theme
            </p>
            {(
              [
                { val: 'dark' as const,   icon: <Moon size={12} />,    label: 'Dark' },
                { val: 'light' as const,  icon: <Sun size={12} />,     label: 'Light' },
                { val: 'system' as const, icon: <Monitor size={12} />, label: 'System' },
              ] as const
            ).map(({ val, icon, label }) => (
              <button
                key={val}
                type="button"
                onClick={() => handleTheme(val)}
                className="w-full flex items-center gap-3 px-4 py-1.5 text-sm transition-colors"
                style={{
                  color: currentTheme === val ? 'var(--accent)' : 'var(--text-secondary)',
                  background: 'transparent',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {icon}
                <span>{label}</span>
                {currentTheme === val && (
                  <span className="ml-auto text-[10px]" style={{ color: 'var(--accent)' }}>Active</span>
                )}
              </button>
            ))}
          </div>

          {/* Sign out */}
          <div
            className="py-1"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <button
              id="user-menu-signout"
              type="button"
              onClick={() => void handleLogout()}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--bg-hover)'
                e.currentTarget.style.color = 'var(--status-error)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'var(--text-secondary)'
              }}
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
