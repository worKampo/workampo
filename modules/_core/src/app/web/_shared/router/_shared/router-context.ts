import type { QueryClient } from '@tanstack/react-query'
import type { ApiClient } from '#app/use-cases/_shared/api-client'
import type { LegalText } from '#domain/public-site/legal-texts'
import type { MenuSection } from '../../../menu'
import type {
  LocationPort,
  ReloadStorage,
} from '../../new-version/reload-on-navigation/reload-on-navigation'
import type { VersionWatch } from '../../new-version/version-watch/version-watch'

// Guards read the session through the same cache and client as the screens. Apart from the root route, which
// imports the system pages, so those pages can name it: the app's router is not the only one that mounts them.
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
