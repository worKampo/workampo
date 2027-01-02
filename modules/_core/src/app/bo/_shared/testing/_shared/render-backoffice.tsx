import { createMemoryHistory } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client/query-client'
import { watchSessionExpiry } from '#app/use-cases/_shared/session-expiry'
import { LEGAL_TEXTS } from '#domain/public-site/legal-texts'
import { AppProviders } from '../../../../web/_shared/app-providers'
import { createVersionWatch } from '../../../../web/_shared/new-version/version-watch/version-watch'
import { createAppRouter } from '../../../../web/_shared/router/_shared/create-app-router'
import { boRouteTree } from '../../../route-tree'

// jsdom has no modal <dialog>: as in renderApp, these only toggle `open`.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute('open')
}

// Nor does jsdom have a screen to measure: as in renderApp, its matchMedia would answer for one 1024 px wide.
Reflect.deleteProperty(window, 'matchMedia')

// The whole backoffice at `path`, as start-backoffice.tsx mounts it, with the API answered by `answer`. Its own and
// not the app's renderApp, which brings the app's pages.
export function renderBackoffice({
  path,
  answer,
}: {
  path: string
  answer: (request: Request) => Response | Promise<Response>
}) {
  const queryClient = createQueryClient()
  const apiClient = createApiClient({
    baseUrl: 'https://bo.test',
    clientVersion: 'test',
    fetch: async (input, init) => answer(new Request(input, init)),
  })
  const router = createAppRouter({
    routeTree: boRouteTree,
    context: {
      queryClient,
      apiClient,
      versionWatch: createVersionWatch({
        ownVersion: 'test',
        ownBuildDate: undefined,
        timers: { setTimeout: () => 0, clearTimeout: () => {} },
      }),
      menu: [],
      browser: {
        location: { origin: window.location.origin, assign: () => {}, reload: () => {} },
        storage: { getItem: () => null, setItem: () => {} },
      },
      newsPublished: true,
      legalPublished: LEGAL_TEXTS,
    },
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  watchSessionExpiry(queryClient, () => router.invalidate())
  render(<AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />)

  return { router, queryClient }
}
