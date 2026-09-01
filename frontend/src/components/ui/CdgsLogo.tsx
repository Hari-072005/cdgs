import React from 'react'

interface CdgsLogoProps {
  size?: number
  className?: string
  /** Show just the mark, no wordmark text */
  markOnly?: boolean
}

/**
 * CDGS — Custom geometric logo mark
 *
 * Visual concept: Code → Detect Change → Generate → Publish
 *
 * The mark consists of:
 * - A code bracket arc (left side) — represents source code
 * - A central node — represents change detection
 * - A forward-pointing arrow beam — represents generation & publish
 *
 * Monochrome-capable: uses currentColor for light/dark adaptation.
 * Works cleanly at 20px, 24px, 32px, and larger icon sizes.
 */
export const CdgsLogoMark: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="CDGS"
    className={className}
  >
    {/* Left bracket — code */}
    <path
      d="M12 8 L7 12 L7 14 L7 18 L7 20 L12 24"
      stroke="var(--accent, #4F6BFF)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Center dot — change detection */}
    <circle
      cx="16"
      cy="16"
      r="2.5"
      fill="var(--accent, #4F6BFF)"
    />
    {/* Right arrow flow — generate + publish */}
    <path
      d="M19 16 L25 16"
      stroke="var(--accent, #4F6BFF)"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M22 12.5 L25.5 16 L22 19.5"
      stroke="var(--accent, #4F6BFF)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Top line — document layer */}
    <path
      d="M16 9 L21 9"
      stroke="var(--text-secondary, #9AA4B2)"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.5"
    />
    {/* Bottom line — document layer */}
    <path
      d="M16 23 L21 23"
      stroke="var(--text-secondary, #9AA4B2)"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.5"
    />
  </svg>
)

/**
 * Full CDGS logo: mark + wordmark
 */
const CdgsLogo: React.FC<CdgsLogoProps> = ({ size = 24, className = '', markOnly = false }) => {
  if (markOnly) {
    return <CdgsLogoMark size={size} className={className} />
  }

  return (
    <span
      className={`inline-flex items-center gap-2 ${className}`}
      aria-label="CDGS — Continuous Documentation Generation System"
    >
      <CdgsLogoMark size={size} />
      <span
        style={{
          fontSize: size <= 20 ? '0.8125rem' : size <= 24 ? '0.9375rem' : '1.0625rem',
          fontWeight: 600,
          letterSpacing: '-0.02em',
          color: 'var(--text-primary)',
          fontFamily: 'Inter, system-ui, sans-serif',
          lineHeight: 1,
        }}
      >
        CDGS
      </span>
    </span>
  )
}

export default CdgsLogo
