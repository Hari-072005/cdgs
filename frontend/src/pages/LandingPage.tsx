import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, GitBranch, Webhook, Cpu, FileText, CheckCircle2, Clock, RefreshCw, Zap } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

const PIPELINE_STAGES = [
  { id: 'webhook', label: 'Webhook',    icon: Webhook,     desc: 'Push event received' },
  { id: 'queue',   label: 'Queue',      icon: Clock,       desc: 'BullMQ worker dispatch' },
  { id: 'clone',   label: 'Clone',      icon: GitBranch,   desc: 'Repository checkout' },
  { id: 'diff',    label: 'Diff',       icon: RefreshCw,   desc: 'ChangeSet calculation' },
  { id: 'docgen',  label: 'DocGen',     icon: FileText,    desc: 'Multi-engine generation' },
  { id: 'ai',      label: 'AI Synth',   icon: Cpu,         desc: 'Architecture summaries' },
  { id: 'publish', label: 'Published',  icon: CheckCircle2,desc: 'Immutable version stored' },
] as const

const TECH_ITEMS = [
  'GitHub OAuth',
  'BullMQ',
  'Redis',
  'OpenAPI 3.0',
  'JSDoc',
  'MkDocs',
  'AI Synthesis',
  'Supabase',
  'Node.js',
  'TypeScript',
]

const FEATURES = [
  {
    icon: GitBranch,
    title: 'Change Detection',
    body: 'Every commit is analyzed with AST-level ChangeSet diffing. Only changed symbols trigger documentation regeneration.',
  },
  {
    icon: FileText,
    title: 'Multi-Engine Output',
    body: 'Generates OpenAPI 3.0 specs, JSDoc references, and MkDocs guides simultaneously from a single pipeline run.',
  },
  {
    icon: Zap,
    title: 'Immutable Versions',
    body: 'Each successful pipeline run produces a versioned, immutable documentation snapshot stored in Supabase.',
  },
]

/**
 * LandingPage — /
 * Clean, technical product page. No gradient blobs, no emojis, no fake metrics.
 */
export default function LandingPage() {
  const { isAuthenticated } = useAuthStore()
  const [activeStage, setActiveStage] = useState(0)

  // Animate pipeline stages sequentially
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % PIPELINE_STAGES.length)
    }, 1400)
    return () => clearInterval(interval)
  }, [])

  return (
    <div
      className="min-h-screen"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* ─────────────────────────────────────────────────────────
          HERO SECTION
         ───────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* Subtle dot pattern — very light */}
        <div className="absolute inset-0 dot-pattern opacity-60 pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 text-center">
          {/* Category label */}
          <div
            className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full mb-8"
            style={{
              background: 'var(--accent-muted)',
              color: 'var(--accent)',
              border: '1px solid rgba(79,107,255,0.2)',
            }}
          >
            <span
              className="inline-block w-1.5 h-1.5 rounded-full"
              style={{ background: 'var(--accent)', animation: 'pulseDot 2s ease-in-out infinite' }}
            />
            Developer Infrastructure · Continuous Documentation
          </div>

          {/* Headline */}
          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight mb-6"
            style={{ color: 'var(--text-primary)', letterSpacing: '-0.03em' }}
          >
            Documentation that keeps up
            <br />
            <span style={{ color: 'var(--accent)' }}>with your code</span>
          </h1>

          {/* Subtitle */}
          <p
            className="text-base sm:text-lg max-w-2xl mx-auto mb-10 leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            CDGS automatically detects repository changes, generates multi-engine documentation,
            and publishes immutable versions — on every commit.
          </p>

          {/* CTA Buttons */}
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Go to Overview
                <ArrowRight size={16} />
              </Link>
            ) : (
              <Link to="/login" className="btn btn-primary btn-lg">
                Get Started
                <ArrowRight size={16} />
              </Link>
            )}
            <Link to="/repositories" className="btn btn-secondary btn-lg">
              View Repositories
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────
          PIPELINE VISUALIZATION — CDGS Signature Feature
         ───────────────────────────────────────────────────────── */}
      <section className="py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2
              className="text-xl sm:text-2xl font-semibold mb-2"
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.02em' }}
            >
              The CDGS Pipeline
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              From GitHub push to published documentation — fully automated.
            </p>
          </div>

          {/* Pipeline Stage Cards */}
          <div
            className="rounded-[12px] p-6 overflow-x-auto"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-2 min-w-max mx-auto w-fit">
              {PIPELINE_STAGES.map((stage, idx) => {
                const Icon = stage.icon
                const isActive = idx === activeStage
                const isDone = idx < activeStage

                return (
                  <div key={stage.id} className="flex items-center gap-2">
                    <div
                      className="flex flex-col items-center gap-2 px-4 py-3 rounded-[8px] transition-all duration-300"
                      style={{
                        minWidth: '96px',
                        background: isActive
                          ? 'var(--accent-muted)'
                          : isDone
                          ? 'rgba(34,197,94,0.06)'
                          : 'var(--bg-elevated)',
                        border: isActive
                          ? '1px solid var(--accent)'
                          : isDone
                          ? '1px solid rgba(34,197,94,0.2)'
                          : '1px solid var(--border)',
                        boxShadow: isActive ? '0 0 0 3px rgba(79,107,255,0.1)' : 'none',
                        transform: isActive ? 'translateY(-1px)' : 'translateY(0)',
                      }}
                    >
                      <Icon
                        size={16}
                        style={{
                          color: isActive
                            ? 'var(--accent)'
                            : isDone
                            ? 'var(--status-success)'
                            : 'var(--text-muted)',
                        }}
                      />
                      <div className="text-center">
                        <p
                          className="text-[11px] font-semibold"
                          style={{
                            color: isActive
                              ? 'var(--accent)'
                              : isDone
                              ? 'var(--status-success)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          {stage.label}
                        </p>
                        <p
                          className="text-[10px] mt-0.5 leading-tight"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {stage.desc}
                        </p>
                      </div>

                      {/* Status indicator */}
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full"
                        style={{
                          background: isActive
                            ? 'var(--accent)'
                            : isDone
                            ? 'var(--status-success)'
                            : 'var(--border-hover)',
                          animation: isActive ? 'pulseDot 1.5s ease-in-out infinite' : 'none',
                        }}
                      />
                    </div>

                    {/* Connector */}
                    {idx < PIPELINE_STAGES.length - 1 && (
                      <div
                        className="h-px w-6 shrink-0 transition-all duration-500"
                        style={{
                          background: isDone ? 'var(--status-success)' : 'var(--border)',
                          opacity: isDone ? 0.6 : 0.3,
                        }}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────
          TECH STRIP
         ───────────────────────────────────────────────────────── */}
      <section className="py-10" style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <p
            className="text-center text-[11px] uppercase tracking-widest font-semibold mb-6"
            style={{ color: 'var(--text-muted)' }}
          >
            Built on
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {TECH_ITEMS.map((tech) => (
              <span
                key={tech}
                className="text-sm font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────
          FEATURES
         ───────────────────────────────────────────────────────── */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2
              className="text-2xl sm:text-3xl font-semibold mb-3"
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.025em' }}
            >
              Built for engineering teams
            </h2>
            <p className="text-sm max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              CDGS is infrastructure, not a SaaS tool. It integrates directly with your GitHub workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="p-6 rounded-[10px] transition-all duration-150"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-hover)'
                  e.currentTarget.style.transform = 'translateY(-1px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)'
                  e.currentTarget.style.transform = 'translateY(0)'
                }}
              >
                <div
                  className="w-8 h-8 rounded-[6px] flex items-center justify-center mb-4"
                  style={{ background: 'var(--accent-muted)' }}
                >
                  <Icon size={16} style={{ color: 'var(--accent)' }} />
                </div>
                <h3
                  className="text-sm font-semibold mb-2"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────
          VALUE CHAIN
         ───────────────────────────────────────────────────────── */}
      <section
        className="py-16"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div
            className="inline-flex items-center gap-2 text-sm font-mono mb-8"
            style={{ color: 'var(--text-muted)' }}
          >
            {['Repository', 'Commit', 'Pipeline', 'Documentation', 'Version'].map((s, i, arr) => (
              <span key={s} className="flex items-center gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>{s}</span>
                {i < arr.length - 1 && (
                  <ArrowRight size={12} style={{ color: 'var(--text-disabled)' }} />
                )}
              </span>
            ))}
          </div>
          <h2
            className="text-2xl sm:text-3xl font-semibold mb-4"
            style={{ color: 'var(--text-primary)', letterSpacing: '-0.025em' }}
          >
            Connect once. Document always.
          </h2>
          <p className="text-sm mb-8 max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Link a repository and CDGS handles everything — webhook setup, change detection,
            documentation generation, and version publishing — automatically on every push.
          </p>
          {isAuthenticated ? (
            <Link to="/repositories" className="btn btn-primary">
              Go to Repositories
              <ArrowRight size={15} />
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary">
              Get Started
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </section>
    </div>
  )
}
