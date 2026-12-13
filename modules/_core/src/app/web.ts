// The app/web/ gate of @workampo/core (ADR-0097): what apps/web may use, listed by hand.
export { initI18n } from './web/_shared/i18n/i18n'
export { preloadNewVersionNotices } from './web/_shared/new-version/new-version-prompts'
export { createVersionWatch } from './web/_shared/new-version/version-watch'
export { watchedFetch } from './web/_shared/new-version/watched-fetch'
export { AppProviders } from './web/_shared/providers/app-providers'
export { createAppRouter } from './web/_shared/router/create-app-router'
export { coreMenu } from './web/menu'
export { routeTree } from './web/route-tree'
