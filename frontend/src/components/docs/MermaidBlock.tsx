import { useEffect, useId, useState } from 'react'
import mermaid from 'mermaid'
import { ZoomIn, ZoomOut, Maximize2, AlertTriangle } from 'lucide-react'

type MermaidTheme = 'dark' | 'default'

let initialisedTheme: MermaidTheme | null = null

function currentTheme(): MermaidTheme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'default' : 'dark'
}

function ensureMermaid(theme: MermaidTheme): void {
  if (initialisedTheme === theme) return
  mermaid.initialize({
    startOnLoad: false,
    theme,
    securityLevel: 'strict',
    fontFamily: 'Inter, system-ui, sans-serif',
  })
  initialisedTheme = theme
}

const ZOOM_STEP = 0.2
const ZOOM_MIN = 0.4
const ZOOM_MAX = 3

/**
 * Renders a ```mermaid fence into an interactive, zoomable SVG.
 * Re-renders when the app theme changes so diagram colours stay legible.
 */
export default function MermaidBlock({ code }: { code: string }) {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scale, setScale] = useState(1)
  const [theme, setTheme] = useState<MermaidTheme>(() => currentTheme())

  // Track theme switches (data-theme attribute on <html>)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    ensureMermaid(theme)
    setError(null)

    mermaid
      .render(`mermaid-${reactId}-${theme}`, code.trim())
      .then(({ svg: rendered }) => {
        if (!cancelled) setSvg(rendered)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setSvg(null)
        setError(err instanceof Error ? err.message : 'Failed to render diagram')
      })

    return () => {
      cancelled = true
    }
  }, [code, reactId, theme])

  return (
    <div className="md-mermaid">
      <div className="md-mermaid-toolbar">
        <span className="font-mono uppercase tracking-wider">mermaid</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="md-copy-btn"
            aria-label="Zoom out"
            onClick={() => setScale((s) => Math.max(ZOOM_MIN, +(s - ZOOM_STEP).toFixed(2)))}
            disabled={scale <= ZOOM_MIN}
          >
            <ZoomOut size={12} />
          </button>
          <span className="font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            className="md-copy-btn"
            aria-label="Zoom in"
            onClick={() => setScale((s) => Math.min(ZOOM_MAX, +(s + ZOOM_STEP).toFixed(2)))}
            disabled={scale >= ZOOM_MAX}
          >
            <ZoomIn size={12} />
          </button>
          <button
            type="button"
            className="md-copy-btn"
            aria-label="Reset zoom"
            onClick={() => setScale(1)}
          >
            <Maximize2 size={12} />
          </button>
        </div>
      </div>

      {svg ? (
        <div className="md-mermaid-canvas">
          <div
            style={{ transform: `scale(${scale})` }}
            // Mermaid output is generated client-side from our own markdown with securityLevel=strict.
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      ) : !error ? (
        <div className="p-6">
          <div className="skeleton h-32 rounded-[6px]" />
        </div>
      ) : null}

      {error && (
        <div className="md-mermaid-error">
          <div className="flex items-center gap-1.5 mb-1 font-semibold">
            <AlertTriangle size={12} />
            Diagram could not be rendered
          </div>
          {error}
          <pre className="mt-2 opacity-70">{code.trim()}</pre>
        </div>
      )}
    </div>
  )
}
