import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import StageNode, { STAGE_ORDER, type StageInfo } from './StageNode'
import LiveJobLogs from './LiveJobLogs'

/** Canonical stages, aligned with the DB CHECK constraint and worker. */
const PIPELINE_STAGES: StageInfo[] = [
  { id: 'webhook', label: 'Webhook',   description: 'Push event received and run queued' },
  { id: 'clone',   label: 'Git Clone', description: 'Sandboxed repository checkout' },
  { id: 'diff',    label: 'ChangeSet', description: 'Git diff between base and head commit' },
  { id: 'docgen',  label: 'DocGen',    description: 'Universal Code Model analysis' },
  { id: 'ai',      label: 'AI Synth',  description: 'AI-assisted synthesis and generators' },
  { id: 'publish', label: 'Publish',   description: 'Versioned snapshot persisted' },
]

type RunStatus = 'queued' | 'running' | 'success' | 'failed' | 'retrying'
type ConnectorState = 'idle' | 'active' | 'done' | 'failed'

interface PipelineFlowGraphProps {
  runId: string
  commitSha: string
  branch: string
  currentStage: string
  status: RunStatus
  errorMessage?: string | null
  durationMs?: number | null
  createdAt: string
  /** Called when the live stream reports the run has finished. */
  onComplete?: () => void
}

function connectorState(index: number, currentIndex: number, status: RunStatus): ConnectorState {
  if (status === 'success') return 'done'
  const next = index + 1
  if (next < currentIndex) return 'done'
  if (next === currentIndex) {
    if (status === 'failed') return 'failed'
    if (status === 'running' || status === 'retrying') return 'active'
    return 'done'
  }
  return 'idle'
}

/** Animated SVG connector between two stage nodes. */
function Connector({ state }: { state: ConnectorState }) {
  const color =
    state === 'done' ? 'var(--status-success)'
    : state === 'active' ? 'var(--accent)'
    : state === 'failed' ? 'var(--status-error)'
    : 'var(--border)'

  return (
    <svg width="28" height="8" viewBox="0 0 28 8" className="shrink-0" aria-hidden="true">
      <line x1="0" y1="4" x2="28" y2="4" stroke="var(--border-muted)" strokeWidth="2" strokeLinecap="round" />
      <motion.line
        x1="0"
        y1="4"
        x2="28"
        y2="4"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={state === 'active' ? '4 4' : undefined}
        className={state === 'active' ? 'animate-pipeline-flow' : undefined}
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: state === 'idle' ? 0 : 1, opacity: state === 'idle' ? 0 : 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      />
    </svg>
  )
}

/**
 * Pipeline Flow Graph: stage visualisation + live logs panel.
 * Clicking a stage filters the log output to that stage; click again to clear.
 */
export const PipelineFlowGraph: React.FC<PipelineFlowGraphProps> = ({
  runId,
  commitSha,
  branch,
  currentStage,
  status,
  errorMessage,
  durationMs,
  createdAt,
  onComplete,
}) => {
  const [selectedStage, setSelectedStage] = useState<string | null>(null)
  const [showLogs, setShowLogs] = useState(true)

  // Reset the stage filter when inspecting a different run
  useEffect(() => {
    setSelectedStage(null)
  }, [runId])

  const currentIndex = STAGE_ORDER.indexOf(currentStage.toLowerCase() as (typeof STAGE_ORDER)[number])

  const statusColor = status === 'success' ? 'var(--status-success)'
    : status === 'failed' ? 'var(--status-error)'
    : status === 'running' ? 'var(--accent)'
    : 'var(--text-muted)'

  return (
    <motion.div
      key={runId}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-4"
    >
      <div
        className="rounded-[10px] overflow-hidden"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        {/* Graph header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Pipeline Execution Graph
              </h3>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-[4px]"
                style={{ background: 'var(--bg-elevated)', color: 'var(--accent)', border: '1px solid var(--border)' }}
              >
                {commitSha.slice(0, 7)}
              </span>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-[4px]"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
              >
                {branch}
              </span>
              <span className="text-[11px] font-semibold capitalize" style={{ color: statusColor }}>
                {status}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Live worker stage telemetry. Click a stage to filter its log output.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLogs((s) => !s)}
            className="btn btn-secondary btn-sm flex items-center gap-1.5"
          >
            {showLogs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {showLogs ? 'Hide Logs' : 'Show Logs'}
          </button>
        </div>

        {/* Stage nodes */}
        <div className="px-5 py-5 overflow-x-auto">
          <div className="flex items-center gap-1 w-fit">
            {PIPELINE_STAGES.map((stage, idx) => (
              <React.Fragment key={stage.id}>
                <StageNode
                  stage={stage}
                  index={idx}
                  currentStageId={currentStage}
                  runStatus={status}
                  durationMs={stage.id === currentStage && (status === 'success' || status === 'failed') ? durationMs : null}
                  isSelected={selectedStage === stage.id}
                  onClick={() => setSelectedStage((prev) => (prev === stage.id ? null : stage.id))}
                />
                {idx < PIPELINE_STAGES.length - 1 && (
                  <Connector state={connectorState(idx, currentIndex, status)} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Active filter chip */}
        {selectedStage && (
          <div className="px-5 pb-4 -mt-1">
            <button
              type="button"
              onClick={() => setSelectedStage(null)}
              className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-[4px]"
              style={{ background: 'var(--accent-muted)', color: 'var(--accent)', border: '1px solid var(--border)' }}
            >
              Showing logs for stage <span className="font-mono">{selectedStage}</span>
              <X size={11} />
            </button>
          </div>
        )}

        {/* Error message */}
        {errorMessage && status === 'failed' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mx-5 mb-4 rounded-[6px] p-3 text-xs font-mono"
            style={{
              background: 'rgba(239,68,68,0.06)',
              border: '1px solid rgba(239,68,68,0.2)',
              color: 'var(--status-error)',
            }}
          >
            <span className="font-semibold">Error: </span>{errorMessage}
          </motion.div>
        )}
      </div>

      {/* Logs panel */}
      {showLogs && (
        <LiveJobLogs
          runId={runId}
          commitSha={commitSha}
          branch={branch}
          stage={currentStage}
          status={status}
          errorMessage={errorMessage}
          createdAt={createdAt}
          durationMs={durationMs}
          stageFilter={selectedStage}
          onComplete={onComplete}
        />
      )}
    </motion.div>
  )
}

export default PipelineFlowGraph
