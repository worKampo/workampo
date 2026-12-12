import {
  deployedSha,
  versionId,
} from '@workampo/core/server/use-cases/_shared/client-version/cloudflare-version'
import { parsedEnv } from '@workampo/core/server/use-cases/_shared/env'
import { createApp } from '@workampo/core/server/use-cases/_shared/http/create-app'
import { mountProviderPages } from '@workampo/core/server/use-cases/_shared/identity/provider-registry'
import { deleteExpiredCounters } from '@workampo/core/server/use-cases/_shared/rate-limit/delete-expired-counters'
import { purgeCreationRequests } from '@workampo/core/server/use-cases/companies/creation/purge-creation-requests/purge-creation-requests.logic'
import { coreApi } from '@workampo/core/server/use-cases/contract'
import { type AppEnv, parseCoreEnv } from '@workampo/core/server/use-cases/env'

export const app = createApp({
  parseEnv: parseCoreEnv,
  routes: coreApi,
  pages: [mountProviderPages],
})

// Deploy metadata comes from the raw bindings, so /health answers even when the configuration fails to parse.
app.get('/health', (c) =>
  c.json({
    status: 'ok',
    sha: deployedSha(c.env) ?? 'local',
    version: versionId(c.env),
    environment: c.env.ENVIRONMENT,
  }),
)

app.get('/__debug/error', parsedEnv(parseCoreEnv), (c) => {
  if (c.var.env.ENABLE_DEBUG_ERROR !== 'true') return c.notFound()
  throw new Error('Debug error to verify error tracking')
})

export default {
  fetch: app.fetch,
  // The Worker's one daily cron (ADR-0048).
  // biome-ignore lint/complexity/useMaxParams: the signature is the Workers scheduled() contract.
  scheduled(_controller, env, ctx) {
    const now = new Date()
    ctx.waitUntil(Promise.all([deleteExpiredCounters(env, now), purgeCreationRequests(env, now)]))
  },
} satisfies ExportedHandler<AppEnv['Bindings']>
