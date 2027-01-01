import { type BoEnv, boApi, parseBoEnv } from '@workampo/core/server'
import { deployedSha, versionId } from '@workampo/server/env/cloudflare-version'
import { createApp } from '@workampo/server/http/create-app'

// The app's address: fixed by us, never taken from the request.
type Bindings = BoEnv['Bindings'] & { APP_BASE_URL: string }

const app = createApp({ parseEnv: parseBoEnv, routes: boApi, pages: [] })

// As the app's: from the raw bindings, so it answers even when the configuration fails to parse.
app.get('/health', (c) =>
  c.json({
    status: 'ok',
    sha: deployedSha(c.env) ?? 'local',
    version: versionId(c.env),
    environment: c.env.ENVIRONMENT,
  }),
)

// The help and the legal texts are only in the app's web; the links of the shared menus lead to them from here.
for (const path of ['/docs', '/docs/*', '/legal/*'])
  app.get(path, (c) => {
    const { pathname, search } = new URL(c.req.url)
    const target = new URL((c.env as Bindings).APP_BASE_URL)
    target.pathname = pathname
    target.search = search

    return c.redirect(target.href)
  })

export default { fetch: app.fetch } satisfies ExportedHandler<Bindings>
