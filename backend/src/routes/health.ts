import { Router, type Request, type Response } from 'express'
import Redis from 'ioredis'
import { config } from '../config'
import { getSupabaseClient } from '../db/supabaseClient'
import { getDocumentationPipelineQueue } from '../queue/queue.service'
import { logger } from '../logger'

export type ServiceState = 'ok' | 'degraded' | 'down' | 'unknown' | 'skipped'

export interface ServiceHealth {
  status: ServiceState
  latencyMs: number | null
  detail?: string
}

export interface HealthReport {
  status: 'ok' | 'degraded'
  uptime: number
  timestamp: string
  services: {
    redis: ServiceHealth
    supabase: ServiceHealth
    worker: ServiceHealth
  }
}

const PROBE_TIMEOUT_MS = 2500
const CACHE_TTL_MS = 5000

let cached: { at: number; report: HealthReport } | null = null

function withTimeout<T>(promise: PromiseLike<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err: unknown) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/**
 * Opens a short-lived, non-retrying Redis connection and PINGs it.
 * If Redis is reachable, also counts connected BullMQ workers.
 */
async function probeRedisAndWorker(): Promise<{ redis: ServiceHealth; worker: ServiceHealth }> {
  const started = Date.now()
  const client = new Redis(config.redis.url, {
    lazyConnect: true,
    connectTimeout: PROBE_TIMEOUT_MS,
    maxRetriesPerRequest: 0,
    enableOfflineQueue: false,
    retryStrategy: () => null,
  })
  client.on('error', () => {
    /* surfaced through the probe result */
  })

  try {
    await withTimeout(client.connect(), PROBE_TIMEOUT_MS, 'Redis connect')
    await withTimeout(client.ping(), PROBE_TIMEOUT_MS, 'Redis PING')
    const redis: ServiceHealth = { status: 'ok', latencyMs: Date.now() - started }

    let worker: ServiceHealth
    try {
      const workers = await withTimeout(
        getDocumentationPipelineQueue().getWorkers(),
        PROBE_TIMEOUT_MS,
        'BullMQ worker discovery',
      )
      worker =
        workers.length > 0
          ? {
              status: 'ok',
              latencyMs: null,
              detail: `${workers.length} worker${workers.length === 1 ? '' : 's'} connected`,
            }
          : {
              status: 'degraded',
              latencyMs: null,
              detail: 'No BullMQ worker connected; jobs fall back to in-process execution',
            }
    } catch (err) {
      worker = { status: 'unknown', latencyMs: null, detail: errorMessage(err) }
    }

    return { redis, worker }
  } catch (err) {
    return {
      redis: { status: 'down', latencyMs: null, detail: errorMessage(err) },
      worker: { status: 'unknown', latencyMs: null, detail: 'Redis unreachable' },
    }
  } finally {
    client.disconnect()
  }
}

/** Lightweight HEAD query against the users table. */
async function probeSupabase(): Promise<ServiceHealth> {
  const started = Date.now()
  try {
    const query = getSupabaseClient()
      .from('users')
      .select('id', { head: true, count: 'exact' })
      .limit(1)
    const { error } = await withTimeout(query, PROBE_TIMEOUT_MS, 'Supabase query')
    if (error) {
      return { status: 'down', latencyMs: Date.now() - started, detail: error.message }
    }
    return { status: 'ok', latencyMs: Date.now() - started }
  } catch (err) {
    return { status: 'down', latencyMs: null, detail: errorMessage(err) }
  }
}

export async function buildHealthReport(): Promise<HealthReport> {
  const now = Date.now()

  if (config.isTest) {
    const skipped: ServiceHealth = { status: 'skipped', latencyMs: null, detail: 'Probes disabled in test mode' }
    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date(now).toISOString(),
      services: { redis: skipped, supabase: skipped, worker: skipped },
    }
  }

  if (cached && now - cached.at < CACHE_TTL_MS) {
    return { ...cached.report, uptime: process.uptime(), timestamp: new Date(now).toISOString() }
  }

  const [redisAndWorker, supabase] = await Promise.all([probeRedisAndWorker(), probeSupabase()])

  const report: HealthReport = {
    status: redisAndWorker.redis.status === 'ok' && supabase.status === 'ok' ? 'ok' : 'degraded',
    uptime: process.uptime(),
    timestamp: new Date(now).toISOString(),
    services: {
      redis: redisAndWorker.redis,
      supabase,
      worker: redisAndWorker.worker,
    },
  }

  if (report.status !== 'ok') {
    logger.warn({ services: report.services }, 'Health check reported degraded services')
  }

  cached = { at: now, report }
  return report
}

/**
 * Health check router.
 *
 * @route GET /api/v1/health
 * @tag Health
 * @summary Returns server and dependency health status
 *
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     description: Actively probes Redis, Supabase and the BullMQ worker pool.
 *     responses:
 *       200:
 *         description: Health report (status may be ok or degraded)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [ok, degraded]
 *                     uptime:
 *                       type: number
 *                       example: 42.3
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                     services:
 *                       type: object
 */
export const healthRouter = Router()

healthRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  const report = await buildHealthReport()
  res.json({
    success: true,
    message: report.status === 'ok' ? 'Service is healthy.' : 'Service is degraded.',
    data: report,
  })
})
