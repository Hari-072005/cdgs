import { useEffect, useState, useCallback, useMemo } from 'react'
import toast from 'react-hot-toast'
import { RefreshCw, Zap, Workflow } from 'lucide-react'
import { api, getErrorMessage } from '../lib/api'
import StatusPill from './ui/StatusPill'
import PipelineFlowGraph from './pipeline/PipelineFlowGraph'


export interface PipelineRunItem {
  id: string
  commit_sha: string
  branch: string
  status: 'queued' | 'running' | 'success' | 'failed' | 'retrying'
  current_stage: 'webhook' | 'clone' | 'diff' | 'docgen' | 'ai' | 'publish' | string
  duration_ms: number | null
  error_message?: string | null
  created_at: string
  repository?: {
    full_name: string
    name: string
  }
}

export default function PipelineRunsTable() {
  const [runs, setRuns] = useState<PipelineRunItem[]>([])
  const [loading, setLoading] = useState(true)
  const [triggeringAll, setTriggeringAll] = useState(false)
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)

  const fetchRuns = useCallback((showSpinner = false) => {
    if (showSpinner) setLoading(true)
    api
      .get<{ success: boolean; data: { runs: PipelineRunItem[]; total: number } }>(
        '/pipeline-runs?limit=10',
      )
      .then((res) => {
        setRuns(res.data?.data?.runs ?? [])
      })
      .catch(() => setRuns([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchRuns(true)
  }, [fetchRuns])

  useEffect(() => {
    const hasActive = runs.some((r) => r.status === 'queued' || r.status === 'running')
    if (!hasActive) return
    const interval = setInterval(() => fetchRuns(false), 4000)
    return () => clearInterval(interval)
  }, [runs, fetchRuns])

  const selectedRun = useMemo(
    () => (selectedRunId ? runs.find((r) => r.id === selectedRunId) ?? null : null),
    [runs, selectedRunId],
  )

  async function handleTriggerAll() {
    setTriggeringAll(true)
    try {
      const res = await api.post<{ success: boolean; message: string }>('/repositories/trigger-all')
      toast.success(res.data.message || 'Pipeline runs triggered')
      fetchRuns(true)
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to trigger pipelines'))
    } finally {
      setTriggeringAll(false)
    }
  }

  function formatDuration(ms: number | null) {
    if (ms === null) return '—'
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins}m ago`
    return `${Math.floor(mins / 60)}h ago`
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div
        className="rounded-[8px] overflow-hidden"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Recent Pipeline Runs
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Live BullMQ execution feed
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={triggeringAll}
              onClick={() => { void handleTriggerAll() }}
              className="btn btn-primary btn-sm"
            >
              {triggeringAll ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Zap size={13} />
              )}
              {triggeringAll ? 'Triggering…' : 'Trigger All'}
            </button>
            <button
              type="button"
              onClick={() => fetchRuns(true)}
              disabled={loading}
              className="btn btn-secondary btn-sm"
              aria-label="Refresh"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-6 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-10 rounded-[4px]" />
            ))}
          </div>
        ) : runs.length === 0 ? (
          <div className="empty-state py-12">
            <Workflow size={20} className="empty-state-icon mb-2" />
            <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              No pipeline runs yet
            </p>
            <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
              Connect a repository and trigger a pipeline run.
            </p>
            <button
              type="button"
              disabled={triggeringAll}
              onClick={() => { void handleTriggerAll() }}
              className="btn btn-primary btn-sm"
            >
              <Zap size={13} />
              Trigger Run
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table" aria-label="Recent pipeline runs">
              <thead>
                <tr>
                  <th>Repository</th>
                  <th>Commit</th>
                  <th>Branch</th>
                  <th>Status</th>
                  <th>Stage</th>
                  <th>Duration</th>
                  <th>Started</th>
                  <th className="text-right">Graph</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const isSelected = selectedRunId === run.id
                  return (
                    <tr
                      key={run.id}
                      onClick={() => setSelectedRunId(isSelected ? null : run.id)}
                      className="cursor-pointer"
                      style={{
                        background: isSelected ? 'var(--bg-hover)' : 'transparent',
                      }}
                    >
                      <td>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                          {run.repository?.full_name ?? '—'}
                        </span>
                      </td>
                      <td>
                        <span
                          className="font-mono text-xs"
                          style={{ color: 'var(--accent)' }}
                        >
                          {run.commit_sha.slice(0, 7)}
                        </span>
                      </td>
                      <td>
                        <span
                          className="text-xs font-mono px-1.5 py-0.5 rounded-[4px]"
                          style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
                        >
                          {run.branch}
                        </span>
                      </td>
                      <td>
                        <StatusPill status={run.status} size="xs" />
                      </td>
                      <td>
                        <span className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                          {run.current_stage}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                          {formatDuration(run.duration_ms)}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs" style={{ color: 'var(--text-disabled)' }}>
                          {timeAgo(run.created_at)}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedRunId(isSelected ? null : run.id)}
                          className="btn btn-ghost btn-sm text-xs"
                          style={{ color: isSelected ? 'var(--accent)' : 'var(--text-muted)' }}
                        >
                          {isSelected ? 'Close' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pipeline Graph Drawer */}
      {selectedRun && (
        <PipelineFlowGraph
          runId={selectedRun.id}
          commitSha={selectedRun.commit_sha}
          branch={selectedRun.branch}
          currentStage={selectedRun.current_stage}
          status={selectedRun.status}
          errorMessage={selectedRun.error_message}
          durationMs={selectedRun.duration_ms}
          createdAt={selectedRun.created_at}
        />
      )}
    </div>
  )
}


