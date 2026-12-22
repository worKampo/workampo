import type { API_ERROR_CODES } from '@workampo/protocol/api-errors'
import type { Context, MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { newErrorReference } from '../../crypto/error-reference/error-reference'
import type { AppEnv } from '../../env/env.app-env'
import { tagErrorReference } from '../../sentry-error-tracking'
import { problemJson } from '../problem-json/problem-json'

// The platform's own codes stay checked at compile time, as when problemJson took ErrorCode.
type ApiErrorCode = (typeof API_ERROR_CODES)[number]

function apiProblem(problem: { code: ApiErrorCode; status: number; reference?: string }): Response {
  return problemJson(problem)
}

const MAX_BODY_BYTES = 100 * 1024
// Cloudflare's ray id: hex, a dash and the colo; anything else is not logged, so the header cannot inject fields.
const CF_RAY = /^[0-9a-f]{16}-[A-Z]{3}$/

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
  const cfRay = c.req.header('cf-ray')
  const company = (c.var as { company?: { tenantId: string } }).company
  const code: ApiErrorCode = 'api.unexpected'
  console.error(
    JSON.stringify({
      reference,
      cfRay: cfRay && CF_RAY.test(cfRay) ? cfRay : null,
      code,
      companyId: company?.tenantId ?? null,
    }),
  )
  const { pathname } = new URL(c.req.url)

  return pathname === '/api' || pathname.startsWith('/api/')
    ? apiProblem({ code, status: 500, reference })
    : c.text('Internal Server Error', 500)
}
