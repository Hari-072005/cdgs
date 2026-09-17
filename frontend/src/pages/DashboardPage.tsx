import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  GitFork, Workflow, TrendingUp, Plus, ArrowRight, Server,
  CheckCircle2, XCircle, AlertTriangle, HelpCircle, RefreshCw, Activity,
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import type { Repository } from '../components/RepositoryCard'
import PipelineRunsTable from '../components/PipelineRunsTable'

interface StatsData {
  connectedRepos: number
  githubRepos: number | null
  totalRuns: number | null
  successRate: number | null
}

type ServiceState = 'ok' | 'degraded' | 'down' | 'unknown' | 'skipped'

interface ServiceHealth {
  status: ServiceState
  latencyMs: number | null
  detail?: string
}

interface HealthReport {
  status: 'ok' | 'degraded'
  uptime: number
  timestamp: string
  services: {
    redis: ServiceHealth
    supabase: ServiceHealth
    worker: ServiceHealth
  }
}

const HEALTH_POLL_MS = 30_000

interface MetricCardProps {
  label: string
  value: string
  sub?: string
  icon: React.ReactNode
  loading?: boolean
  href?: string
  index: number
}

function MetricCard({ label, value, sub, icon, loading, href, index }: MetricCardProps) {
  const content = (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
      whileHover={href ? { y: -2 } : undefined}
      className="p-4 rounded-[8px] flex flex-col gap-3 h-full"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
      }}
    >
      <div className="flex items-center justify-between">
        <span style={{ color: 'var(--text-muted)' }}>{icon}</span>
        {href && <ArrowRight size={12} style={{ color: 'var(--text-disabled)' }} />}
      </div>
      <div>
        {loading ? (
          <div className="skeleton h-7 w-16 rounded-[4px] mb-1" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
            {value}
          </p>
        )}
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{label}</p>
        {sub && <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-disabled)' }}>{sub}</p>}
      </div>
    </motion.div>
  )

  return href ? <Link to={href} className="block h-full">{content}</Link> : content
}

function stateColor(state: ServiceState): string {
  switch (state) {
    case 'ok': return 'var(--status-success)'
    case 'degraded': return 'var(--status-warning)'
    case 'down': return 'var(--status-error)'
    default: return 'var(--text-muted)'
  }
}

function stateLabel(state: ServiceState): string {
  switch (state) {
    case 'ok': return 'Operational'
    case 'degraded': return 'Degraded'
    case 'down': return 'Down'
    case 'skipped': return 'Not probed'
    default: return 'Unknown'
  }
}

function StateIcon({ state }: { state: ServiceState }) {
  const style = { color: stateColor(state), flexShrink: 0 }
  if (state === 'ok') return <CheckCircle2 size={12} style={style} />
  if (state === 'down') return <XCircle size={12} style={style} />
  if (state === 'degraded') return <AlertTriangle size={12} style={style} />
  return <HelpCircle size={12} style={style} />
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return `${h}h ${m}m`
}

/**
 * DashboardPage. Engineering control centre with real metrics and live
 * dependency health (Redis, Supabase, BullMQ worker) polled from the API.
 */
export default function DashboardPage() {
  const { user } = useAuthStore()
  const [stats, setStats] = useState<StatsData>({
    connectedRepos: 0,
    githubRepos: null,
    totalRuns: null,
    successRate: null,
  })
  const [loadingRepos, setLoadingRepos] = useState(true)
  const [loadingGH, setLoadingGH] = useState(true)

  const [health, setHealth] = useState<HealthReport | null>(null)
  const [healthError, setHealthError] = useState(false)
  const [healthLoading, setHealthLoading] = useState(true)
  const [healthCheckedAt, setHealthCheckedAt] = useState<Date | null>(null)

  const fetchHealth = useCallback(async () => {
    setHealthLoading(true)
    try {
      const res = await api.get<{ success: boolean; data: HealthReport }>('/health', { timeout: 10_000 })
      setHealth(res.data.data)
      setHealthError(false)
    } catch {
      setHealthError(true)
    } finally {
      setHealthLoading(false)
      setHealthCheckedAt(new Date())
    }
  }, [])

  useEffect(() => {
    void fetchHealth()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void fetchHealth()
    }, HEALTH_POLL_MS)
    return () => clearInterval(timer)
  }, [fetchHealth])

  useEffect(() => {
    // Connected repos + pipeline stats
    api
      .get<{ success: boolean; data: { repositories: Repository[]; count: number } }>('/repositories')
      .then((res) => {
        const repos = res.data.data.repositories ?? []
        setStats((prev) => ({ ...prev, connectedRepos: res.data.data.count ?? repos.length }))
      })
      .catch(() => {})
      .finally(() => setLoadingRepos(false))

    // GitHub total repos
    api
      .get<{ success: boolean; data: { repos: { id: number }[] } }>('/github/repos')
      .then((res) => {
        setStats((prev) => ({ ...prev, githubRepos: res.data.data.repos?.length ?? 0 }))
      })
      .catch(() => setStats((prev) => ({ ...prev, githubRepos: 0 })))
      .finally(() => setLoadingGH(false))

    // Pipeline run stats
    api
      .get<{ success: boolean; data: { runs: { status: string }[]; total: number } }>('/pipeline-runs?limit=100')
      .then((res) => {
        const runs = res.data.data.runs ?? []
        const total = res.data.data.total ?? runs.length
        const successes = runs.filter((r) => r.status === 'success').length
        const rate = runs.length > 0 ? Math.round((successes / runs.length) * 100) : null
        setStats((prev) => ({ ...prev, totalRuns: total, successRate: rate }))
      })
      .catch(() => {})
  }, [])

  const apiState: ServiceState = healthError ? 'down' : health ? 'ok' : 'unknown'

  const engineItems: { label: string; health: ServiceHealth; sub?: string }[] = [
    {
      label: 'API Gateway',
      health: { status: apiState, latencyMs: null },
      sub: health ? `uptime ${formatUptime(health.uptime)}` : undefined,
    },
    {
      label: 'Redis Queue',
      health: health?.services.redis ?? { status: healthError ? 'unknown' : 'unknown', latencyMs: null },
    },
    {
      label: 'BullMQ Workers',
      health: health?.services.worker ?? { status: 'unknown', latencyMs: null },
    },
    {
      label: 'Supabase',
      health: health?.services.supabase ?? { status: 'unknown', latencyMs: null },
    },
  ]

  const overallState: ServiceState = healthError ? 'down' : health ? health.status : 'unknown'

  return (
    <div
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
      style={{ color: 'var(--text-primary)' }}
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 pb-6"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ letterSpacing: '-0.025em' }}>
            Overview
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {user ? (
              <>Welcome, <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{user.githubName ?? user.githubLogin}</span>. Real-time documentation platform status.</>
            ) : (
              'Real-time documentation platform status.'
            )}
          </p>
        </div>
        <Link to="/repositories" className="btn btn-primary btn-sm shrink-0">
          <Plus size={14} />
          Connect Repository
        </Link>
      </motion.div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard
          index={0}
          label="Connected Repositories"
          value={loadingRepos ? '—' : String(stats.connectedRepos)}
          icon={<GitFork size={16} />}
          loading={loadingRepos}
          href="/repositories"
        />
        <MetricCard
          index={1}
          label="GitHub Repositories"
          value={loadingGH ? '—' : stats.githubRepos !== null ? String(stats.githubRepos) : '—'}
          sub="Total in your account"
          icon={<Server size={16} />}
          loading={loadingGH}
        />
        <MetricCard
          index={2}
          label="Success Rate"
          value={stats.successRate !== null ? `${stats.successRate}%` : '—'}
          sub="Pipeline runs"
          icon={<TrendingUp size={16} />}
        />
        <MetricCard
          index={3}
          label="Total Pipeline Runs"
          value={stats.totalRuns !== null ? String(stats.totalRuns) : '—'}
          icon={<Workflow size={16} />}
        />
      </div>

      {/* Main content: Pipeline Feed + Engine Health */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <motion.div
          className="xl:col-span-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.2 }}
        >
          <PipelineRunsTable />
        </motion.div>

        {/* Engine health sidebar */}
        <motion.div
          className="xl:col-span-1"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.26 }}
        >
          <div
            className="rounded-[8px] overflow-hidden"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Engine Health
                </h2>
                <span
                  className="flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-[4px] capitalize"
                  style={{
                    color: stateColor(overallState),
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <Activity size={10} />
                  {overallState === 'ok' ? 'All systems go' : stateLabel(overallState)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void fetchHealth()}
                disabled={healthLoading}
                className="btn btn-ghost p-1 h-6 w-6"
                aria-label="Refresh health"
              >
                <RefreshCw size={12} className={healthLoading ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
              {engineItems.map(({ label, health: svc, sub }, idx) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: 0.3 + idx * 0.05 }}
                  className="px-4 py-2.5"
                  title={svc.detail}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <StateIcon state={svc.status} />
                      <span className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>{label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {svc.latencyMs !== null && (
                        <span className="text-[10px] font-mono" style={{ color: 'var(--text-disabled)' }}>
                          {svc.latencyMs}ms
                        </span>
                      )}
                      <span className="text-[10px] font-medium" style={{ color: stateColor(svc.status) }}>
                        {healthLoading && !health ? 'Probing…' : stateLabel(svc.status)}
                      </span>
                    </div>
                  </div>
                  {(sub || (svc.detail && svc.status !== 'ok')) && (
                    <p className="text-[10px] mt-1 pl-5 truncate" style={{ color: 'var(--text-disabled)' }}>
                      {sub ?? svc.detail}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>

            <div className="px-4 py-2 text-[10px]" style={{ color: 'var(--text-disabled)', borderTop: '1px solid var(--border-muted)' }}>
              {healthCheckedAt
                ? `Last probed ${healthCheckedAt.toLocaleTimeString()} · refreshes every ${HEALTH_POLL_MS / 1000}s`
                : 'Probing dependencies…'}
            </div>

            {/* Quick links */}
            <div
              className="px-4 py-3 space-y-1"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              <p className="text-[10px] uppercase tracking-widest font-semibold mb-2" style={{ color: 'var(--text-disabled)' }}>
                Quick Actions
              </p>
              {[
                { to: '/repositories', label: 'Manage repositories' },
                { to: '/profile', label: 'Account settings' },
              ].map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex items-center justify-between text-xs py-1 transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  {label}
                  <ArrowRight size={10} />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
