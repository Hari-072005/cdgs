import OpenAI from 'openai'
import axios from 'axios'
import crypto from 'crypto'
import { config } from '../../config'
import { logger } from '../../logger'

let openaiInstance: OpenAI | null = null

export function getOpenAIClient(): OpenAI | null {
  // Hard guarantee: unit tests never create a live client, regardless of .env.
  if (config.isTest) {
    return null
  }

  const apiKey = config.ai.openaiApiKey
  if (!apiKey || apiKey.length < 10 || apiKey.includes('placeholder')) {
    return null
  }
  if (!openaiInstance) {
    openaiInstance = new OpenAI({ apiKey })
  }
  return openaiInstance
}

function isAnthropicConfigured(): boolean {
  if (config.isTest) return false
  const key = config.ai.anthropicApiKey
  return !!key && key.length > 10 && !key.includes('placeholder')
}

export function isAIConfigured(): boolean {
  return getOpenAIClient() !== null || isAnthropicConfigured()
}

/** Detects OpenAI credit / quota errors so we can fall through to Anthropic. */
function isOpenAIQuotaError(err: any): boolean {
  const code = err?.error?.code ?? err?.code ?? ''
  const status = err?.status ?? err?.response?.status ?? 0
  return (
    code === 'credit_balance_exhausted' ||
    code === 'insufficient_quota' ||
    status === 429
  )
}

// In-memory cache for AI responses based on input prompt hash
const aiCache = new Map<string, { data: any; model: string; tokens: number; timestamp: number }>()

export function computeCacheKey(prefix: string, payload: any): string {
  const hash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')
  return `${prefix}:${hash}`
}

export interface AIResponse<T> {
  data: T | null
  modelUsed: string
  tokensUsed: number
  cached: boolean
}

/**
 * Calls the Anthropic Messages API via REST (no SDK needed — axios is already installed).
 * Returns null on any error so callers fall through to the deterministic engine.
 */
async function callAnthropicStructured<T>(
  systemPrompt: string,
  userPrompt: string,
): Promise<AIResponse<T> | null> {
  const apiKey = config.ai.anthropicApiKey
  if (!apiKey) return null

  const model = 'claude-sonnet-4-6'
  const strictSystem = `${systemPrompt}

STRICT ANTI-HALLUCINATION RULES:
1. You are an expert technical documentation assistant.
2. Rely ONLY on the facts provided in the prompt derived from static analysis of the repository.
3. If information for a field is not present, set it to "Not available from repository analysis." or an empty array.
4. NEVER invent APIs, endpoints, functions, classes, tables, env vars, commands, or dependencies.
5. Return strictly a valid JSON object — no markdown fences, no commentary.`

  try {
    const response = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model,
        max_tokens: 2500,
        system: strictSystem,
        messages: [{ role: 'user', content: userPrompt }],
      },
      {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        timeout: 60000,
      },
    )

    const rawContent: string = response.data?.content?.[0]?.text ?? '{}'
    // Strip any accidental markdown fences
    const jsonStr = rawContent
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()
    const parsedData = JSON.parse(jsonStr) as T
    const tokens =
      (response.data?.usage?.input_tokens ?? 0) +
      (response.data?.usage?.output_tokens ?? 0)

    logger.info({ model }, 'Anthropic API call succeeded')
    return { data: parsedData, modelUsed: model, tokensUsed: tokens, cached: false }
  } catch (err) {
    logger.warn({ err }, 'Anthropic API call failed; falling back to deterministic engine')
    return null
  }
}

/**
 * Call OpenAI Chat Completions returning structured JSON.
 * Falls back to Anthropic on quota/credit errors, then to the deterministic engine.
 * Operates with strict anti-hallucination system prompt.
 */
export async function callOpenAIStructured<T>(
  systemPrompt: string,
  userPrompt: string,
  cacheKey?: string,
): Promise<AIResponse<T>> {
  const model = config.ai.openaiModel || 'gpt-4o'

  if (cacheKey && aiCache.has(cacheKey)) {
    const cachedItem = aiCache.get(cacheKey)!
    logger.debug({ cacheKey }, 'Reusing cached AI semantic explanation')
    return {
      data: cachedItem.data as T,
      modelUsed: cachedItem.model,
      tokensUsed: 0,
      cached: true,
    }
  }

  const client = getOpenAIClient()
  if (client) {
    const strictSystemPrompt = `${systemPrompt}

STRICT ANTI-HALLUCINATION RULES:
1. You are an expert technical documentation assistant.
2. Rely ONLY on the facts provided in the prompt derived from static analysis of the repository.
3. If information for a field or detail is not explicitly clear or present in the facts provided, set the field value to "Not available from repository analysis." or an empty array as appropriate.
4. NEVER invent APIs, endpoints, status codes, functions, classes, database tables, environment variables, commands, or dependencies.
5. Return strictly a valid JSON object.`

    try {
      const response = await client.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: strictSystemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 2500,
      })

      const rawContent = response.choices[0]?.message?.content || '{}'
      const tokens = response.usage?.total_tokens || 0
      const parsedData = JSON.parse(rawContent) as T

      if (cacheKey) {
        aiCache.set(cacheKey, { data: parsedData, model, tokens, timestamp: Date.now() })
      }

      return { data: parsedData, modelUsed: model, tokensUsed: tokens, cached: false }
    } catch (err: any) {
      if (isOpenAIQuotaError(err)) {
        logger.warn('OpenAI credit balance exhausted — switching to Anthropic')
      } else {
        logger.warn({ err }, 'OpenAI API call failed — trying Anthropic')
      }
      // Fall through to Anthropic
    }
  }

  // --- Anthropic fallback ---
  if (isAnthropicConfigured()) {
    const result = await callAnthropicStructured<T>(systemPrompt, userPrompt)
    if (result?.data) {
      if (cacheKey) {
        aiCache.set(cacheKey, {
          data: result.data,
          model: result.modelUsed,
          tokens: result.tokensUsed,
          timestamp: Date.now(),
        })
      }
      return result
    }
  }

  // --- Final deterministic fallback ---
  logger.info('All AI providers unavailable; using deterministic engine')
  return { data: null, modelUsed: 'deterministic-ast-engine', tokensUsed: 0, cached: false }
}
