import type { AnyRoute } from '@tanstack/react-router'
import { createMemoryHistory } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client/query-client'
import { coreMenu } from '../../menu'
import { AppProviders } from '../app-providers'
import { createVersionWatch } from '../new-version/version-watch/version-watch'
import { watchedFetch } from '../new-version/watched-fetch/watched-fetch'
import { createAppRouter } from '../router/_shared/create-app-router'
import type { PageMeta } from '../router/_shared/page-meta'
import {
  manualTimers,
  memoryStorage,
  problem,
  recordingLocation,
} from '../testing/_shared/render-app'

export type { PageMeta }

export const HELP_LABEL = 'Ayuda sobre esta página (se abre en otra pestaña)'
export const COPY_LABEL = 'Copiar enlace'

// Signed in as ana@example.com, a member of Northwind, which has no other page than its home.
export function memberApi(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/api/me')
    return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
  if (pathname === '/api/companies')
    return Response.json({
      items: [
        {
          name: 'Northwind',
          slug: 'northwind',
          url: 'https://app.test/c/northwind/',
          role: 'owner',
        },
      ],
      total: 1,
    })
  if (pathname === '/api/t/northwind/')
    return Response.json({ name: 'Northwind Logistics', slug: 'northwind', role: 'owner' })

  return problem({ status: 404, code: 'companies.not_found' })
}

// The same app as renderApp, over a route tree made by the test (a page with tabs or its own help key
// does not exist in the real app yet).
export function renderRoutes({
  routeTree,
  path,
  helpPublished,
  answer = memberApi,
}: {
  routeTree: AnyRoute
  path: string
  helpPublished?: boolean
  answer?: (request: Request) => Response | Promise<Response>
}) {
  const timers = manualTimers().timers
  const versionWatch = createVersionWatch({ ownVersion: 'test', ownBuildDate: undefined, timers })
  const apiClient = createApiClient({
    baseUrl: 'https://app.test',
    clientVersion: 'test',
    fetch: watchedFetch(async (input, init) => answer(new Request(input, init)), versionWatch),
  })
  const queryClient = createQueryClient()
  const router = createAppRouter({
    routeTree,
    context: {
      queryClient,
      apiClient,
      versionWatch,
      menu: [coreMenu],
      newsPublished: true,
      legalPublished: [],
      browser: { location: recordingLocation().location, storage: memoryStorage() },
      ...(helpPublished !== undefined && { helpPublished }),
    },
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(<AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />)

  return { router }
}
