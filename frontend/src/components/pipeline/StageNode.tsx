import React from 'react'
import { Webhook, Clock, GitBranch, Diff, FileText, Cpu, Rocket, CheckCircle2, XCircle, LoaderCircle } from 'lucide-react'

export interface StageInfo {
  id: string
  label: string
  icon: React.ReactNode
  description: string
}

const STAGE_ICON_MAP: Record<string, React.ReactNode> = {
  webhook: <Webhook size={14} />,
  queued:  <Clock size={14} />,
  clone:   <GitBranch size={14} />,
  diff:    <Diff size={14} />,
  docgen:  <FileText size={14} />,
  ai:      <Cpu size={14} />,
  publish: <Rocket size={14} />,
}

interface StageNodeProps {
  stage: StageInfo
  index: number
  currentStageId: string
  runStatus: 'queued' | 'running' | 'success' | 'failed' | 'retrying'
  durationMs?: number | null
  isSelected?: boolean
  onClick?: () => void
}

/**
 * Individual pipeline stage node — no emojis, Lucide icons.
 * Clean 8px border radius, status-aware colors.
 */
const StageNode: React.FC<StageNodeProps> = ({
  stage,
  index,
  currentStageId,
  runStatus,
  durationMs,
  isSelected = false,
  onClick,
}) => {
  const stageOrder = ['webhook', 'queued', 'clone', 'diff', 'docgen', 'ai', 'publish']
  const currentIndex = stageOrder.indexOf(currentStageId.toLowerCase())
  const nodeIndex = stageOrder.indexOf(stage.id.toLowerCase())

  const isCompleted = runStatus === 'success' || (currentIndex > nodeIndex && runStatus !== 'failed')
  const isCurrent = currentStageId.toLowerCase() === stage.id.toLowerCase() && runStatus !== 'success'
  const isFailed = isCurrent && runStatus === 'failed'
  const isRunning = isCurrent && (runStatus === 'running' || runStatus === 'retrying')

  // Status indicator
  const StatusIcon = isFailed
    ? <XCircle size={12} style={{ color: 'var(--status-error)' }} />
    : isCompleted
    ? <CheckCircle2 size={12} style={{ color: 'var(--status-success)' }} />
    : isRunning
    ? <LoaderCircle size={12} style={{ color: 'var(--accent)', animation: 'spin 1s linear infinite' }} />
    : <span className="text-[10px] font-mono" style={{ color: 'var(--text-disabled)' }}>
        {String(index + 1).padStart(2, '0')}
      </span>

  const statusLabel = isFailed ? 'Failed'
    : isRunning ? 'Running'
    : isCurrent ? 'Queued'
    : isCompleted ? 'Done'
    : 'Pending'

  return (
    <div
      onClick={onClick}
      title={stage.description}
      className="flex flex-col justify-between cursor-pointer transition-all duration-200 rounded-[8px]"
      style={{
        minWidth: '112px',
        padding: '10px 12px',
        background: isFailed
          ? 'rgba(239,68,68,0.06)'
          : isCurrent
          ? 'var(--accent-muted)'
          : isCompleted
          ? 'rgba(34,197,94,0.05)'
          : 'var(--bg-elevated)',
        border: isFailed
          ? '1px solid rgba(239,68,68,0.3)'
          : isCurrent
          ? '1px solid var(--accent)'
          : isCompleted
          ? '1px solid rgba(34,197,94,0.25)'
          : '1px solid var(--border)',
        boxShadow: isSelected
          ? '0 0 0 2px var(--accent)'
          : isCurrent
          ? '0 0 0 2px rgba(79,107,255,0.15)'
          : 'none',
        transform: isSelected ? 'translateY(-1px)' : 'none',
      }}
    >
      {/* Icon + status indicator */}
      <div className="flex items-center justify-between mb-2">
        <span
          style={{
            color: isFailed ? 'var(--status-error)'
              : isCurrent ? 'var(--accent)'
              : isCompleted ? 'var(--status-success)'
              : 'var(--text-disabled)',
          }}
        >
          {STAGE_ICON_MAP[stage.id] ?? <FileText size={14} />}
        </span>
        {StatusIcon}
      </div>

      {/* Stage name */}
      <p
        className="text-xs font-medium truncate"
        style={{
          color: isFailed ? 'var(--status-error)'
            : isCurrent ? 'var(--text-primary)'
            : isCompleted ? 'var(--text-secondary)'
            : 'var(--text-muted)',
        }}
      >
        {stage.label}
      </p>

      {/* Status + duration */}
      <div
        className="flex items-center justify-between mt-2 pt-2"
        style={{ borderTop: '1px solid var(--border-muted)' }}
      >
        <span
          className="text-[10px] font-medium"
          style={{
            color: isFailed ? 'var(--status-error)'
              : isRunning ? 'var(--accent)'
              : isCompleted ? 'var(--status-success)'
              : 'var(--text-disabled)',
          }}
        >
          {statusLabel}
        </span>
        {durationMs != null && (
          <span className="text-[10px] font-mono" style={{ color: 'var(--text-disabled)' }}>
            {(durationMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>
    </div>
  )
}

export default StageNode
