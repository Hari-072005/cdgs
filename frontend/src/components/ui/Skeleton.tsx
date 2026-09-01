interface SkeletonProps {
  className?: string
  height?: number | string
  width?: number | string
  rounded?: boolean
}

/**
 * Shimmer skeleton loader — neutral, theme-aware.
 */
export default function Skeleton({ className = '', height, width, rounded = false }: SkeletonProps) {
  return (
    <div
      className={`skeleton ${rounded ? 'rounded-full' : 'rounded-[4px]'} ${className}`}
      style={{ height, width }}
      aria-hidden="true"
    />
  )
}
