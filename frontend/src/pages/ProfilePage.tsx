import toast from 'react-hot-toast'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, LogOut, Shield, Key, Cookie, Hash, User, AtSign } from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore } from '../store/authStore'

/**
 * ProfilePage — /profile (protected)
 * Professional developer profile and account controls.
 * No emojis. Lucide icons.
 */
export default function ProfilePage() {
  const { user, clearUser } = useAuthStore()
  const navigate = useNavigate()

  async function handleLogout() {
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

  if (!user) return null

  const credentials = [
    { icon: <AtSign size={13} />, label: 'GitHub Login',       value: `@${user.githubLogin}`,                id: 'profile-login' },
    { icon: <User size={13} />,   label: 'Display Name',       value: user.githubName ?? '—',                 id: 'profile-name' },
    { icon: <Key size={13} />,    label: 'Email',              value: user.email ?? '—',                      id: 'profile-email' },
    { icon: <Hash size={13} />,   label: 'Account ID',         value: user.id.slice(0, 12) + '…',             id: 'profile-id' },
    { icon: <Shield size={13} />, label: 'Token Encryption',   value: 'AES-256-GCM',                          id: 'profile-encryption' },
    { icon: <Cookie size={13} />, label: 'Session Type',       value: 'HttpOnly Secure Cookie',               id: 'profile-session' },
  ]

  return (
    <div
      className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-6"
      style={{ color: 'var(--text-primary)' }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between pb-5"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ letterSpacing: '-0.025em' }}>
            Account
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Profile, session credentials, and sign-out controls
          </p>
        </div>
        <Link to="/dashboard" className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} />
          Overview
        </Link>
      </div>

      {/* Profile header */}
      <div
        className="rounded-[10px] p-5"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-4">
          {user.githubAvatarUrl ? (
            <img
              src={user.githubAvatarUrl}
              alt={user.githubName ?? user.githubLogin}
              className="w-14 h-14 rounded-full"
              style={{ border: '2px solid var(--border)' }}
            />
          ) : (
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-semibold"
              style={{ background: 'var(--accent)', color: '#fff' }}
            >
              {(user.githubName ?? user.githubLogin)[0]?.toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {user.githubName ?? user.githubLogin}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              @{user.githubLogin}
            </p>
          </div>
          <span
            className="ml-auto text-xs font-medium px-2 py-1 rounded-[5px]"
            style={{
              background: 'rgba(34,197,94,0.08)',
              color: 'var(--status-success)',
              border: '1px solid rgba(34,197,94,0.2)',
            }}
          >
            Active Session
          </span>
        </div>
      </div>

      {/* Credentials grid */}
      <div
        className="rounded-[10px] overflow-hidden"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        <div
          className="px-5 py-3"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Account Credentials
          </h2>
        </div>
        <dl className="divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
          {credentials.map(({ icon, label, value, id }) => (
            <div key={id} id={id} className="flex items-center justify-between px-5 py-3">
              <dt className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                {icon}
                {label}
              </dt>
              <dd className="text-xs font-medium font-mono" style={{ color: 'var(--text-primary)' }}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Sign out / Danger zone */}
      <div
        className="rounded-[10px] p-5"
        style={{
          background: 'rgba(239,68,68,0.04)',
          border: '1px solid rgba(239,68,68,0.15)',
        }}
      >
        <h3 className="text-sm font-semibold mb-1" style={{ color: '#EF4444' }}>
          Sign Out
        </h3>
        <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
          Terminating your session clears the auth cookie. You will need to re-authenticate via GitHub OAuth.
        </p>
        <button
          id="profile-logout"
          type="button"
          onClick={() => { void handleLogout() }}
          className="btn btn-danger btn-sm"
        >
          <LogOut size={14} />
          Sign out of CDGS
        </button>
      </div>
    </div>
  )
}
