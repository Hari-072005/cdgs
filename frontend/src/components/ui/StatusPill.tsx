type StatusValue = 'queued' | 'running' | 'success' | 'failed' | 'retrying'

interface StatusPillProps {
  status: StatusValue
  size?: 'xs' | 'sm' | 'md'
  showDot?: boolean
  className?: string
}

const STATUS_LABELS: Record<StatusValue, string> = {
  queued:   'Queued',
  running:  'Running',
  success:  'Success',
  failed:   'Failed',
  retrying: 'Retrying',
}

const STATUS_CLASSES: Record<StatusValue, string> = {
  queued:   'status-queued',
  running:  'status-running',
  success:  'status-success',
  failed:   'status-failed',
  retrying: 'status-retrying',
}

const DOT_COLORS: Record<StatusValue, string> = {
  queued:   '#F59E0B',
  running:  '#3B82F6',
  success:  '#22C55E',
  failed:   '#EF4444',
  retrying: '#8B5CF6',
}

/**
 * Status indicator badge — no emojis, no neon glow.
 * Uses semantic status CSS classes defined in index.css.
 */
export default function StatusPill({
  status,
  size = 'sm',
  showDot = true,
  className = '',
}: StatusPillProps) {
  const textSize = size === 'xs' ? 'text-[10px]' : size === 'sm' ? 'text-xs' : 'text-sm'

  return (
    <span className={`status-badge ${STATUS_CLASSES[status]} ${textSize} ${className}`}>
      {showDot && (
        <span
          className="inline-block rounded-full shrink-0"
          style={{
            width:  size === 'xs' ? '5px' : '6px',
            height: size === 'xs' ? '5px' : '6px',
            backgroundColor: DOT_COLORS[status],
            animation: status === 'running' ? 'pulseDot 1.8s ease-in-out infinite' : undefined,
          }}
        />
      )}
      {STATUS_LABELS[status]}
    </span>
  )
}
