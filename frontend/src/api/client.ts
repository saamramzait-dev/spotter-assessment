import type { z } from 'zod'
import { apiErrorSchema } from '../schemas/api-error.ts'

const FALLBACK_MESSAGE = 'Something went wrong on our side. Please try again.'

/** GET and validate JSON. Every failure becomes an Error with a readable message. */
export function getJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  signal: AbortSignal,
): Promise<z.output<Schema>> {
  return requestJson(path, schema, { signal })
}

/** POST JSON and validate the reply. */
export function postJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  body: unknown,
): Promise<z.output<Schema>> {
  return requestJson(path, schema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function requestJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  options: RequestInit,
): Promise<z.output<Schema>> {
  let response: Response
  try {
    response = await fetch(path, options)
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new Error('Could not reach the server. Check your connection and try again.', {
      cause: error,
    })
  }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body)
    throw new Error(parsed.success ? parsed.data.error.message : FALLBACK_MESSAGE)
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new Error(FALLBACK_MESSAGE, { cause: parsed.error })
  return parsed.data
}
