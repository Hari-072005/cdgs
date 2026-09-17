import type { Job } from 'bullmq'
import { getSupabaseClient } from '../db/supabaseClient'
import { updateStageProgress, completePipelineRun, appendPipelineLog } from '../pipeline/pipeline.service'
import { checkoutRepository, cleanupWorkspace, getWorkspacePath } from '../git/git.service'
import { generateChangeSet } from '../git/diff.service'
import { generateAndPersistDocumentation } from '../docgen/docgen.service'
import { createNotification } from '../notifications/notifications.service'
import type { DocumentationPipelineJob, PipelineLogLevel, PipelineStage } from '../pipeline/pipeline.types'
import { logger } from '../logger'

/**
 * Core implementation for executing a DocumentationPipelineJob
 * (used by the BullMQ worker and the in-process fallback executor).
 *
 * Workflow:
 * 1. Validate payload & fetch repository token
 * 2. stage = clone   -> checkout repo into isolated workspace
 * 3. stage = diff    -> generate ChangeSet via git diff
 * 4. stage = docgen  -> build Universal Code Model
 * 5. stage = ai      -> AI synthesis + AI-enhanced generators (via docgen hooks)
 * 6. stage = publish -> persist versioned snapshot, complete run
 * 7. ALWAYS cleanup workspace in finally block
 *
 * Every step emits a timestamped log line that is streamed to the UI over SSE.
 */
export async function executePipelineJobDirectly(
  data: DocumentationPipelineJob,
  attemptsMade = 0,
): Promise<void> {
  const runId = data.pipelineRunId
  // Parent workspace container: /tmp/cdgs-pipeline/<runId>/
  const workspacePath = getWorkspacePath(runId)
  const repoLabel = `${data.owner}/${data.repo}`
  const shortSha = data.afterSha.slice(0, 7)

  let currentStage: PipelineStage = 'webhook'

  const log = (message: string, level: PipelineLogLevel = 'info'): Promise<void> =>
    appendPipelineLog({ runId, stage: currentStage, level, message })

  const setStage = async (stage: PipelineStage): Promise<void> => {
    currentStage = stage
    await updateStageProgress({
      runId,
      stage,
      status: 'running',
      retryCount: stage === 'clone' ? attemptsMade : undefined,
    })
  }

  logger.info(
    { pipelineRunId: runId, repo: repoLabel, attemptsMade },
    'Executing DocumentationPipelineJob',
  )

  try {
    const supabase = getSupabaseClient()

    await log(
      `Worker picked up job for ${repoLabel} | ${data.branch} @ ${shortSha}${attemptsMade > 0 ? ` | retry #${attemptsMade}` : ''}`,
    )

    // 1. Fetch encrypted GitHub access token from repository relation
    const { data: repoRecord, error: repoErr } = await supabase
      .from('repositories')
      .select('id, user_id, users(github_access_token_enc)')
      .eq('id', data.repositoryId)
      .single()

    if (repoErr || !repoRecord) {
      throw new Error(`Repository ${data.repositoryId} not found in database.`)
    }

    const encryptedToken = (repoRecord as any).users?.github_access_token_enc || null
    await log(encryptedToken ? 'Repository credentials resolved' : 'No stored token; cloning as public repository')

    // 2. Stage: clone
    await setStage('clone')
    await log(`Cloning ${repoLabel} into isolated workspace`)

    const checkoutResult = await checkoutRepository(
      {
        pipelineRunId: runId,
        owner: data.owner,
        repo: data.repo,
        branch: data.branch,
        beforeSha: data.beforeSha,
        afterSha: data.afterSha,
        encryptedToken,
      },
      120000, // 2 minute clone timeout
    )

    await log(
      `Checkout complete | HEAD ${checkoutResult.afterSha.slice(0, 7)} | base ${checkoutResult.beforeSha.slice(0, 7)}`,
      'success',
    )

    // 3. Stage: diff
    await setStage('diff')
    await log('Computing ChangeSet from git diff (name-status + numstat)')

    const changeset = await generateChangeSet(
      checkoutResult.workspaceDir,
      checkoutResult.beforeSha,
      checkoutResult.afterSha,
    )

    await log(
      `ChangeSet ready | ${changeset.files.length} files | +${changeset.summary.added} added, ~${changeset.summary.modified} modified, -${changeset.summary.deleted} deleted`,
      'success',
    )

    // 4-6. Stages: docgen -> ai -> publish (ai/publish transitions come from docgen hooks)
    await setStage('docgen')
    await log('Analyzing workspace and building Universal Code Model')

    const result = await generateAndPersistDocumentation(
      data.repositoryId,
      repoLabel,
      runId,
      data.afterSha,
      checkoutResult.workspaceDir,
      changeset,
      {
        onStage: setStage,
        log: (message, level) => log(message, level),
      },
    )

    await log(
      `Documentation v${result.versionNumber} published | ${result.documents.length} artifacts | ${result.totalTokens} tokens`,
      'success',
    )

    await completePipelineRun({
      runId,
      status: 'success',
      changeset,
    })

    // Notify user: pipeline success + docs generated
    const userId = data.triggeredBy ?? repoRecord.user_id
    void createNotification({
      userId,
      repositoryId: data.repositoryId,
      pipelineRunId: runId,
      type: 'pipeline_success',
      title: `Pipeline succeeded — ${repoLabel}`,
      body: `Change detection & documentation pipeline for commit ${shortSha} on \`${data.branch}\` completed successfully.`,
      commitSha: data.afterSha,
      branch: data.branch,
    })
    void createNotification({
      userId,
      repositoryId: data.repositoryId,
      pipelineRunId: runId,
      type: 'docs_generated',
      title: `Docs generated — ${repoLabel}`,
      body: `New documentation artifacts were generated for commit ${shortSha}. Open the Generated Docs tab to view them.`,
      commitSha: data.afterSha,
      branch: data.branch,
    })

    logger.info(
      { pipelineRunId: runId, filesChanged: changeset.files.length },
      'Pipeline run & documentation generation completed successfully',
    )
  } catch (err: any) {
    const errorMessage = err.message || 'Worker pipeline job execution failed'
    logger.error({ pipelineRunId: runId, err: errorMessage }, 'Pipeline run failed')

    await log(`Pipeline failed at stage '${currentStage}': ${errorMessage}`, 'error').catch(() => {})

    // Report failure to pipeline service (best-effort, do not throw)
    await completePipelineRun({
      runId,
      status: 'failed',
      errorMessage,
    }).catch(() => {})

    // Notify user: pipeline failed — use data.triggeredBy from job payload
    const failedUserId = data.triggeredBy
    if (failedUserId) {
      void createNotification({
        userId: failedUserId,
        repositoryId: data.repositoryId,
        pipelineRunId: runId,
        type: 'pipeline_failed',
        title: `Pipeline failed — ${repoLabel}`,
        body: `Pipeline for commit ${shortSha} on \`${data.branch}\` failed: ${errorMessage.slice(0, 120)}`,
        commitSha: data.afterSha,
        branch: data.branch,
      })
    }

    throw err
  } finally {
    // ALWAYS cleanup workspace directory (§16)
    await cleanupWorkspace(workspacePath).catch(() => {})
  }
}

/**
 * Processes a DocumentationPipelineJob in the BullMQ worker.
 */
export async function processPipelineJob(job: Job<DocumentationPipelineJob>): Promise<void> {
  return executePipelineJobDirectly(job.data, job.attemptsMade)
}
