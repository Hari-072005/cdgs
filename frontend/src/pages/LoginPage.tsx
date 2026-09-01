import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield, Key, GitBranch } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import AuthButton from '../components/AuthButton'
import CdgsLogo from '../components/ui/CdgsLogo'

/**
 * LoginPage — /login
 * Professional authentication gate.
 * No emojis. No glows. Clean, trust-building design.
 */
export default function LoginPage() {
  const { isAuthenticated, isLoading } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAuthenticated, isLoading, navigate])

  if (isLoading) {
    return (
      <div
        className="min-h-[80vh] flex items-center justify-center"
        style={{ background: 'var(--bg-base)' }}
      >
        <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
          <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    )
  }

  const scopes = [
    { icon: <Shield size={12} />, scope: 'read:user', desc: 'Verify GitHub identity' },
    { icon: <Key size={12} />,    scope: 'user:email', desc: 'Link primary workspace email' },
    { icon: <GitBranch size={12} />, scope: 'repo', desc: 'Clone repositories and receive push webhooks' },
  ]

  return (
    <div
      className="min-h-[80vh] flex items-center justify-center px-4 py-12 animate-fade-in"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <CdgsLogo size={28} />
        </div>

        {/* Card */}
        <div
          className="rounded-[12px] p-8"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div className="text-center mb-6">
            <h1
              className="text-xl font-semibold mb-2"
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.02em' }}
            >
              Sign in to CDGS
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Authenticate with your GitHub account to access the documentation generation platform.
            </p>
          </div>

          <AuthButton size="lg" className="w-full justify-center" />

          {/* OAuth scopes */}
          <div
            className="mt-5 rounded-[8px] p-4"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
          >
            <p
              className="text-[10px] uppercase tracking-widest font-semibold mb-3"
              style={{ color: 'var(--text-muted)' }}
            >
              Requested OAuth Scopes
            </p>
            <div className="space-y-2">
              {scopes.map(({ icon, scope, desc }) => (
                <div key={scope} className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {icon}
                  </span>
                  <div>
                    <code
                      className="text-[11px] font-mono"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {scope}
                    </code>
                    <span className="text-[11px] ml-2" style={{ color: 'var(--text-muted)' }}>
                      — {desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] mt-4" style={{ color: 'var(--text-muted)' }}>
          Your data is encrypted at rest. No code is stored permanently.
        </p>
      </div>
    </div>
  )
}
