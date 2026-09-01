interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'error' | 'muted'
  size?: 'sm' | 'md'
  className?: string
}

import React from 'react'

const BADGE_STYLES: Record<NonNullable<BadgeProps['variant']>, React.CSSProperties> = {
  default: {
    background: 'var(--bg-elevated)',
    color:      'var(--text-secondary)',
    border:     '1px solid var(--border)',
  },
  accent: {
    background: 'var(--accent-muted)',
    color:      'var(--accent)',
    border:     '1px solid rgba(79,107,255,0.25)',
  },
  success: {
    background: 'rgba(34,197,94,0.08)',
    color:      'var(--status-success)',
    border:     '1px solid rgba(34,197,94,0.2)',
  },
  warning: {
    background: 'rgba(245,158,11,0.08)',
    color:      'var(--status-warning)',
    border:     '1px solid rgba(245,158,11,0.2)',
  },
  error: {
    background: 'rgba(239,68,68,0.08)',
    color:      'var(--status-error)',
    border:     '1px solid rgba(239,68,68,0.2)',
  },
  muted: {
    background: 'transparent',
    color:      'var(--text-muted)',
    border:     '1px solid var(--border)',
  },
}

/**
 * Inline badge — typography weight, no giant pill everywhere.
 */
export default function Badge({ children, variant = 'default', size = 'sm', className = '' }: BadgeProps) {
  const textSize = size === 'sm' ? 'text-[11px]' : 'text-xs'
  return (
    <span
      className={`inline-flex items-center font-medium rounded-[4px] ${textSize} ${className}`}
      style={{
        ...BADGE_STYLES[variant],
        padding: size === 'sm' ? '1px 6px' : '2px 8px',
      }}
    >
      {children}
    </span>
  )
}
