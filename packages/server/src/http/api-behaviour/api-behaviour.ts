import type { API_ERROR_CODES } from '@workampo/protocol/api-errors'
import type { Context, MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { newErrorReference } from '../../crypto/error-reference/error-reference'
import type { AppEnv } from '../../env/env.app-env'
import { tagErrorReference } from '../../sentry-error-tracking'
import { problemJson } from '../problem-json/problem-json'
import { cfRayOf } from '../request-id/request-id'

// The platform's own codes stay checked at compile time, as when problemJson took ErrorCode.
type ApiErrorCode = (typeof API_ERROR_CODES)[number]

function apiProblem(problem: { code: ApiErrorCode; status: number; reference?: string }): Response {
  return problemJson(problem)
}

const MAX_BODY_BYTES = 100 * 1024

export const apiBodyLimit = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: () => apiProblem({ code: 'api.body_too_large', status: 413 }),
})

export const apiResponseHeaders: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next()

  c.header('Cache-Control', 'no-store')
  c.header('X-Content-Type-Options', 'nosniff')
}

export function apiNotFound<E extends AppEnv>(c: Context<E>): Response {
  const { pathname } = new URL(c.req.url)

  return pathname === '/api' || pathname.startsWith('/api/')
    ? apiProblem({ code: 'api.not_found', status: 404 })
    : c.text('404 Not Found', 404)
}

// An error with its stack and every cause under it: the database's failure usually comes wrapped.
function causeChain(error: Error): string {
  const lines: string[] = []
  const seen = new Set<unknown>()
  for (let next: unknown = error; next !== undefined && !seen.has(next); ) {
    seen.add(next)
    lines.push(next instanceof Error ? (next.stack ?? String(next)) : String(next))
    next = next instanceof Error ? next.cause : undefined
  }

  return lines.join('\ncaused by: ')
}

// Domain routers convert their own errors; this covers what Hono raises before them.
export function apiOnError<E extends AppEnv>(error: Error, c: Context<E>): Response {
  if (error instanceof HTTPException) {
    return error.status === 400 && error.message.startsWith('Malformed JSON')
      ? apiProblem({ code: 'api.malformed_json', status: 400 })
      : error.getResponse()
  }
  // The message may hold personal data: Sentry keeps it from c.error, the log only the reference.
  const reference = newErrorReference()
  c.set('errorReference', reference)
  tagErrorReference(reference)
  const company = (c.var as { company?: { tenantId: string } }).company
  const code: ApiErrorCode = 'api.unexpected'
  console.error(
    JSON.stringify({
      reference,
      cfRay: cfRayOf(c),
      code,
      companyId: company?.tenantId ?? null,
    }),
  )
  // Only on a developer's machine, where there is no Sentry and the data is made up.
  if (c.env?.ENVIRONMENT === 'local') console.error(`${reference}\n${causeChain(error)}`)
  const { pathname } = new URL(c.req.url)

  return pathname === '/api' || pathname.startsWith('/api/')
    ? apiProblem({ code, status: 500, reference })
    : c.text('Internal Server Error', 500)
}
