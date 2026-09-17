import crypto from 'crypto'
import { config } from '../config'
import { logger } from '../logger'

/**
 * Verifies GitHub's X-Hub-Signature-256 HMAC header.
 *
 * The HMAC MUST be computed over the exact bytes GitHub sent. Callers should
 * pass `req.rawBody` (captured by the express.json `verify` hook). A parsed
 * object is accepted only as a last-resort fallback (used by unit tests);
 * JSON.stringify does not preserve whitespace or key order, so verification
 * against a re-serialised object is unreliable in production.
 *
 * SECURITY: Uses timing-safe comparison to prevent timing attacks.
 */
export function verifyGitHubSignature(payload: Buffer | string | object, signature: string): boolean {
  if (!config.github.webhookSecret || config.github.webhookSecret.length < 8) {
    return false
  }

  if (typeof signature !== 'string' || !signature.startsWith('sha256=')) {
    return false
  }

  let buf: Buffer
  if (Buffer.isBuffer(payload)) {
    buf = payload
  } else if (typeof payload === 'string') {
    buf = Buffer.from(payload, 'utf8')
  } else if (typeof payload === 'object' && payload !== null) {
    if (config.isProduction) {
      logger.warn('verifyGitHubSignature received a parsed object in production; rawBody is missing')
    }
    buf = Buffer.from(JSON.stringify(payload), 'utf8')
  } else {
    return false
  }

  const expected = `sha256=${crypto
    .createHmac('sha256', config.github.webhookSecret)
    .update(buf)
    .digest('hex')}`

  const expectedBuf = Buffer.from(expected, 'utf8')
  const signatureBuf = Buffer.from(signature, 'utf8')

  if (expectedBuf.length !== signatureBuf.length) {
    return false
  }

  try {
    return crypto.timingSafeEqual(expectedBuf, signatureBuf)
  } catch {
    return false
  }
}
