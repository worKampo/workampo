import { getIsolationScope, sentry } from '@sentry/hono/cloudflare'
import type { Hono } from 'hono'
import { withoutLinks } from './_shared/without-links/without-links'
import type { AppEnv } from './env/env.app-env'
import { deployedSha } from './env/env.cloudflare-version'

// Without SENTRY_DSN (local, tests) the SDK sends nothing.
export function errorTracking<E extends AppEnv>(app: Hono<E>) {
  return sentry(app, (env) => ({
    dsn: env.SENTRY_DSN,
    environment: env.ENVIRONMENT,
    release: deployedSha(env),
    // The client lives as long as the isolate: deduplication would drop a repeated failure, and its
    // error reference would then have no event to find (#93).
    enableDedupe: false,
    // The SDK keeps the path of the request, and the one of an invitation is the way into a company (#412).
    beforeSend: ({ sdkProcessingMetadata, ...event }) => ({
      ...withoutLinks(event),
      ...(sdkProcessingMetadata && { sdkProcessingMetadata }),
    }),
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      databaseQueryData: false,
    },
  }))
}

// The middleware captures c.error after the handler, so a tag set in onError reaches the event.
export function tagErrorReference(reference: string) {
  getIsolationScope().setTag('reference', reference)
}

// Callers pass only a value that passed isClientVersion, so the tag never carries free text.
export function tagClientVersion(version: string) {
  getIsolationScope().setTag('clientVersion', version)
}
