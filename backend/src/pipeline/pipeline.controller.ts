import { type Request, type Response, type NextFunction } from 'express'
import { validate } from '../middleware/validate'
import {
  listPipelineRunsQuerySchema,
  pipelineRunIdParamSchema,
  createPipelineRunBodySchema,
  updateStageBodySchema,
  completeRunBodySchema,
} from './pipeline.schema'
import {
  listPipelineRuns,
  getPipelineRunById,
  createPipelineRun,
  updateStageProgress,
  completePipelineRun,
} from './pipeline.service'
import { subscribePipelineEvents } from './pipeline.events'
import type { PipelineEvent } from './pipeline.types'
import { logger } from '../logger'

// ── Validation middleware instances ────────────────────────────────────────

export const validateListQuery = validate({ query: listPipelineRunsQuerySchema })
export const validateRunIdParam = validate({ params: pipelineRunIdParamSchema })
export const validateCreateBody = validate({ body: createPipelineRunBodySchema })
export const validateUpdateStageBody = validate({ body: updateStageBodySchema })
export const validateCompleteBody = validate({ body: completeRunBodySchema })

const SSE_HEARTBEAT_MS = 15000
const TERMINAL_STATUSES = new Set(['success', 'failed'])

// ── Controllers ────────────────────────────────────────────────────────────

/**
 * GET /api/v1/pipeline-runs
 * List pipeline runs for the authenticated user's repositories.
 */
export async function listPipelineRunsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { repositoryId, status, limit, offset } = req.query as any
    const result = await listPipelineRuns(req.user!.id, {
      repositoryId,
      status,
      limit: Number(limit ?? 20),
      offset: Number(offset ?? 0),
    })

    res.json({
      success: true,
      message: 'Pipeline runs retrieved.',
      data: result,
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/v1/pipeline-runs/:id
 * Get pipeline run details by ID (enforces ownership).
 */
export async function getPipelineRunByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await getPipelineRunById(req.user!.id, req.params.id)

    res.json({
      success: true,
      message: 'Pipeline run retrieved.',
      data: result,
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/v1/pipeline-runs/:id/stream
 * Server-Sent Events stream of live pipeline telemetry.
 *
 * Events:
 *   snapshot  -> { run, stageLogs }   (sent once on connect)
 *   stage     -> PipelineEvent        (stage transition)
 *   log       -> PipelineEvent        (worker log line)
 *   complete  -> PipelineEvent        (terminal; stream closes afterwards)
 */
export async function streamPipelineRunHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const runId = req.params.id

  let snapshot: Awaited<ReturnType<typeof getPipelineRunById>>
  try {
    snapshot = await getPipelineRunById(req.user!.id, runId)
  } catch (err) {
    next(err)
    return
  }

  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no') // disable nginx buffering
  res.flushHeaders()

  let closed = false
  let heartbeat: NodeJS.Timeout | null = null
  let unsubscribe: () => void = () => {}

  const send = (event: string, payload: unknown): void => {
    if (closed) return
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
  }

  const close = (): void => {
    if (closed) return
    closed = true
    if (heartbeat) clearInterval(heartbeat)
    unsubscribe()
    res.end()
  }

  req.on('close', close)

  send('snapshot', { run: snapshot.run, stageLogs: snapshot.stageLogs })

  // Already finished: emit a synthetic terminal event and close.
  if (TERMINAL_STATUSES.has(snapshot.run.status)) {
    const terminal: PipelineEvent = {
      id: `snapshot-${runId}`,
      runId,
      type: 'complete',
      stage: snapshot.run.current_stage,
      status: snapshot.run.status,
      level: snapshot.run.status === 'success' ? 'success' : 'error',
      message:
        snapshot.run.status === 'success'
          ? 'Pipeline completed successfully'
          : `Pipeline failed: ${snapshot.run.error_message ?? 'Unknown error'}`,
      timestamp: snapshot.run.finished_at ?? new Date().toISOString(),
      durationMs: snapshot.run.duration_ms,
    }
    send('complete', terminal)
    close()
    return
  }

  unsubscribe = subscribePipelineEvents(runId, (event) => {
    send(event.type, event)
    if (event.type === 'complete') close()
  })

  heartbeat = setInterval(() => {
    if (!closed) res.write(': heartbeat\n\n')
  }, SSE_HEARTBEAT_MS)

  logger.debug({ runId, userId: req.user!.id }, 'SSE pipeline stream opened')
}

/**
 * POST /api/v1/pipeline-runs/create
 * Internal service endpoint for creating a pipeline run (used by the webhook handler).
 */
export async function createPipelineRunHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const run = await createPipelineRun({
      repositoryId: req.body.repositoryId,
      commitSha: req.body.commitSha,
      beforeSha: req.body.beforeSha,
      branch: req.body.branch,
      triggeredBy: req.user?.id,
      triggerType: req.body.triggerType,
    })

    res.status(201).json({
      success: true,
      message: 'Pipeline run created.',
      data: { run },
    })
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/v1/pipeline-runs/stage
 * Internal service endpoint for updating stage progress (used by the worker).
 */
export async function updateStageHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const run = await updateStageProgress({
      runId: req.body.runId,
      stage: req.body.stage,
      status: req.body.status,
      errorMessage: req.body.errorMessage,
      retryCount: req.body.retryCount,
    })

    res.json({
      success: true,
      message: 'Stage progress updated.',
      data: { run },
    })
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/v1/pipeline-runs/complete
 * Internal service endpoint for completing a pipeline run and saving ChangeSet (used by the worker).
 */
export async function completeRunHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const run = await completePipelineRun({
      runId: req.body.runId,
      status: req.body.status,
      errorMessage: req.body.errorMessage,
      changeset: req.body.changeset,
    })

    res.json({
      success: true,
      message: 'Pipeline run completed.',
      data: { run },
    })
  } catch (err) {
    next(err)
  }
}
