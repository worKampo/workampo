import type { Context } from 'hono'
import { newId } from '../../crypto/uuid/uuid'
import type { AppEnv } from '../../env/env.app-env'

// Cloudflare's ray id: hex, a dash and the colo. Anything else is dropped, so the header cannot inject fields.
const CF_RAY = /^[0-9a-f]{16}-[A-Z]{3}$/

export function cfRayOf(c: Context): string | null {
  const cfRay = c.req.header('cf-ray')

  return cfRay && CF_RAY.test(cfRay) ? cfRay : null
}

// The id that joins what one request wrote (ADR-0098): its ray id or, where none comes or it is not one, as in
// local, an id made once and kept for the rest of the request.
export function requestIdOf<E extends AppEnv>(c: Context<E>): string {
  const known = c.var.requestId
  if (known) return known

  const requestId = cfRayOf(c) ?? newId()
  c.set('requestId', requestId)

  return requestId
}
