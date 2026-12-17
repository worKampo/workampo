import type { AnyRoute } from '@tanstack/react-router'
import { createMemoryHistory } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client'
import { coreMenu } from '../../menu'
import { createVersionWatch } from '../new-version/version-watch'
import { watchedFetch } from '../new-version/watched-fetch'
import { AppProviders } from '../providers/app-providers'
import { createAppRouter } from '../router/create-app-router'
import { manualTimers, memoryStorage, problem, recordingLocation } from '../testing/render-app'

// Ticket #359. The modules of the ticket do not exist while the first wave of tests is written, so
// they are looked up with import.meta.glob (an empty answer, not a build error, while they are
// missing) and typed here by what .work/tasks.md says they export.

export type PageMeta = {
  help?: string | false
  link?: false
  tabs?: readonly [string, ...string[]]
}
type KeyRoute = { fullPath: string; staticData?: PageMeta }
type HelpKey = { key: string; section?: string }

export type HelpKeyModule = {
  helpKeyOf: (
    route: KeyRoute,
    search?: Record<string, unknown>,
    options?: { prefix?: string },
  ) => HelpKey | null
  helpHref: (target: HelpKey) => string
  appHelpKeys: (routeTree: AnyRoute, options?: { prefix?: string }) => string[]
  helpCoverage: (
    appKeys: readonly string[],
    articleKeys: readonly string[],
  ) => { missing: string[]; orphans: string[] }
}

const helpKeyFiles = import.meta.glob('./help-key.ts')
const helpSwitchFiles = import.meta.glob('./help-switch.ts')

export async function loadModule<T>(files: Record<string, () => Promise<unknown>>): Promise<T> {
  const load = Object.values(files)[0]
  if (!load) throw new Error('the module does not exist yet')
  // The module's shape is what the Notes of .work/tasks.md promise; a mismatch fails the test that reads it.
  return (await load()) as T
}

export const loadHelpKey = () => loadModule<HelpKeyModule>(helpKeyFiles)
export const loadHelpSwitch = () => loadModule<{ HELP_PUBLISHED: boolean }>(helpSwitchFiles)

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
// does not exist in the real app yet). `helpPublished` is the switch of ticket #359 (T3/T5).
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
  // `switches` is spread, so the context accepts the field before RouterContext declares it.
  const switches = helpPublished === undefined ? {} : { helpPublished }
  const router = createAppRouter({
    routeTree,
    context: {
      queryClient,
      apiClient,
      versionWatch,
      menu: [coreMenu],
      browser: { location: recordingLocation().location, storage: memoryStorage() },
      ...switches,
    },
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(<AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />)

  return { router }
}
