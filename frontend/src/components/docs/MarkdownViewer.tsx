import { useEffect, useRef, useState, type ReactNode } from 'react'
import ReactMarkdown, { type Components, type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Copy, Check } from 'lucide-react'
import MermaidBlock from './MermaidBlock'

/** Minimal structural view of a hast node (avoids depending on @types/hast). */
interface HastNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

export interface MarkdownHeading {
  id: string
  text: string
  level: number
}

function extractText(node: HastNode | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.value ?? ''
  return (node.children ?? []).map(extractText).join('')
}

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
  return slug || 'section'
}

/**
 * Tiny rehype plugin: assigns stable, unique ids to h1-h4 so the table of
 * contents can anchor to them. Runs once per render on the hast tree.
 */
function rehypeHeadingIds() {
  return (tree: unknown) => {
    const seen = new Map<string, number>()
    const visit = (node: HastNode) => {
      if (node.type === 'element' && node.tagName && /^h[1-4]$/.test(node.tagName)) {
        const base = slugify(extractText(node))
        const count = seen.get(base) ?? 0
        seen.set(base, count + 1)
        node.properties = { ...(node.properties ?? {}), id: count === 0 ? base : `${base}-${count}` }
      }
      node.children?.forEach(visit)
    }
    visit(tree as HastNode)
  }
}

const rehypePlugins = [
  rehypeHeadingIds,
  [rehypeHighlight, { plainText: ['mermaid', 'text', 'txt', 'plaintext'] }],
] as unknown as NonNullable<Options['rehypePlugins']>

const remarkPlugins = [remarkGfm] as unknown as NonNullable<Options['remarkPlugins']>

function CodeBlock({ lang, raw, children }: { lang: string; raw: string; children: ReactNode }) {
  const [copied, setCopied] = useState(false)

  function copy() {
    void navigator.clipboard.writeText(raw).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    })
  }

  return (
    <div className="md-codeblock">
      <div className="md-codeblock-header">
        <span className="md-codeblock-lang">{lang || 'text'}</span>
        <button type="button" onClick={copy} className="md-copy-btn" aria-label="Copy code">
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  )
}

const components: Components = {
  pre: ({ node, children }) => {
    const hast = node as unknown as HastNode | undefined
    const codeNode = hast?.children?.find((c) => c.type === 'element' && c.tagName === 'code')
    const classList = codeNode?.properties?.className
    const className = Array.isArray(classList)
      ? classList.join(' ')
      : typeof classList === 'string'
      ? classList
      : ''
    const lang = /language-([\w+#-]+)/.exec(className)?.[1]?.toLowerCase() ?? ''
    const raw = extractText(codeNode).replace(/\n$/, '')

    if (lang === 'mermaid') return <MermaidBlock code={raw} />
    return <CodeBlock lang={lang} raw={raw}>{children}</CodeBlock>
  },
  code: ({ className, children }) => (
    <code className={className ? `${className} md-code` : 'md-inline-code'}>{children}</code>
  ),
  a: ({ href, children }) => {
    const external = typeof href === 'string' && /^https?:\/\//i.test(href)
    return (
      <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
        {children}
      </a>
    )
  },
  table: ({ children }) => (
    <div className="md-table-wrap">
      <table>{children}</table>
    </div>
  ),
  input: ({ checked, type }) =>
    type === 'checkbox' ? <input type="checkbox" checked={Boolean(checked)} readOnly disabled /> : null,
}

interface MarkdownViewerProps {
  content: string
  className?: string
  /**
   * Reports the rendered headings (with ids) after each render.
   * Wrap in useCallback in the parent to avoid re-render loops.
   */
  onHeadingsChange?: (headings: MarkdownHeading[]) => void
}

/**
 * Renders GitHub-Flavored Markdown with syntax highlighting, copyable code
 * blocks, interactive Mermaid diagrams and heading anchors.
 */
export default function MarkdownViewer({ content, className, onHeadingsChange }: MarkdownViewerProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!onHeadingsChange || !rootRef.current) return
    const els = rootRef.current.querySelectorAll<HTMLHeadingElement>('h1[id], h2[id], h3[id], h4[id]')
    onHeadingsChange(
      Array.from(els).map((el) => ({
        id: el.id,
        text: el.textContent ?? '',
        level: Number(el.tagName.charAt(1)),
      })),
    )
  }, [content, onHeadingsChange])

  return (
    <div ref={rootRef} className={`md-content ${className ?? ''}`.trim()}>
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
