import { runGitCommand } from './git.service'
import type { ChangeSet, ChangedFile } from '../pipeline/pipeline.types'
import { logger } from '../logger'

/**
 * Normalises a path emitted by `git diff --numstat` / `--name-status` to the
 * file's destination path.
 *
 * Git renders renames in two forms:
 *   - Brace-compressed: `src/{old.ts => new.ts}` or `{a => b}/file.ts`
 *   - Plain:            `old/path.ts => new/path.ts`
 *
 * Quoted paths (unusual characters) are unquoted as well.
 */
export function normalizeGitPath(rawPath: string): string {
  let p = rawPath.trim()
  if (p.length >= 2 && p.startsWith('"') && p.endsWith('"')) {
    p = p.slice(1, -1)
  }

  if (!p.includes('=>')) return p

  // Brace-compressed rename: keep the right-hand side of every {old => new} group.
  if (p.includes('{') && p.includes('}')) {
    p = p.replace(/\{([^{}]*?)\s*=>\s*([^{}]*?)\}/g, '$2')
    // An empty new segment (e.g. `src/{old => }/file.ts`) leaves a double slash.
    return p.replace(/\/{2,}/g, '/').replace(/^\//, '')
  }

  // Plain rename: destination is everything after the last arrow.
  const idx = p.lastIndexOf('=>')
  return p.slice(idx + 2).trim()
}

/**
 * Computes git diff between beforeSha and afterSha inside a repository workspace.
 *
 * CRITICAL RULE (§23 & §24):
 * - Uses Git as source of truth (deterministic)
 * - Returns exact ChangeSet shape with summary (added, modified, deleted) and files array.
 */
export async function generateChangeSet(
  workspaceDir: string,
  beforeSha: string,
  afterSha: string,
): Promise<ChangeSet> {
  // 1. Run git diff --name-status to determine file status (A, M, D, R, C)
  const nameStatusRes = await runGitCommand(
    ['diff', '--name-status', beforeSha, afterSha],
    workspaceDir,
  )

  // 2. Run git diff --numstat to determine line additions and deletions
  const numstatRes = await runGitCommand(
    ['diff', '--numstat', beforeSha, afterSha],
    workspaceDir,
  )

  const statusMap = new Map<string, 'added' | 'modified' | 'deleted'>()

  // Parse name-status lines:
  //   "M\tsrc/index.ts" | "A\tREADME.md" | "R100\told.ts\tnew.ts" | "C75\tsrc.ts\tcopy.ts"
  for (const line of nameStatusRes.stdout.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const parts = trimmed.split('\t')
    const statusCode = parts[0] ? parts[0][0] : ''
    // Renames/copies list old then new path; always key on the destination.
    const rawPath = parts.length > 2 ? parts[parts.length - 1] : parts[1]
    if (!rawPath) continue

    const filePath = normalizeGitPath(rawPath)

    let status: 'added' | 'modified' | 'deleted' = 'modified'
    if (statusCode === 'A' || statusCode === 'C') status = 'added'
    else if (statusCode === 'D') status = 'deleted'

    statusMap.set(filePath, status)
  }

  const files: ChangedFile[] = []
  let addedCount = 0
  let modifiedCount = 0
  let deletedCount = 0

  // Parse numstat lines:
  //   "10\t2\tsrc/index.ts" | "-\t-\tbinary.png" | "3\t1\tsrc/{old.ts => new.ts}"
  for (const line of numstatRes.stdout.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const parts = trimmed.split('\t')
    if (parts.length < 3) continue

    const rawAdditions = parts[0]
    const rawDeletions = parts[1]
    // Path may itself contain tabs when quoted; re-join the remainder.
    const filePath = normalizeGitPath(parts.slice(2).join('\t'))
    if (!filePath) continue

    const additions = rawAdditions === '-' ? 0 : parseInt(rawAdditions, 10) || 0
    const deletions = rawDeletions === '-' ? 0 : parseInt(rawDeletions, 10) || 0
    const status = statusMap.get(filePath) || 'modified'

    files.push({
      path: filePath,
      status,
      additions,
      deletions,
    })

    if (status === 'added') addedCount++
    else if (status === 'modified') modifiedCount++
    else if (status === 'deleted') deletedCount++
  }

  const changeset: ChangeSet = {
    beforeSha,
    afterSha,
    files,
    summary: {
      added: addedCount,
      modified: modifiedCount,
      deleted: deletedCount,
    },
  }

  logger.info(
    { beforeSha, afterSha, totalFiles: files.length, summary: changeset.summary },
    'Generated ChangeSet from git diff',
  )

  return changeset
}
