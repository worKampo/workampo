import type { AnyRoute } from '@tanstack/react-router'
import { beforeAll } from 'vitest'
import { loadNamespace } from '#i18n/load-namespace'
import { resources } from '#i18n/resources'
import { routeTree } from '../../../route-tree'

// Room for a cold start on a busy machine; it is a hook, never one of the test's timed waits.
const WARM_TIMEOUT = 60_000

// The first visit of each test file downloads the lazy screens and their texts. On a busy machine, or
// in the cold copy of the pre-commit, that first load ate the 5 s a find waits and the test failed
// alone (#560). Every file that mounts the app with renderApp warms them once, before any timed wait.
export function warmAppBeforeAll() {
  beforeAll(warmApp, WARM_TIMEOUT)
}

// The shared screens React.lazy loads outside the routes (a domain page stays with its route, by the
// architecture rules): the no-access pages, the version prompts, the
// account menu and the error reference.
const lazyScreens = () => [
  import('../../no-access/no-access.company-lost-access'),
  import('../../no-access/no-access.generic-no-access'),
  import('../../new-version/_shared/new-version-notice'),
  import('../../new-version/_shared/outdated-dialog'),
  import('../../account-menu/account-menu'),
  import('../../system-pages/system-pages.error-reference'),
]

// Every lazy route's chunk, the lazy screens and every language's texts, through the same loader the
// app uses (a test that mocks it sees the warm calls too). Later imports come from the cache.
async function warmApp() {
  const texts = Object.entries(resources).flatMap(([language, namespaces]) =>
    Object.keys(namespaces).map((namespace) => loadNamespace({ language, namespace })),
  )
  const routes = lazyRoutes(routeTree).map((route) => route.lazyFn?.())
  // Settled, not all: a screen that cannot load fails in its own test, not in the warm-up.
  await Promise.allSettled([...routes, ...lazyScreens(), ...texts])
}

function lazyRoutes(route: AnyRoute): AnyRoute[] {
  const children = Object.values((route.children ?? {}) as Record<string, AnyRoute>)

  return [...(route.lazyFn ? [route] : []), ...children.flatMap(lazyRoutes)]
}
