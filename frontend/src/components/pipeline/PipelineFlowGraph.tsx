import React, { useState } from 'react'
import StageNode, { type StageInfo } from './StageNode'
import LiveJobLogs from './LiveJobLogs'
import { ChevronDown, ChevronUp } from 'lucide-react'

const PIPELINE_STAGES: StageInfo[] = [
  { id: 'webhook', label: 'Webhook',   icon: null, description: 'GitHub push event received' },
  { id: 'queued',  label: 'Queued',    icon: null, description: 'BullMQ Redis queue dispatch' },
  { id: 'clone',   label: 'Git Clone', icon: null, description: 'Sandboxed repository checkout' },
  { id: 'diff',    label: 'ChangeSet', icon: null, description: 'AST commit delta calculation' },
  { id: 'docgen',  label: 'DocGen',    icon: null, description: 'Swagger, JSDoc and MkDocs parsing' },
  { id: 'ai',      label: 'AI Synth',  icon: null, description: 'Architecture summary generation' },
  { id: 'publish', label: 'Publish',   icon: null, description: 'Immutable version stored' },
]

interface PipelineFlowGraphProps {
  runId: string
  commitSha: string
  branch: string
  currentStage: string
  status: 'queued' | 'running' | 'success' | 'failed' | 'retrying'
  errorMessage?: string | null
  durationMs?: number | null
  createdAt: string
}

/**
 * Pipeline Flow Graph — stage visualization + logs panel.
 * No emojis. Professional restrained design.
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
}) => {
  const [selectedStage, setSelectedStage] = useState<string>(currentStage)
  const [showLogs, setShowLogs] = useState(true)

  const statusColor = status === 'success' ? 'var(--status-success)'
    : status === 'failed' ? 'var(--status-error)'
    : status === 'running' ? 'var(--accent)'
    : 'var(--text-muted)'

  return (
    <div className="space-y-4 animate-slide-down">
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
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Pipeline Execution Graph
              </h3>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-[4px]"
                style={{
                  background: 'var(--bg-elevated)',
                  color: 'var(--accent)',
                  border: '1px solid var(--border)',
                }}
              >
                {commitSha.slice(0, 7)}
              </span>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-[4px]"
                style={{
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {branch}
              </span>
              <span
                className="text-[11px] font-semibold capitalize"
                style={{ color: statusColor }}
              >
                {status}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Async BullMQ worker stage telemetry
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
          <div className="flex items-center gap-2 w-fit">
            {PIPELINE_STAGES.map((stage, idx) => (
              <React.Fragment key={stage.id}>
                <StageNode
                  stage={stage}
                  index={idx}
                  currentStageId={currentStage}
                  runStatus={status}
                  durationMs={stage.id === currentStage ? durationMs : null}
                  isSelected={selectedStage === stage.id}
                  onClick={() => setSelectedStage(stage.id)}
                />
                {idx < PIPELINE_STAGES.length - 1 && (
                  <div
                    className="h-px w-4 shrink-0"
                    style={{
                      background: 'var(--border)',
                    }}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Error message */}
        {errorMessage && status === 'failed' && (
          <div
            className="mx-5 mb-4 rounded-[6px] p-3 text-xs font-mono"
            style={{
              background: 'rgba(239,68,68,0.06)',
              border: '1px solid rgba(239,68,68,0.2)',
              color: 'var(--status-error)',
            }}
          >
            <span className="font-semibold">Error: </span>{errorMessage}
          </div>
        )}
      </div>

      {/* Logs panel */}
      {showLogs && (
        <LiveJobLogs
          runId={runId}
          commitSha={commitSha}
          branch={branch}
          stage={selectedStage}
          status={status}
          errorMessage={errorMessage}
          createdAt={createdAt}
          durationMs={durationMs}
        />
      )}
    </div>
  )
}

export default PipelineFlowGraph
