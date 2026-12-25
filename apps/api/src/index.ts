import {
  type AppEnv,
  consumeCopies,
  coreApi,
  deleteExpiredCounters,
  mountProviderPages,
  parseCoreEnv,
  purgeCreationRequests,
  reconcileCopies,
} from '@workampo/core/server'
import { resolveLanguage } from '@workampo/i18n/resolve-language'
import { deployedSha, versionId } from '@workampo/server/env/cloudflare-version'
import { parsedEnv } from '@workampo/server/env/env'
import { createApp } from '@workampo/server/http/create-app'

export const app = createApp({
  parseEnv: parseCoreEnv,
  routes: coreApi,
  pages: [mountProviderPages],
})

// worKampo's landing at `/`, in the browser's language (ADR-0047). Each language's own address, /es/,
// is a static file that never reaches the Worker.
app.get('/', async (c) => {
  const language = resolveLanguage(c.req.header('Accept-Language'))
  const page = await c.env.ASSETS.fetch(new Request(new URL(`/${language}/`, c.req.url), c.req.raw))
  const response = new Response(page.body, page)
  response.headers.append('Vary', 'Accept-Language')

  return response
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
    // Each task on its own, so one that fails never cuts the others short.
    ctx.waitUntil(deleteExpiredCounters(env, now))
    ctx.waitUntil(purgeCreationRequests(env, now))
    ctx.waitUntil(reconcileCopies(env, { now }))
  },
  // The copy queue and its dead-letter queue (ADR-0096).
  queue: (batch, env) => consumeCopies(batch, env),
} satisfies ExportedHandler<AppEnv['Bindings']>
