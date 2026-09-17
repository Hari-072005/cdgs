import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Copy, Check, Download, Eye, Code2, List } from 'lucide-react'
import MarkdownViewer, { type MarkdownHeading } from './MarkdownViewer'
import TableOfContents from './TableOfContents'

export interface DocArtifact {
  id: string
  file_path: string
  doc_type: string
  title: string
  content: string
  token_count?: number
  model_used?: string
}

interface DocArtifactViewerProps {
  doc: DocArtifact
  exportingPdf: boolean
  onExportPdf: () => void
  onCopy: () => void
}

function tryPrettyJson(text: string): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return null
  }
}

/**
 * Non-markdown artifacts (OpenAPI JSON, YAML configs) are wrapped in a fenced
 * block so they still get syntax highlighting and a copy button.
 */
function toRenderableMarkdown(doc: DocArtifact): string {
  const content = doc.content ?? ''
  const trimmed = content.trim()
  const lowerPath = doc.file_path.toLowerCase()
  const heading = `# ${doc.title || doc.file_path}\n\n`

  if (lowerPath.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const pretty = tryPrettyJson(trimmed)
    if (pretty !== null) return `${heading}\`\`\`json\n${pretty}\n\`\`\``
  }
  if (lowerPath.endsWith('.yaml') || lowerPath.endsWith('.yml')) {
    return `${heading}\`\`\`yaml\n${trimmed}\n\`\`\``
  }
  return content
}

/** Inline doc artifact viewer with rendered Markdown, TOC and raw-source toggle. */
export default function DocArtifactViewer({ doc, exportingPdf, onExportPdf, onCopy }: DocArtifactViewerProps) {
  const [copied, setCopied] = useState(false)
  const [viewMode, setViewMode] = useState<'rendered' | 'source'>('rendered')
  const [showToc, setShowToc] = useState(true)
  const [headings, setHeadings] = useState<MarkdownHeading[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)

  const markdown = useMemo(() => toRenderableMarkdown(doc), [doc])
  const handleHeadings = useCallback((h: MarkdownHeading[]) => setHeadings(h), [])

  // New artifact: scroll to top and default to rendered view
  useEffect(() => {
    setViewMode('rendered')
    setHeadings([])
    scrollRef.current?.scrollTo({ top: 0 })
  }, [doc.id])

  function handleCopy() {
    onCopy()
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const tocVisible = viewMode === 'rendered' && showToc && headings.length > 1

  return (
    <div
      className="rounded-[10px] overflow-hidden"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span
              className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-[3px]"
              style={{ background: 'var(--accent-muted)', color: 'var(--accent)', border: '1px solid var(--border)' }}
            >
              {doc.doc_type}
            </span>
            <span className="text-xs font-mono truncate" style={{ color: 'var(--text-muted)' }}>{doc.file_path}</span>
          </div>
          <h2 className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{doc.title}</h2>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div
            className="flex items-center p-0.5 rounded-[6px]"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
            role="tablist"
            aria-label="View mode"
          >
            {([
              { id: 'rendered', label: 'Rendered', icon: <Eye size={12} /> },
              { id: 'source', label: 'Source', icon: <Code2 size={12} /> },
            ] as const).map((mode) => {
              const active = viewMode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(mode.id)}
                  className="flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-[5px] transition-all duration-150"
                  style={{
                    background: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    border: active ? '1px solid var(--border)' : '1px solid transparent',
                  }}
                >
                  {mode.icon}
                  {mode.label}
                </button>
              )
            })}
          </div>

          {viewMode === 'rendered' && headings.length > 1 && (
            <button
              type="button"
              onClick={() => setShowToc((s) => !s)}
              className="btn btn-secondary btn-sm hidden lg:inline-flex"
              aria-pressed={showToc}
              title={showToc ? 'Hide table of contents' : 'Show table of contents'}
            >
              <List size={12} />
            </button>
          )}

          <button type="button" disabled={exportingPdf} onClick={onExportPdf} className="btn btn-primary btn-sm">
            {exportingPdf ? (
              <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.3" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            ) : (
              <Download size={13} />
            )}
            {exportingPdf ? 'Exporting…' : 'Export PDF'}
          </button>
          <button type="button" onClick={handleCopy} className="btn btn-secondary btn-sm">
            {copied ? <Check size={12} style={{ color: 'var(--status-success)' }} /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex" style={{ maxHeight: 640 }}>
        <AnimatePresence initial={false}>
          {tocVisible && (
            <motion.aside
              key="toc"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 208, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="hidden lg:block shrink-0 overflow-y-auto overflow-x-hidden sticky top-0"
              style={{ borderRight: '1px solid var(--border)', background: 'var(--bg-surface)' }}
            >
              <TableOfContents headings={headings} scrollContainer={scrollRef} />
            </motion.aside>
          )}
        </AnimatePresence>

        <div
          ref={scrollRef}
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden"
          style={{ background: viewMode === 'source' ? '#070A0F' : 'transparent' }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${doc.id}-${viewMode}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="p-6"
            >
              {viewMode === 'rendered' ? (
                <MarkdownViewer content={markdown} onHeadingsChange={handleHeadings} />
              ) : (
                <pre className="md-source">{doc.content}</pre>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
