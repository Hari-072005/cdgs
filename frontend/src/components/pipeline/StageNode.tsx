import React from 'react'
import { motion } from 'framer-motion'
import { Webhook, GitBranch, Diff, FileText, Cpu, Rocket, CheckCircle2, XCircle, LoaderCircle } from 'lucide-react'

export interface StageInfo {
  id: string
  label: string
  description: string
}

/** Canonical stage order. Must match the pipeline_runs.current_stage CHECK constraint. */
export const STAGE_ORDER = ['webhook', 'clone', 'diff', 'docgen', 'ai', 'publish'] as const

const STAGE_ICON_MAP: Record<string, React.ReactNode> = {
  webhook: <Webhook size={14} />,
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
 * Individual pipeline stage node.
 * Motion: staggered entry, pulsing ring while running, ripple on success, shake on failure.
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
  const currentIndex = STAGE_ORDER.indexOf(currentStageId.toLowerCase() as (typeof STAGE_ORDER)[number])
  const nodeIndex = STAGE_ORDER.indexOf(stage.id.toLowerCase() as (typeof STAGE_ORDER)[number])

  const isCompleted = runStatus === 'success' || (currentIndex > nodeIndex && runStatus !== 'failed')
  const isCurrent = currentStageId.toLowerCase() === stage.id.toLowerCase() && runStatus !== 'success'
  const isFailed = isCurrent && runStatus === 'failed'
  const isRunning = isCurrent && (runStatus === 'running' || runStatus === 'retrying')
  const isQueued = isCurrent && runStatus === 'queued'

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
    : isQueued ? 'Queued'
    : isCompleted ? 'Done'
    : 'Pending'

  const accentColor = isFailed
    ? 'var(--status-error)'
    : isCurrent
    ? 'var(--accent)'
    : isCompleted
    ? 'var(--status-success)'
    : 'var(--text-disabled)'

  return (
    <motion.div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      title={stage.description}
      aria-pressed={isSelected}
      initial={{ opacity: 0, y: 8 }}
      animate={{
        opacity: 1,
        y: 0,
        x: isFailed ? [0, -4, 4, -3, 3, 0] : 0,
      }}
      transition={{
        opacity: { duration: 0.22, delay: index * 0.05 },
        y: { duration: 0.22, delay: index * 0.05 },
        x: { duration: 0.4, delay: 0.1 },
      }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className="relative flex flex-col justify-between cursor-pointer rounded-[8px] outline-none"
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
      }}
    >
      {/* Pulsing ring while running */}
      {isRunning && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 rounded-[8px] pointer-events-none"
          style={{ border: '1px solid var(--accent)' }}
          animate={{ scale: [1, 1.08, 1], opacity: [0.7, 0, 0.7] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* One-shot ripple when the whole run succeeds */}
      {runStatus === 'success' && nodeIndex === STAGE_ORDER.length - 1 && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 rounded-[8px] pointer-events-none"
          style={{ border: '2px solid var(--status-success)' }}
          initial={{ scale: 0.9, opacity: 0.8 }}
          animate={{ scale: 1.25, opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      )}

      {/* Icon + status indicator */}
      <div className="flex items-center justify-between mb-2">
        <span style={{ color: accentColor }}>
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
    </motion.div>
  )
}

export default StageNode
