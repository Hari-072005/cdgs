import React from 'react'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean
  hover?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const paddingClass = {
  none: '',
  sm:   'p-3',
  md:   'p-4',
  lg:   'p-6',
}

/**
 * CDGS Surface Card — restrained borders, 8px radius.
 * Prefer sections/tables over excessive cards.
 */
const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ elevated = false, hover = false, padding = 'md', className = '', children, ...rest }, ref) => {
    const base = elevated ? 'bg-elevated' : 'bg-surface'
    const hoverClass = hover
      ? 'transition-all duration-150 hover:border-[var(--border-hover)] cursor-pointer'
      : ''

    return (
      <div
        ref={ref}
        className={`${base} border border-[var(--border)] rounded-[8px] ${paddingClass[padding]} ${hoverClass} ${className}`}
        {...rest}
      >
        {children}
      </div>
    )
  },
)

Card.displayName = 'Card'

export default Card
