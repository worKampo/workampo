import {
  deployedSha,
  versionId,
} from '@workampo/core/api/_shared/client-version/cloudflare-version'
import { parsedEnv } from '@workampo/core/api/_shared/env'
import type { AppEnv } from '@workampo/core/api/_shared/http/app-env'
import { createApp } from '@workampo/core/api/_shared/http/create-app'
import { deleteExpiredCounters } from '@workampo/core/api/_shared/rate-limit/delete-expired-counters'

export const app = createApp()

// Deploy metadata comes from the raw bindings, so /health answers even when the configuration fails to parse.
app.get('/health', (c) =>
  c.json({
    status: 'ok',
    sha: deployedSha(c.env) ?? 'local',
    version: versionId(c.env),
    environment: c.env.ENVIRONMENT,
  }),
)

app.get('/__debug/error', parsedEnv, (c) => {
  if (c.var.env.ENABLE_DEBUG_ERROR !== 'true') return c.notFound()
  throw new Error('Debug error to verify error tracking')
})

export default {
  fetch: app.fetch,
  // The Worker's one daily cron (ADR-0048).
  // biome-ignore lint/complexity/useMaxParams: the signature is the Workers scheduled() contract.
  scheduled(_controller, env, ctx) {
    ctx.waitUntil(deleteExpiredCounters(env, new Date()))
  },
} satisfies ExportedHandler<AppEnv['Bindings']>
