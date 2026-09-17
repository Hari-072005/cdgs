import { EventEmitter } from 'events'
import { randomUUID } from 'crypto'
import Redis from 'ioredis'
import { config } from '../config'
import { logger } from '../logger'
import type { PipelineEvent } from './pipeline.types'

/**
 * Pipeline Event Bus
 *
 * Broadcasts stage transitions, log lines and completion events for a run.
 * Events are always emitted on an in-process EventEmitter (covers the
 * in-process fallback executor) AND published to Redis pub/sub so the API
 * process can relay events produced by the separate BullMQ worker process.
 *
 * Subscribers deduplicate by event id, so receiving the same event from both
 * transports is harmless.
 */

const CHANNEL_PREFIX = 'cdgs:pipeline:events:'
const MAX_SEEN_IDS = 500

const localBus = new EventEmitter()
localBus.setMaxListeners(0)

let publisher: Redis | null = null
let subscriber: Redis | null = null

function createPubSubClient(role: 'publisher' | 'subscriber'): Redis | null {
  if (config.isTest) return null

  const client = new Redis(config.redis.url, {
    lazyConnect: true,
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
    // Subscribers queue SUBSCRIBE until connected; publishers drop instead of buffering.
    enableOfflineQueue: role === 'subscriber',
    retryStrategy: (times) => (times > 5 ? null : Math.min(times * 1000, 5000)),
  })

  client.on('error', (err) => {
    logger.debug({ err: err.message, role }, 'Pipeline event bus Redis error; in-process bus remains active')
  })

  client.connect().catch(() => {
    /* handled by error listener */
  })

  return client
}

function getPublisher(): Redis | null {
  if (!publisher) publisher = createPubSubClient('publisher')
  return publisher
}

function getSubscriber(): Redis | null {
  if (!subscriber) subscriber = createPubSubClient('subscriber')
  return subscriber
}

type PublishInput = Omit<PipelineEvent, 'id' | 'timestamp'> & Partial<Pick<PipelineEvent, 'id' | 'timestamp'>>

/**
 * Emits a pipeline event locally and to Redis. Never throws.
 */
export async function publishPipelineEvent(input: PublishInput): Promise<PipelineEvent> {
  const event: PipelineEvent = {
    ...input,
    id: input.id ?? randomUUID(),
    timestamp: input.timestamp ?? new Date().toISOString(),
  }

  localBus.emit(event.runId, event)

  const pub = getPublisher()
  if (pub && pub.status === 'ready') {
    try {
      await pub.publish(CHANNEL_PREFIX + event.runId, JSON.stringify(event))
    } catch (err) {
      logger.debug({ err, runId: event.runId }, 'Failed to publish pipeline event to Redis')
    }
  }

  return event
}

/**
 * Subscribes to events for a single run. Returns an unsubscribe function.
 */
export function subscribePipelineEvents(
  runId: string,
  handler: (event: PipelineEvent) => void,
): () => void {
  const seen = new Set<string>()

  const deliver = (event: PipelineEvent) => {
    if (seen.has(event.id)) return
    seen.add(event.id)
    if (seen.size > MAX_SEEN_IDS) {
      const oldest = seen.values().next().value
      if (oldest) seen.delete(oldest)
    }
    handler(event)
  }

  localBus.on(runId, deliver)

  const channel = CHANNEL_PREFIX + runId
  const sub = getSubscriber()
  const onMessage = (incomingChannel: string, raw: string) => {
    if (incomingChannel !== channel) return
    try {
      deliver(JSON.parse(raw) as PipelineEvent)
    } catch {
      /* ignore malformed payloads */
    }
  }

  if (sub) {
    sub.on('message', onMessage)
    sub.subscribe(channel).catch(() => {
      /* Redis unavailable; local bus still delivers in-process events */
    })
  }

  return () => {
    localBus.off(runId, deliver)
    if (sub) {
      sub.off('message', onMessage)
      sub.unsubscribe(channel).catch(() => {})
    }
  }
}

/** Gracefully closes pub/sub connections (shutdown / tests). */
export async function closePipelineEventBus(): Promise<void> {
  const clients = [publisher, subscriber].filter((c): c is Redis => c !== null)
  publisher = null
  subscriber = null
  await Promise.all(clients.map((c) => c.quit().catch(() => c.disconnect())))
}
