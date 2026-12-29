import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'
import { AppLoader } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import type { ApiClient } from '#app/use-cases/_shared/api-client'
import type { LegalText } from '#domain/public-site/legal-texts'
import type { MenuSection } from '../../../menu'
import type {
  LocationPort,
  ReloadStorage,
} from '../../new-version/reload-on-navigation/reload-on-navigation'
import type { VersionWatch } from '../../new-version/version-watch/version-watch'
import { ErrorPage } from '../../system-pages/system-pages.error-page'
import { NotFoundPage } from '../../system-pages/system-pages.not-found-page'
import { RootLayout } from './root-layout'

// Guards read the session through the same cache and client as the screens.
export type RouterContext = {
  queryClient: QueryClient
  apiClient: ApiClient
  versionWatch: VersionWatch
  // The page's own location and sessionStorage, injected so tests can record a reload.
  browser: { location: LocationPort; storage: ReloadStorage }
  // The menu sections of the mounted modules, in order (ADR-0097).
  menu: MenuSection[]
  // Whether the web of this build has its changelog (ADR-0086): in production, not until its first entry.
  newsPublished: boolean
  // The legal texts that web publishes: in production, each from its first version that is not a draft.
  legalPublished: readonly LegalText[]
  // Overrides HELP_PUBLISHED (tests).
  helpPublished?: boolean
}

// Shown only where there is no layout yet: the root and a company (docs/design/patterns.md, "App shell").
export function RouteLoader() {
  const { t } = useTranslation('common')
  return <AppLoader label={t('states.loading')} />
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  pendingComponent: RouteLoader,
  pendingMs: 300,
  // Eager, never lazy(): a failed code load must still paint its own 500.
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
})
