import { createRoot } from 'react-dom/client'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client/query-client'
import { watchSessionExpiry } from '#app/use-cases/_shared/session-expiry'
import type { LegalText } from '#domain/public-site/legal-texts'
import { AppProviders } from '../web/_shared/app-providers'
import { initI18n } from '../web/_shared/i18n/i18n'
import { preloadNewVersionNotices } from '../web/_shared/new-version/new-version-prompts/new-version-prompts'
import { createVersionWatch } from '../web/_shared/new-version/version-watch/version-watch'
import { watchedFetch } from '../web/_shared/new-version/watched-fetch/watched-fetch'
import { createAppRouter } from '../web/_shared/router/_shared/create-app-router'
import { boRouteTree } from './route-tree'

// As apps/web/src/main.tsx starts the app: the same pieces with the backoffice's pages.
export async function startBackoffice({
  root,
  version,
  buildDate,
  newsPublished,
  legalPublished,
}: {
  root: HTMLElement
  version: string
  buildDate: string | undefined
  newsPublished: boolean
  legalPublished: readonly LegalText[]
}) {
  await initI18n(navigator.languages)

  const queryClient = createQueryClient()
  const versionWatch = createVersionWatch({
    ownVersion: version,
    ownBuildDate: buildDate,
    timers: {
      setTimeout: (run, ms) => window.setTimeout(run, ms),
      clearTimeout: (handle) => window.clearTimeout(handle),
    },
  })
  const apiClient = createApiClient({
    baseUrl: window.location.origin,
    clientVersion: version,
    fetch: watchedFetch((input, init) => fetch(input, init), versionWatch),
  })
  const router = createAppRouter({
    routeTree: boRouteTree,
    context: {
      queryClient,
      apiClient,
      versionWatch,
      menu: [],
      newsPublished,
      legalPublished,
      browser: {
        location: window.location,
        // Read on each call: a blocked storage throws even on access, and the reload code catches it.
        storage: {
          getItem: (key) => window.sessionStorage.getItem(key),
          setItem: (key, value) => window.sessionStorage.setItem(key, value),
        },
      },
    },
  })
  watchSessionExpiry(queryClient, () => router.invalidate())

  createRoot(root).render(
    <AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />,
  )
  preloadNewVersionNotices()
}
