import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check, ArrowDownToLine, Radio, Search, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'

export type LogLevel = 'info' | 'warn' | 'error' | 'success'

export interface LogLine {
  id: string
  timestamp: string
  level: LogLevel
  stage: string
  message: string
}

interface StageLogRow {
  id: string
  stage: string
  status: string
  message?: string | null
  level?: string | null
  error_message?: string | null
  duration_ms?: number | null
  created_at: string
}

interface PipelineEventPayload {
  id: string
  runId: string
  type: 'stage' | 'log' | 'complete'
  stage?: string
  status?: string
  level?: string
  message: string
  timestamp: string
  durationMs?: number | null
}

interface RunSnapshot {
  run: { status: string; current_stage: string }
  stageLogs: StageLogRow[]
}

interface LiveJobLogsProps {
  runId: string
  commitSha: string
  branch: string
  stage: string
  status: string
  errorMessage?: string | null
  createdAt: string
  durationMs?: number | null
  /** When set, only lines from this stage are shown. */
  stageFilter?: string | null
  /** Fired when the stream delivers the terminal `complete` event. */
  onComplete?: () => void
}

const ACTIVE_STATUSES = new Set(['queued', 'running', 'retrying'])

const LEVEL_COLORS: Record<LogLevel, string> = {
  info: '#9AA4B2',
  warn: '#F59E0B',
  error: '#EF4444',
  success: '#22C55E',
}

const LEVEL_LABEL: Record<LogLevel, string> = {
  info: 'INFO',
  warn: 'WARN',
  error: 'ERROR',
  success: 'OK',
}

function normalizeLevel(level?: string | null, status?: string): LogLevel {
  if (level === 'error' || level === 'warn' || level === 'success' || level === 'info') return level
  if (status === 'failed') return 'error'
  if (status === 'success') return 'success'
  return 'info'
}

function rowToLine(row: StageLogRow): LogLine {
  if (row.message) {
    return {
      id: row.id,
      timestamp: row.created_at,
      level: normalizeLevel(row.level, row.status),
      stage: row.stage,
      message: row.message,
    }
  }
  const suffix = row.error_message
    ? ` | ${row.error_message}`
    : row.duration_ms != null
    ? ` | ${(row.duration_ms / 1000).toFixed(1)}s`
    : ''
  return {
    id: row.id,
    timestamp: row.created_at,
    level: normalizeLevel(null, row.status),
    stage: row.stage,
    message: `Stage '${row.stage}' -> ${row.status}${suffix}`,
  }
}

function eventToLine(evt: PipelineEventPayload): LogLine {
  return {
    id: evt.id,
    timestamp: evt.timestamp,
    level: normalizeLevel(evt.level, evt.status),
    stage: evt.stage ?? 'pipeline',
    message: evt.message,
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(11, 23)
}

function byTime(a: LogLine, b: LogLine): number {
  return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
}

/**
 * LiveJobLogs. Terminal-style viewer fed by real pipeline telemetry:
 *  1. Replays persisted pipeline_stage_logs for the run
 *  2. While the run is active, subscribes to the SSE stream for live events
 *  3. Refetches once when the parent reports a terminal status
 */
export const LiveJobLogs: React.FC<LiveJobLogsProps> = ({
  runId,
  commitSha,
  branch,
  stage,
  status,
  errorMessage,
  createdAt,
  durationMs,
  stageFilter = null,
  onComplete,
}) => {
  const [lines, setLines] = useState<LogLine[]>([])
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all')
  const [search, setSearch] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const [copied, setCopied] = useState(false)

  const seenIds = useRef<Set<string>>(new Set())
  const scrollRef = useRef<HTMLDivElement>(null)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const isActive = ACTIVE_STATUSES.has(status)

  const appendLines = useCallback((incoming: LogLine[]) => {
    const fresh = incoming.filter((l) => !seenIds.current.has(l.id))
    if (fresh.length === 0) return
    fresh.forEach((l) => seenIds.current.add(l.id))
    setLines((prev) => [...prev, ...fresh].sort(byTime))
  }, [])

  const fetchSnapshot = useCallback(
    async (cancelledRef?: { current: boolean }) => {
      try {
        const res = await api.get<{ success: boolean; data: RunSnapshot }>(`/pipeline-runs/${runId}`)
        if (cancelledRef?.current) return
        appendLines((res.data.data.stageLogs ?? []).map(rowToLine))
      } catch {
        // Soft fail: stream/poll will fill in
      }
    },
    [runId, appendLines],
  )

  // Reset and load persisted history whenever the run changes
  useEffect(() => {
    const cancelled = { current: false }
    seenIds.current = new Set()
    setLines([])
    setLoading(true)
    setConnected(false)
    setAutoScroll(true)
    void fetchSnapshot(cancelled).finally(() => {
      if (!cancelled.current) setLoading(false)
    })
    return () => {
      cancelled.current = true
    }
  }, [runId, fetchSnapshot])

  // Live stream while the run is active
  useEffect(() => {
    if (!isActive || typeof EventSource === 'undefined') return

    const es = new EventSource(`/api/v1/pipeline-runs/${runId}/stream`, { withCredentials: true })

    const parse = <T,>(e: Event): T | null => {
      try {
        return JSON.parse((e as MessageEvent).data) as T
      } catch {
        return null
      }
    }

    es.onopen = () => setConnected(true)

    es.addEventListener('snapshot', (e) => {
      const snap = parse<RunSnapshot>(e)
      if (snap) appendLines((snap.stageLogs ?? []).map(rowToLine))
    })

    const onEvent = (e: Event) => {
      const evt = parse<PipelineEventPayload>(e)
      if (evt) appendLines([eventToLine(evt)])
    }
    es.addEventListener('stage', onEvent)
    es.addEventListener('log', onEvent)
    es.addEventListener('complete', (e) => {
      onEvent(e)
      setConnected(false)
      es.close()
      onCompleteRef.current?.()
    })

    es.onerror = () => {
      setConnected(false)
      if (es.readyState === EventSource.CLOSED) es.close()
    }

    return () => {
      es.close()
      setConnected(false)
    }
  }, [runId, isActive, appendLines])

  // Parent polling flipped the run to a terminal state: pull the final rows once
  const prevActive = useRef(isActive)
  useEffect(() => {
    if (prevActive.current && !isActive) void fetchSnapshot()
    prevActive.current = isActive
  }, [isActive, fetchSnapshot])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return lines.filter(
      (l) =>
        (levelFilter === 'all' || l.level === levelFilter) &&
        (!stageFilter || l.stage === stageFilter) &&
        (!q || l.message.toLowerCase().includes(q) || l.stage.toLowerCase().includes(q)),
    )
  }, [lines, levelFilter, stageFilter, search])

  // Auto-scroll to the newest line unless the user scrolled up
  useEffect(() => {
    const el = scrollRef.current
    if (autoScroll && el) el.scrollTop = el.scrollHeight
  }, [visible.length, autoScroll])

  function handleScroll() {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24
    setAutoScroll(atBottom)
  }

  function handleCopy() {
    const text = visible
      .map((l) => `[${l.timestamp}] ${LEVEL_LABEL[l.level].padEnd(5)} ${l.stage.padEnd(8)} ${l.message}`)
      .join('\n')
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      toast.success('Logs copied')
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const statusColor =
    status === 'failed' ? 'var(--status-error)'
    : status === 'success' ? 'var(--status-success)'
    : status === 'running' ? 'var(--accent)'
    : 'var(--text-muted)'

  const lastId = visible.length > 0 ? visible[visible.length - 1].id : null

  return (
    <div
      className="rounded-[10px] overflow-hidden"
      style={{
        background: '#070A0F',
        border: '1px solid var(--border)',
        fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
      }}
    >
      {/* Terminal header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
        style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28C840] inline-block" />
          </div>
          <span className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            cdgs-worker · run:{runId.slice(0, 8)} · {branch}@{commitSha.slice(0, 7)} · stage:{stage}
          </span>
          <span
            className="flex items-center gap-1 text-[10px] shrink-0"
            style={{ color: connected ? 'var(--status-success)' : 'var(--text-disabled)' }}
            title={connected ? 'Live stream connected' : isActive ? 'Connecting to live stream' : 'Run finished'}
          >
            <Radio size={11} className={connected ? 'animate-pulse' : ''} />
            {connected ? 'LIVE' : isActive ? 'CONNECTING' : 'REPLAY'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase" style={{ color: statusColor }}>
            {status}
          </span>
          {durationMs != null && (
            <span className="text-[10px]" style={{ color: 'var(--text-disabled)' }}>
              {(durationMs / 1000).toFixed(1)}s
            </span>
          )}
          <span className="text-[10px]" style={{ color: 'var(--text-disabled)' }} title={createdAt}>
            started {formatTime(createdAt)}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            disabled={visible.length === 0}
            className="flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-[4px] transition-colors disabled:opacity-40"
            style={{
              background: 'var(--bg-hover)',
              border: '1px solid var(--border)',
              color: 'var(--text-muted)',
            }}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div
        className="flex flex-wrap items-center gap-2 px-4 py-2"
        style={{ borderBottom: '1px solid var(--border-muted)', background: 'rgba(255,255,255,0.015)' }}
      >
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-disabled)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter log output…"
            className="w-full bg-transparent text-[11px] pl-6 pr-2 py-1 rounded-[4px] outline-none"
            style={{ border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="flex items-center gap-1">
          {(['all', 'info', 'success', 'warn', 'error'] as const).map((lvl) => {
            const active = levelFilter === lvl
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className="text-[10px] uppercase px-2 py-0.5 rounded-[4px] transition-colors"
                style={{
                  background: active ? 'var(--bg-hover)' : 'transparent',
                  border: `1px solid ${active ? 'var(--border-hover)' : 'transparent'}`,
                  color: active
                    ? lvl === 'all' ? 'var(--text-primary)' : LEVEL_COLORS[lvl]
                    : 'var(--text-disabled)',
                }}
              >
                {lvl}
              </button>
            )
          })}
        </div>

        {stageFilter && (
          <span
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-[4px]"
            style={{ background: 'var(--accent-muted)', color: 'var(--accent)', border: '1px solid var(--border)' }}
          >
            stage:{stageFilter}
          </span>
        )}

        <span className="ml-auto text-[10px]" style={{ color: 'var(--text-disabled)' }}>
          {visible.length}/{lines.length} lines
        </span>

        {!autoScroll && (
          <button
            type="button"
            onClick={() => {
              setAutoScroll(true)
              const el = scrollRef.current
              if (el) el.scrollTop = el.scrollHeight
            }}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-[4px]"
            style={{ background: 'var(--bg-hover)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
          >
            <ArrowDownToLine size={11} />
            Follow
          </button>
        )}
      </div>

      {/* Log output */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="p-4 text-[12px] space-y-1 max-h-72 overflow-y-auto overflow-x-auto leading-relaxed"
        style={{ color: '#9AA4B2' }}
        aria-live="polite"
      >
        {loading && lines.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-3.5 rounded-[3px]" style={{ width: `${55 + i * 10}%` }} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="py-6 text-center text-[11px]" style={{ color: 'var(--text-disabled)' }}>
            {lines.length === 0
              ? isActive
                ? 'Waiting for the worker to emit its first log line…'
                : 'No log lines were recorded for this run.'
              : 'No lines match the current filters.'}
            {lines.length === 0 && status === 'failed' && errorMessage && (
              <p className="mt-2" style={{ color: '#EF4444' }}>{errorMessage}</p>
            )}
          </div>
        ) : (
          visible.map((line, idx) => (
            <div
              key={line.id}
              className={`flex items-start gap-3 px-1 py-0.5 rounded-[3px] ${line.id === lastId ? 'log-line-enter' : ''}`}
              style={{ transition: 'background 0.1s' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span className="select-none w-6 text-right shrink-0 text-[10px]" style={{ color: '#3D4A5C' }}>
                {idx + 1}
              </span>
              <span className="shrink-0 text-[10px]" style={{ color: '#4B5A70' }} title={line.timestamp}>
                {formatTime(line.timestamp)}
              </span>
              <span
                className="shrink-0 w-11 text-[10px] font-semibold"
                style={{ color: LEVEL_COLORS[line.level] }}
              >
                {LEVEL_LABEL[line.level]}
              </span>
              <span className="shrink-0 w-16 truncate text-[10px]" style={{ color: '#667085' }}>
                {line.stage}
              </span>
              <span
                style={{
                  color: line.level === 'error' ? '#EF4444' : line.level === 'success' ? '#22C55E' : line.level === 'warn' ? '#F59E0B' : '#9AA4B2',
                  fontWeight: line.level === 'error' || line.level === 'success' ? 500 : 400,
                  wordBreak: 'break-word',
                }}
              >
                {line.message}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Footer: clear filters */}
      {(search || levelFilter !== 'all') && (
        <div className="flex justify-end px-4 py-1.5" style={{ borderTop: '1px solid var(--border-muted)' }}>
          <button
            type="button"
            onClick={() => { setSearch(''); setLevelFilter('all') }}
            className="flex items-center gap-1 text-[10px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={10} />
            Clear filters
          </button>
        </div>
      )}
    </div>
  )
}

export default LiveJobLogs
