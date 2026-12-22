// The app/web/ gate of @workampo/core (ADR-0097): what apps/web may use, listed by hand.

export { AppProviders } from './web/_shared/app-providers'
export { initI18n } from './web/_shared/i18n/i18n'
export { preloadNewVersionNotices } from './web/_shared/new-version/new-version-prompts/new-version-prompts'
export { createVersionWatch } from './web/_shared/new-version/version-watch/version-watch'
export { watchedFetch } from './web/_shared/new-version/watched-fetch/watched-fetch'
export { createAppRouter } from './web/_shared/router/_shared/create-app-router'
export { coreMenu } from './web/menu'
export { routeTree } from './web/route-tree'
