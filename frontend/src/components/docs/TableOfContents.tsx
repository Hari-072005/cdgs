import { useEffect, useState, type RefObject } from 'react'
import type { MarkdownHeading } from './MarkdownViewer'

interface TableOfContentsProps {
  headings: MarkdownHeading[]
  /** The scrollable element that contains the rendered markdown. */
  scrollContainer: RefObject<HTMLElement>
}

const ACTIVE_OFFSET_PX = 96

/**
 * Sticky table of contents with scroll spy.
 * Highlights the last heading whose top edge has scrolled past the offset.
 */
export default function TableOfContents({ headings, scrollContainer }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const container = scrollContainer.current
    if (!container || headings.length === 0) {
      setActiveId(null)
      return
    }

    let frame = 0
    const update = () => {
      const containerTop = container.getBoundingClientRect().top
      let current = headings[0].id
      for (const h of headings) {
        const el = document.getElementById(h.id)
        if (!el) continue
        if (el.getBoundingClientRect().top - containerTop <= ACTIVE_OFFSET_PX) current = h.id
        else break
      }
      setActiveId(current)
    }

    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }

    update()
    container.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      container.removeEventListener('scroll', onScroll)
    }
  }, [headings, scrollContainer])

  if (headings.length === 0) return null

  const minLevel = Math.min(...headings.map((h) => h.level))

  return (
    <nav aria-label="Table of contents" className="py-3">
      <p
        className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest"
        style={{ color: 'var(--text-disabled)' }}
      >
        On this page
      </p>
      <ul className="space-y-0.5">
        {headings.map((h) => (
          <li key={h.id}>
            <button
              type="button"
              onClick={() => document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className={`toc-item ${activeId === h.id ? 'active' : ''}`}
              style={{ paddingLeft: `${0.6 + (h.level - minLevel) * 0.75}rem` }}
              title={h.text}
              aria-current={activeId === h.id ? 'location' : undefined}
            >
              {h.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
