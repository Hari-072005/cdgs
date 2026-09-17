import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, getErrorMessage } from '../lib/api'
import type { Repository } from '../components/RepositoryCard'
import FileViewerModal from '../components/FileViewerModal'
import StatusPill from '../components/ui/StatusPill'
import PipelineFlowGraph from '../components/pipeline/PipelineFlowGraph'
import DocArtifactViewer from '../components/docs/DocArtifactViewer'
import { AlertTriangle, ArrowLeft, Zap, RefreshCw, ExternalLink, Trash2, GitBranch, User, Calendar, Code2, Folder, FileCode2, GitCommit, Cpu, BarChart2, Search, ChevronRight, Download } from 'lucide-react'

interface LanguageItem {
  name: string
  bytes: number
  percentage: number
}

interface CommitItem {
  sha: string
  commit: {
    message: string
    author: {
      name: string
      date: string
    }
  }
  author: {
    login: string
    avatar_url: string
  } | null
  html_url: string
}

interface TreeItem {
  path: string
  mode: string
  type: 'blob' | 'tree'
  sha: string
  size?: number
}

interface DocVersionItem {
  id: string
  version_number: number
  commit_sha: string
  published_at: string
  created_at: string
}

interface DocArtifactItem {
  id: string
  file_path: string
  doc_type: string
  title: string
  content: string
  token_count: number
  model_used: string
}

interface PipelineRunItem {
  id: string
  commit_sha: string
  before_sha: string | null
  branch: string
  status: 'queued' | 'running' | 'success' | 'failed' | 'retrying'
  current_stage: string
  duration_ms: number | null
  error_message: string | null
  trigger_type: string
  created_at: string
  retry_count: number
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  Go: '#00ADD8',
  Rust: '#dea584',
  Java: '#b07219',
  C: '#555555',
  'C++': '#f34b7d',
  PHP: '#4F5D95',
  Ruby: '#701516',
}

function getLangColor(lang: string): string {
  return LANG_COLORS[lang] ?? '#6e7681'
}

function formatBytes(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface DocArtifactViewerProps {
  doc: DocArtifactItem
  exportingPdf: boolean
  onExportPdf: () => void
  onCopy: () => void
}

/** Inline doc artifact viewer — professional, no emojis, Lucide icons */
function DocArtifactViewer({ doc, exportingPdf, onExportPdf, onCopy }: DocArtifactViewerProps) {
  const [copied, setCopied] = React.useState(false)
  function handleCopy() {
    onCopy()
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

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
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span
              className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-[3px]"
              style={{ background: 'var(--accent-muted)', color: 'var(--accent)', border: '1px solid var(--border)' }}
            >
              {doc.doc_type}
            </span>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{doc.file_path}</span>
          </div>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{doc.title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={onExportPdf}
            className="btn btn-primary btn-sm"
          >
            {exportingPdf
              ? <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.3"/><path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>
              : <Download size={13} />}
            {exportingPdf ? 'Exporting…' : 'Export PDF'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn btn-secondary btn-sm"
          >
            {copied ? <Check size={12} style={{ color: 'var(--status-success)' }} /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div
        className="p-5 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[620px] overflow-y-auto"
        style={{
          background: '#070A0F',
          color: '#9AA4B2',
          fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
          fontSize: '12.5px',
        }}
      >
        {doc.content}
      </div>
    </div>
  )
}

/**
 * RepositoryDetailPage — /repositories/:id (protected)
 * Comprehensive developer workspace: interactive directory explorer, commit timeline,
 * multi-view documentation workbench, language analytics, and live pipeline execution visualizer.
 */
export default function RepositoryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [repo, setRepo] = useState<Repository | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTriggerSha, setActiveTriggerSha] = useState<string | 'header' | null>(null)
  const isRunningAny = activeTriggerSha !== null

  // Tabs: 'docs' | 'tree' | 'commits' | 'pipeline' | 'languages'
  const [activeTab, setActiveTab] = useState<'docs' | 'tree' | 'commits' | 'pipeline' | 'languages'>('docs')

  // Tab Data States
  const [languages, setLanguages] = useState<LanguageItem[]>([])
  const [totalLangBytes, setTotalLangBytes] = useState(0)
  const [commits, setCommits] = useState<CommitItem[]>([])
  const [tree, setTree] = useState<TreeItem[]>([])
  const [loadingTab, setLoadingTab] = useState(false)
  const [treeSearch, setTreeSearch] = useState('')

  // Documentation States
  const [docVersions, setDocVersions] = useState<DocVersionItem[]>([])
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null)
  const [docArtifacts, setDocArtifacts] = useState<DocArtifactItem[]>([])
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(null)
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [docsSearchQuery, setDocsSearchQuery] = useState('')
  const [exportingPdf, setExportingPdf] = useState(false)

  // Pipeline Runs States
  const [pipelineRuns, setPipelineRuns] = useState<PipelineRunItem[]>([])
  const [loadingPipeline, setLoadingPipeline] = useState(false)
  const [backfillingAll, setBackfillingAll] = useState(false)
  const [inspectedRunId, setInspectedRunId] = useState<string | null>(null)

  // Directory navigation state
  const [currentDir, setCurrentDir] = useState<string>('')

  // Selected file for reading modal
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null)

  // 1. Fetch Repository Metadata
  useEffect(() => {
    if (!id) return
    let isMounted = true
    setLoading(true)

    api
      .get<{ success: boolean; data: { repository: Repository } }>(`/repositories/${id}`)
      .then((res) => {
        if (isMounted) {
          setRepo(res.data.data.repository)
        }
      })
      .catch(() => {
        if (isMounted) {
          toast.error('Repository not found')
          navigate('/repositories')
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [id, navigate])

  // 2. Fetch Tab Data helper
  const loadTabData = useCallback(
    (tab: 'tree' | 'commits' | 'languages' | 'docs' | 'pipeline', _force = false) => {
      if (!id) return

      setLoadingTab(true)
      if (tab === 'docs') {
        setLoadingDocs(true)
        api
          .get<{ success: boolean; data: { version: DocVersionItem | null; documents: DocArtifactItem[] } }>(
            `/repositories/${id}/docs/latest`,
          )
          .then((res) => {
            const version = res.data.data.version
            const docs = res.data.data.documents ?? []
            setDocArtifacts(docs)
            if (version) {
              setSelectedVersionId(version.id)
              setDocVersions([version])
            }
            if (docs.length > 0) {
              setSelectedArtifactId(docs[0].id)
            }
          })
          .catch(() => {
            // soft fail if no docs generated yet
          })
          .finally(() => {
            setLoadingTab(false)
            setLoadingDocs(false)
          })
        return
      }

      if (tab === 'pipeline') {
        setLoadingPipeline(true)
        api
          .get<{ success: boolean; data: { runs: PipelineRunItem[]; total: number } }>(
            `/pipeline-runs?repositoryId=${id}&limit=20`,
          )
          .then((res) => {
            const runs = res.data.data.runs ?? []
            setPipelineRuns(runs)
          })
          .catch(() => toast.error('Failed to load pipeline runs'))
          .finally(() => {
            setLoadingTab(false)
            setLoadingPipeline(false)
          })
        return
      }

      api
        .get<{ success: boolean; data: any }>(`/repositories/${id}/${tab}`)
        .then((res) => {
          if (tab === 'tree') setTree(res.data.data.tree ?? [])
          if (tab === 'commits') setCommits(res.data.data.commits ?? [])
          if (tab === 'languages') {
            setLanguages(res.data.data.languages ?? [])
            setTotalLangBytes(res.data.data.totalBytes ?? 0)
          }
        })
        .catch(() => {})
        .finally(() => setLoadingTab(false))
    },
    [id],
  )

  function handleTabChange(tab: 'tree' | 'commits' | 'languages' | 'docs' | 'pipeline') {
    setActiveTab(tab)
    loadTabData(tab)
  }

  // Load initial tab data once repo is available
  useEffect(() => {
    if (repo && id) {
      loadTabData('docs')
      loadTabData('tree')
      loadTabData('languages')
    }
  }, [repo, id, loadTabData])

  // 3. Pipeline polling — auto-refresh every 4 seconds when active runs exist on pipeline tab
  useEffect(() => {
    if (activeTab !== 'pipeline') return
    const hasActive = pipelineRuns.some((r) => r.status === 'queued' || r.status === 'running')
    if (!hasActive) return

    const interval = setInterval(() => {
      if (!id) return
      api
        .get<{ success: boolean; data: { runs: PipelineRunItem[] } }>(
          `/pipeline-runs?repositoryId=${id}&limit=20`,
        )
        .then((res) => {
          const updatedRuns = res.data.data.runs ?? []
          setPipelineRuns(updatedRuns)
        })
        .catch(() => {})
    }, 4000)

    return () => clearInterval(interval)
  }, [activeTab, pipelineRuns, id])

  // Derived inspected run
  const inspectedRun = useMemo(() => {
    if (!inspectedRunId) {
      return pipelineRuns[0] ?? null
    }
    return pipelineRuns.find((r) => r.id === inspectedRunId) ?? pipelineRuns[0] ?? null
  }, [pipelineRuns, inspectedRunId])

  async function handleRefresh() {
    if (!id) return
    setRefreshing(true)
    try {
      setTree([])
      setCommits([])
      setLanguages([])
      await Promise.all([
        api.get(`/repositories/${id}/tree`).then((res) => setTree(res.data.data.tree ?? [])),
        api.get(`/repositories/${id}/commits`).then((res) => setCommits(res.data.data.commits ?? [])),
        api.get(`/repositories/${id}/languages`).then((res) => {
          setLanguages(res.data.data.languages ?? [])
          setTotalLangBytes(res.data.data.totalBytes ?? 0)
        }),
      ])
      toast.success('Repository data synced from GitHub!')
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to refresh repository data.'))
    } finally {
      setRefreshing(false)
    }
  }

  async function handleDelete() {
    if (!repo) return
    if (!window.confirm(`Disconnect "${repo.full_name}"? This only removes the local CDGS connection.`)) return

    setDeleting(true)
    try {
      await api.delete(`/repositories/${repo.id}`)
      toast.success(`${repo.full_name} disconnected.`)
      navigate('/repositories')
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to disconnect repository.'))
      setDeleting(false)
    }
  }

  async function handleTriggerPipeline(commitSha?: string) {
    if (!id) return
    setActiveTriggerSha(commitSha || 'header')
    try {
      const res = await api.post<{ success: boolean; message: string }>(`/repositories/${id}/trigger-pipeline`, {
        commitSha,
      })
      toast.success(res.data.message || 'Pipeline run queued successfully!')
      setActiveTab('docs')
      setTimeout(() => {
        loadTabData('docs', true)
      }, 2500)
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to trigger pipeline run.'))
    } finally {
      setActiveTriggerSha(null)
    }
  }

  async function handleExportPdf() {
    if (!id) return
    if (docArtifacts.length === 0) {
      toast.error('No generated documentation available yet. Please click "Run Pipeline & Build Docs" first.')
      return
    }

    setExportingPdf(true)
    const toastId = toast.loading('Compiling and rendering PDF documentation report...')
    try {
      const endpoint = selectedVersionId
        ? `/repositories/${id}/docs/versions/${selectedVersionId}/pdf`
        : `/repositories/${id}/docs/latest/pdf`

      const response = await api.get(endpoint, {
        responseType: 'blob',
        timeout: 120_000,
      })

      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const safeRepoName = (repo?.name || 'repository').replace(/[^a-zA-Z0-9_-]/g, '_')
      link.setAttribute('download', `${safeRepoName}-documentation.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      toast.success('PDF documentation manual downloaded!', { id: toastId })
    } catch (err: any) {
      let errMsg = 'Failed to export PDF documentation report'
      if (err?.response?.data instanceof Blob) {
        try {
          const blobText = await err.response.data.text()
          const json = JSON.parse(blobText)
          if (json.error) errMsg = json.error
          else if (json.message) errMsg = json.message
        } catch {}
      } else {
        errMsg = getErrorMessage(err, errMsg)
      }
      toast.error(errMsg, { id: toastId })
    } finally {
      setExportingPdf(false)
    }
  }

  // Directory Filtering Logic
  const isSearching = treeSearch.trim().length > 0
  const currentDirectoryItems = useMemo(() => {
    return isSearching
      ? tree.filter((item) => item.path.toLowerCase().includes(treeSearch.toLowerCase()))
      : tree.filter((item) => {
          if (!currentDir) {
            return !item.path.includes('/')
          }
          if (!item.path.startsWith(`${currentDir}/`)) return false
          const relativePath = item.path.slice(currentDir.length + 1)
          return !relativePath.includes('/')
        })
  }, [tree, isSearching, treeSearch, currentDir])

  const dirParts = currentDir ? currentDir.split('/') : []

  function navigateUp() {
    if (!currentDir) return
    const parts = currentDir.split('/')
    parts.pop()
    setCurrentDir(parts.join('/'))
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 gap-3">
        <svg className="animate-spin" width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
          <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Loading repository workspace…</p>
      </div>
    )
  }

  if (!repo) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <div className="rounded-[10px] p-8" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
          <div className="w-10 h-10 mx-auto mb-4 rounded-[8px] flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--status-error)' }}>
            <AlertTriangle size={18} />
          </div>
          <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>Repository Not Found</h2>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            The requested repository is not connected or your account lacks read authorization.
          </p>
          <Link to="/repositories" className="btn btn-primary btn-sm">
            <ArrowLeft size={14} />
            Back to Repositories
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-6" style={{ color: 'var(--text-primary)' }}>
      {/* ── Breadcrumb ── */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
        <Link
          to="/repositories"
          className="transition-colors"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          Repositories
        </Link>
        <ChevronRight size={12} style={{ color: 'var(--text-disabled)' }} />
        <span style={{ color: 'var(--text-secondary)' }}>{repo.owner}</span>
        <ChevronRight size={12} style={{ color: 'var(--text-disabled)' }} />
        <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{repo.name}</span>
      </nav>

      {/* ── Workspace Header ── */}
      <div
        className="rounded-[10px] p-5"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <h1 className="text-lg font-semibold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
                {repo.full_name}
              </h1>
              <span
                className="text-[10px] font-medium px-2 py-0.5 rounded-[4px] uppercase"
                style={{
                  background: repo.is_private ? 'rgba(245,158,11,0.08)' : 'rgba(34,197,94,0.08)',
                  color: repo.is_private ? '#F59E0B' : 'var(--status-success)',
                  border: repo.is_private ? '1px solid rgba(245,158,11,0.2)' : '1px solid rgba(34,197,94,0.2)',
                }}
              >
                {repo.is_private ? 'Private' : 'Public'}
              </span>
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-[4px]"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
              >
                {repo.default_branch}
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {repo.description || 'Continuous documentation pipeline active for this repository.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isRunningAny}
              onClick={() => { void handleTriggerPipeline() }}
              className="btn btn-primary btn-sm"
            >
              {activeTriggerSha === 'header'
                ? <RefreshCw size={13} className="animate-spin" />
                : <Zap size={13} />}
              {activeTriggerSha === 'header' ? 'Running…' : 'Run Pipeline'}
            </button>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => { void handleRefresh() }}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Syncing…' : 'Sync GitHub'}
            </button>

            {repo.html_url && (
              <a
                href={repo.html_url}
                id="repo-github-link"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={13} />
                GitHub
              </a>
            )}

            <button
              id="repo-disconnect"
              type="button"
              disabled={deleting}
              onClick={() => { void handleDelete() }}
              className="btn btn-danger btn-sm"
            >
              <Trash2 size={13} />
              {deleting ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Metadata Grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([
          { label: 'Owner', val: repo.owner, icon: <User size={12} /> },
          { label: 'Default Branch', val: repo.default_branch, icon: <GitBranch size={12} /> },
          { label: 'Primary Language', val: repo.language ?? 'Multi-language', icon: <Code2 size={12} /> },
          { label: 'Connected Since', val: new Date(repo.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), icon: <Calendar size={12} /> },
        ] as const).map((item) => (
          <div
            key={item.label}
            className="p-4 rounded-[8px]"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-1.5 mb-2" style={{ color: 'var(--text-muted)' }}>
              {item.icon}
              <span className="text-[10px] uppercase tracking-wider font-semibold">{item.label}</span>
            </div>
            <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{item.val}</p>
          </div>
        ))}
      </div>

      {/* ── Tabbed Workspace Navigation ── */}
      <div
        className="flex overflow-x-auto gap-0"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        {([
          { id: 'docs',      label: 'Generated Docs',     icon: <Cpu size={13} />,       count: docArtifacts.length },
          { id: 'tree',      label: 'File Explorer',       icon: <Folder size={13} />,    count: tree.length },
          { id: 'commits',   label: 'Commit History',      icon: <GitCommit size={13} />, count: commits.length },
          { id: 'pipeline',  label: 'Pipeline Runs',       icon: <Zap size={13} />,       count: pipelineRuns.length },
          { id: 'languages', label: 'Language Breakdown',  icon: <BarChart2 size={13} />, count: languages.length },
        ] as const).map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium whitespace-nowrap transition-all duration-150"
              style={{
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                background: 'transparent',
                marginBottom: '-1px',
              }}
              onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--text-secondary)' }}
              onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--text-muted)' }}
            >
              <span style={{ color: isActive ? 'var(--accent)' : 'inherit' }}>{tab.icon}</span>
              {tab.label}
              {tab.count > 0 && (
                <span
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                  style={{
                    background: isActive ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                    color: isActive ? 'var(--accent)' : 'var(--text-disabled)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Tab Contents ────────────────────────────────────────────── */}
      {loadingTab ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Loading…</p>
        </div>
      ) : activeTab === 'docs' ? (
        /* Docs tab */
        <div className="space-y-5">
          {/* Version Toolbar */}
          {docVersions.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[8px]"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Version:</span>
                <select
                  value={selectedVersionId ?? ''}
                  onChange={(e) => {
                    const verId = e.target.value
                    setSelectedVersionId(verId)
                    if (id && verId) {
                      setLoadingDocs(true)
                      api
                        .get<{ success: boolean; data: { version: DocVersionItem; documents: DocArtifactItem[] } }>(
                          `/repositories/${id}/docs/versions/${verId}`,
                        )
                        .then((res) => {
                          setDocArtifacts(res.data.data.documents ?? [])
                          if (res.data.data.documents?.length > 0) {
                            setSelectedArtifactId(res.data.data.documents[0].id)
                          }
                        })
                        .finally(() => setLoadingDocs(false))
                    }
                  }}
                  className="select text-xs"
                >
                  {docVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version_number}.0 · {v.commit_sha.slice(0, 7)} · {new Date(v.created_at || v.published_at).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => { void handleExportPdf() }}
                  className="btn btn-primary btn-sm"
                >
                  {exportingPdf ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />}
                  {exportingPdf ? 'Generating…' : 'Export PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => loadTabData('docs', true)}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>
          )}

          {loadingDocs ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Compiling documentation schemas…</p>
            </div>
          ) : docArtifacts.length === 0 ? (
            <div
              className="empty-state py-16 rounded-[8px]"
              style={{ border: '1px dashed var(--border)' }}
            >
              <div
                className="w-10 h-10 mx-auto mb-3 rounded-[8px] flex items-center justify-center"
                style={{ background: 'var(--accent-muted)', color: 'var(--accent)' }}
              >
                <Cpu size={18} />
              </div>
              <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>No Generated Documentation Yet</p>
              <p className="text-xs mb-4 max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
                Run the pipeline to trigger automated AST change analysis and multi-engine schema generation.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={isRunningAny}
                  onClick={() => { void handleTriggerPipeline() }}
                  className="btn btn-primary btn-sm"
                >
                  <Zap size={13} />
                  Run Pipeline
                </button>
                <button
                  type="button"
                  onClick={() => loadTabData('docs', true)}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw size={13} />
                  Refresh
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
              {/* Artifacts Sidebar */}
              <div className="lg:col-span-1 space-y-3">
                <div
                  className="rounded-[8px] overflow-hidden"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
                >
                  <div
                    className="flex items-center justify-between px-3 py-2.5"
                    style={{ borderBottom: '1px solid var(--border)' }}
                  >
                    <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Doc Artifacts</h3>
                    <span
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                      style={{ background: 'var(--accent-muted)', color: 'var(--accent)', border: '1px solid var(--border)' }}
                    >
                      {docArtifacts.length}
                    </span>
                  </div>

                  {/* Search */}
                  <div className="px-3 py-2" style={{ borderBottom: '1px solid var(--border)' }}>
                    <div className="relative">
                      <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-disabled)' }} />
                      <input
                        type="text"
                        placeholder="Filter artifacts…"
                        value={docsSearchQuery}
                        onChange={(e) => setDocsSearchQuery(e.target.value)}
                        className="input w-full pl-7 text-xs py-1.5"
                      />
                    </div>
                  </div>

                  <div className="max-h-[520px] overflow-y-auto divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
                    {docArtifacts
                      .filter((art) => {
                        if (!docsSearchQuery.trim()) return true
                        const q = docsSearchQuery.toLowerCase()
                        return (
                          art.title.toLowerCase().includes(q) ||
                          art.file_path.toLowerCase().includes(q) ||
                          art.doc_type.toLowerCase().includes(q)
                        )
                      })
                      .map((art) => {
                        const isSelected = selectedArtifactId === art.id
                        return (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => setSelectedArtifactId(art.id)}
                            className="w-full text-left px-3 py-2.5 transition-all duration-100"
                            style={{
                              background: isSelected ? 'var(--accent-muted)' : 'transparent',
                              borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
                            }}
                            onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = 'var(--bg-hover)' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent' }}
                          >
                            <div className="flex items-center gap-2 mb-0.5">
                              <span
                                className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-[3px]"
                                style={{ background: 'var(--bg-elevated)', color: 'var(--accent)', border: '1px solid var(--border)' }}
                              >
                                {art.doc_type}
                              </span>
                            </div>
                            <p className="text-xs font-medium truncate" style={{ color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                              {art.title || art.file_path}
                            </p>
                            <p className="text-[10px] font-mono truncate mt-0.5" style={{ color: 'var(--text-disabled)' }}>
                              {art.file_path}
                            </p>
                          </button>
                        )
                      })}
                  </div>
                </div>
              </div>

              {/* Artifact Viewer */}
              <div className="lg:col-span-3">
                {(() => {
                  const selectedDoc = docArtifacts.find((d) => d.id === selectedArtifactId) ?? docArtifacts[0]
                  if (!selectedDoc) return null
                  return (
                    <DocArtifactViewer
                      doc={selectedDoc}
                      exportingPdf={exportingPdf}
                      onExportPdf={() => { void handleExportPdf() }}
                      onCopy={() => {
                        void navigator.clipboard.writeText(selectedDoc.content).then(() =>
                          toast.success('Copied')
                        )
                      }}
                    />
                  )
                })()}
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'tree' ? (
        /* File Explorer */
        <div
          className="rounded-[8px] overflow-hidden"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          {/* Toolbar */}
          <div
            className="px-4 py-3 space-y-2"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search files (e.g. src/App.tsx)…"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                className="input pl-9 text-sm w-full"
              />
            </div>

            {/* Breadcrumb */}
            {!isSearching && (
              <div className="flex items-center gap-1 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                <button
                  type="button"
                  onClick={() => setCurrentDir('')}
                  className="font-semibold transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                >
                  root
                </button>
                {dirParts.map((part, index) => {
                  const fullPrefix = dirParts.slice(0, index + 1).join('/')
                  return (
                    <span key={fullPrefix} className="flex items-center gap-1">
                      <ChevronRight size={10} style={{ color: 'var(--text-disabled)' }} />
                      <button
                        type="button"
                        onClick={() => setCurrentDir(fullPrefix)}
                        className="transition-colors"
                        style={{ color: index === dirParts.length - 1 ? 'var(--accent)' : 'var(--text-secondary)', fontWeight: index === dirParts.length - 1 ? 600 : 400 }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = index === dirParts.length - 1 ? 'var(--accent)' : 'var(--text-secondary)')}
                      >
                        {part}
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
          </div>

          {currentDirectoryItems.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              {tree.length === 0 ? 'No files found.' : 'Directory is empty.'}
            </div>
          ) : (
            <div className="divide-y max-h-[520px] overflow-y-auto" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
              {!isSearching && currentDir && (
                <button
                  type="button"
                  onClick={navigateUp}
                  className="w-full py-2 px-4 flex items-center gap-2.5 text-xs transition-colors text-left"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <Folder size={13} style={{ color: 'var(--text-disabled)' }} />
                  <span className="font-mono">.. (Parent Directory)</span>
                </button>
              )}

              {currentDirectoryItems.map((item) => {
                const displayName = isSearching
                  ? item.path
                  : currentDir
                  ? item.path.slice(currentDir.length + 1)
                  : item.path

                return (
                  <div
                    key={item.path}
                    onClick={() => {
                      if (item.type === 'tree') setCurrentDir(item.path)
                      else setSelectedFilePath(item.path)
                    }}
                    className="py-2 px-4 flex items-center justify-between cursor-pointer transition-colors"
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {item.type === 'tree'
                        ? <Folder size={13} style={{ color: '#60A5FA', flexShrink: 0 }} />
                        : <FileCode2 size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                      <span
                        className="text-xs font-mono truncate"
                        style={{ color: item.type === 'tree' ? '#60A5FA' : 'var(--text-secondary)' }}
                      >
                        {displayName}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {item.type === 'blob' && item.size !== undefined && (
                        <span className="text-[11px] font-mono" style={{ color: 'var(--text-disabled)' }}>
                          {formatBytes(item.size)}
                        </span>
                      )}
                      <span className="text-[11px] font-mono" style={{ color: 'var(--text-disabled)' }}>
                        {item.sha.slice(0, 7)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'commits' ? (
        /* Commit History */
        <div
          className="rounded-[8px] overflow-hidden"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          {commits.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>No commit history recorded.</div>
          ) : (
            <div className="divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
              {commits.map((c) => (
                <div
                  key={c.sha}
                  className="flex items-start justify-between gap-4 px-4 py-3 transition-colors"
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {c.author?.avatar_url ? (
                      <img
                        src={c.author.avatar_url}
                        alt={c.commit.author.name}
                        className="w-7 h-7 rounded-full shrink-0"
                        style={{ border: '1px solid var(--border)' }}
                      />
                    ) : (
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
                        style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
                      >
                        {c.commit.author.name[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium line-clamp-1" style={{ color: 'var(--text-primary)' }}>
                        {c.commit.message}
                      </p>
                      <p className="text-[11px] mt-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{c.commit.author.name}</span>
                        {' · '}
                        {new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
                          Math.round((new Date(c.commit.author.date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
                          'day',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isRunningAny}
                      onClick={() => { void handleTriggerPipeline(c.sha) }}
                      className="btn btn-primary btn-sm"
                    >
                      {activeTriggerSha === c.sha ? <RefreshCw size={12} className="animate-spin" /> : <Zap size={12} />}
                      {activeTriggerSha === c.sha ? 'Building…' : 'Build Docs'}
                    </button>
                    <a
                      href={c.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm font-mono text-[11px]"
                    >
                      {c.sha.slice(0, 7)}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'pipeline' ? (
        /* Pipeline Runs */
        <div className="space-y-5">
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[8px]"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Pipeline Execution History</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Live BullMQ worker execution feeds and stage inspection.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isRunningAny || backfillingAll}
                onClick={async () => {
                  if (!id || commits.length === 0) { toast.error('Load commits first'); return }
                  setBackfillingAll(true)
                  let count = 0
                  for (const c of commits) {
                    try { await api.post(`/repositories/${id}/trigger-pipeline`, { commitSha: c.sha }); count++ } catch {}
                  }
                  toast.success(`Queued ${count} pipeline run${count !== 1 ? 's' : ''}`)
                  setBackfillingAll(false)
                  loadTabData('pipeline', true)
                }}
                className="btn btn-secondary btn-sm"
              >
                {backfillingAll ? <RefreshCw size={13} className="animate-spin" /> : <GitCommit size={13} />}
                {backfillingAll ? 'Queuing…' : 'Backfill Commits'}
              </button>
              <button
                type="button"
                disabled={isRunningAny}
                onClick={() => { void handleTriggerPipeline() }}
                className="btn btn-primary btn-sm"
              >
                {activeTriggerSha === 'header' ? <RefreshCw size={13} className="animate-spin" /> : <Zap size={13} />}
                {activeTriggerSha === 'header' ? 'Running…' : 'Run Pipeline'}
              </button>
              <button
                type="button"
                onClick={() => loadTabData('pipeline', true)}
                className="btn btn-secondary btn-sm"
              >
                <RefreshCw size={13} />
              </button>
            </div>
          </div>

          {loadingPipeline ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="var(--border-hover)" strokeWidth="2.5" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Loading pipeline history…</p>
            </div>
          ) : pipelineRuns.length === 0 ? (
            <div className="empty-state py-16 rounded-[8px]" style={{ border: '1px dashed var(--border)' }}>
              <div className="w-10 h-10 mx-auto mb-3 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--accent-muted)', color: 'var(--accent)' }}>
                <Zap size={18} />
              </div>
              <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>No Pipeline Runs Yet</p>
              <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Runs trigger on every GitHub push or via manual invocation.</p>
              <button type="button" disabled={isRunningAny} onClick={() => { void handleTriggerPipeline() }} className="btn btn-primary btn-sm">
                <Zap size={13} /> Trigger Now
              </button>
            </div>
          ) : (
            <>
              {/* Runs Table */}
              <div
                className="rounded-[8px] overflow-hidden"
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
              >
                <div className="overflow-x-auto">
                  <table className="data-table" aria-label="Pipeline run history">
                    <thead>
                      <tr>
                        <th>Commit</th>
                        <th>Branch</th>
                        <th>Status</th>
                        <th>Stage</th>
                        <th>Trigger</th>
                        <th>Duration</th>
                        <th className="text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pipelineRuns.map((run) => {
                        const isInspected = inspectedRun?.id === run.id
                        return (
                          <tr
                            key={run.id}
                            onClick={() => setInspectedRunId(run.id)}
                            className="cursor-pointer"
                            style={{ background: isInspected ? 'var(--bg-hover)' : 'transparent' }}
                          >
                            <td>
                              <span className="font-mono text-xs font-medium" style={{ color: 'var(--accent)' }}>
                                {run.commit_sha.slice(0, 7)}
                              </span>
                            </td>
                            <td>
                              <span className="text-xs font-mono px-1.5 py-0.5 rounded-[4px]" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                                {run.branch}
                              </span>
                            </td>
                            <td><StatusPill status={run.status} size="xs" /></td>
                            <td><span className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>{run.current_stage}</span></td>
                            <td>
                              <span className="text-[10px] px-1.5 py-0.5 rounded-[4px]" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                                {run.trigger_type}
                              </span>
                            </td>
                            <td><span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{run.duration_ms !== null ? `${(run.duration_ms / 1000).toFixed(1)}s` : '—'}</span></td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm text-xs"
                                style={{ color: isInspected ? 'var(--accent)' : 'var(--text-muted)' }}
                              >
                                {isInspected ? 'Inspecting' : 'Inspect'}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inspected Run Visualizer */}
              {inspectedRun && (
                <div className="pt-2">
                  <PipelineFlowGraph
                    runId={inspectedRun.id}
                    commitSha={inspectedRun.commit_sha}
                    branch={inspectedRun.branch}
                    currentStage={inspectedRun.current_stage}
                    status={inspectedRun.status}
                    errorMessage={inspectedRun.error_message}
                    durationMs={inspectedRun.duration_ms}
                    createdAt={inspectedRun.created_at}
                  />
                </div>
              )}
            </>
          )}
        </div>
      ) : activeTab === 'languages' ? (
        /* Language Breakdown */
        <div
          className="rounded-[8px] overflow-hidden"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          <div
            className="flex items-center justify-between px-5 py-4"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Language Composition</h2>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{(totalLangBytes / 1024).toFixed(0)} KB total</span>
          </div>

          <div className="p-5 space-y-5">
            {/* Stacked bar */}
            <div className="w-full h-2 rounded-full overflow-hidden flex" style={{ background: 'var(--bg-elevated)' }}>
              {languages.map((lang) => (
                <div
                  key={lang.name}
                  style={{ width: `${lang.percentage}%`, backgroundColor: getLangColor(lang.name) }}
                  title={`${lang.name}: ${lang.percentage}%`}
                  className="h-full transition-all duration-300"
                />
              ))}
            </div>

            {/* Breakdown List */}
            <div className="divide-y" style={{ '--tw-divide-color': 'var(--border-muted)' } as React.CSSProperties}>
              {languages.map((lang) => (
                <div key={lang.name} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getLangColor(lang.name) }}
                    />
                    <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{lang.name}</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{formatBytes(lang.bytes)}</span>
                    <span className="text-xs font-semibold font-mono w-12 text-right" style={{ color: 'var(--accent)' }}>
                      {lang.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Selected File Viewer Modal */}
      {selectedFilePath && (
        <FileViewerModal
          repoId={repo.id}
          filePath={selectedFilePath}
          onClose={() => setSelectedFilePath(null)}
        />
      )}
    </div>
  )
}
