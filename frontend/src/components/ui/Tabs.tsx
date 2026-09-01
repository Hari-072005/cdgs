import React from 'react'

interface TabItem {
  id: string
  label: string
  icon?: React.ReactNode
  count?: number
}

interface TabsProps {
  tabs: TabItem[]
  activeId: string
  onChange: (id: string) => void
  variant?: 'underline' | 'pill'
  className?: string
}

/**
 * CDGS Tabs — underline variant for page tabs, pill for inline switching.
 * No emojis. Uses Lucide icons via icon prop.
 */
export default function Tabs({ tabs, activeId, onChange, variant = 'underline', className = '' }: TabsProps) {
  if (variant === 'pill') {
    return (
      <div
        className={`inline-flex items-center gap-1 p-1 rounded-[8px] ${className}`}
        style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
        role="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-medium transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[var(--accent)] outline-none"
              style={{
                background: isActive ? 'var(--bg-surface)' : 'transparent',
                color:      isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                border:     isActive ? '1px solid var(--border)' : '1px solid transparent',
                boxShadow:  isActive ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {tab.icon && <span className="w-3.5 h-3.5">{tab.icon}</span>}
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span
                  className="text-[10px] px-1.5 rounded-full font-mono"
                  style={{
                    background: isActive ? 'var(--bg-elevated)' : 'var(--bg-hover)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  // Underline variant — for page-level tabs
  return (
    <div
      className={`flex items-center gap-1 border-b ${className}`}
      style={{ borderColor: 'var(--border)' }}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className="relative inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none whitespace-nowrap"
            style={{
              color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            {tab.icon && <span className="w-4 h-4 shrink-0">{tab.icon}</span>}
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full font-mono"
                style={{
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {tab.count}
              </span>
            )}
            {/* Active underline indicator */}
            {isActive && (
              <span
                className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                style={{ background: 'var(--accent)' }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
