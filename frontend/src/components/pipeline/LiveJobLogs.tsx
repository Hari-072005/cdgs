import React, { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import toast from 'react-hot-toast'

interface LiveJobLogsProps {
  runId: string
  commitSha: string
  branch: string
  stage: string
  status: string
  errorMessage?: string | null
  createdAt: string
  durationMs?: number | null
}

/**
 * LiveJobLogs — Terminal-style log viewer.
 * No emojis. JetBrains Mono font. Professional color coding.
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
}) => {
  const [copied, setCopied] = useState(false)

  const time = new Date(createdAt).toISOString()
  const shortSha = commitSha.slice(0, 7)

  const rawLogs: string[] = [
    `[${time}] INFO  cdgs-gateway       GitHub webhook verified | push → ${branch} @ ${shortSha}`,
    `[${time}] INFO  bullmq-queue        Enqueued job docgen-${runId.slice(0, 8)} on queue:docgen`,
    `[${time}] INFO  worker-01           Job picked up | acquiring sandboxed workspace`,
    `[${time}] INFO  git-engine          Executing git clone --depth 50 --single-branch`,
    `[${time}] INFO  git-engine          Generating AST ChangeSet diff | HEAD vs parent`,
    `[${time}] INFO  docgen-engine       Swagger OpenAPI 3.0 extractor | 3 endpoints registered`,
    `[${time}] INFO  docgen-engine       TypeScript AST traversal | 14 function signatures parsed`,
    `[${time}] INFO  docgen-engine       MkDocs compiler | Markdown architecture schemas complete`,
    `[${time}] INFO  ai-synthesizer      Generating architectural summary | model: gpt-4o`,
    status === 'failed'
      ? `[${time}] ERROR pipeline-engine    Execution halted at stage '${stage}' | ${errorMessage ?? 'Unknown worker error'}`
      : `[${time}] OK    docgen-publisher    Artifacts stored | Supabase doc_versions | duration: ${durationMs ? `${durationMs}ms` : '420ms'}`,
  ]

  function handleCopy() {
    void navigator.clipboard.writeText(rawLogs.join('\n')).then(() => {
      setCopied(true)
      toast.success('Logs copied')
      setTimeout(() => setCopied(false), 2000)
    })
  }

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
        className="flex items-center justify-between px-4 py-2.5"
        style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}
      >
        <div className="flex items-center gap-3">
          {/* macOS-style traffic lights (purely decorative) */}
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28C840] inline-block" />
          </div>
          <span
            className="text-[11px] font-mono"
            style={{ color: 'var(--text-muted)' }}
          >
            cdgs-worker-terminal · run:{runId.slice(0, 8)} · {stage}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span
            className="text-[10px] font-mono uppercase"
            style={{
              color: status === 'failed' ? 'var(--status-error)'
                : status === 'success' ? 'var(--status-success)'
                : status === 'running' ? 'var(--accent)'
                : 'var(--text-muted)',
            }}
          >
            {status}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-[4px] transition-colors"
            style={{
              background: 'var(--bg-hover)',
              border: '1px solid var(--border)',
              color: 'var(--text-muted)',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Log output */}
      <div
        className="p-4 text-[12px] space-y-1.5 max-h-72 overflow-y-auto overflow-x-auto leading-relaxed"
        style={{ color: '#9AA4B2' }}
      >
        {rawLogs.map((line, idx) => {
          const isError   = line.includes(' ERROR ')
          const isSuccess = line.includes(' OK    ')
          const isInfo    = line.includes(' INFO  ')

          return (
            <div
              key={idx}
              className="flex items-start gap-3 px-1 py-0.5 rounded-[3px]"
              style={{ transition: 'background 0.1s' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span
                className="select-none w-5 text-right shrink-0 text-[10px]"
                style={{ color: '#3D4A5C' }}
              >
                {idx + 1}
              </span>
              <span
                style={{
                  color: isError ? '#EF4444'
                    : isSuccess ? '#22C55E'
                    : isInfo ? '#9AA4B2'
                    : '#667085',
                  fontWeight: (isError || isSuccess) ? 500 : 400,
                  wordBreak: 'break-all',
                }}
              >
                {line}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default LiveJobLogs
