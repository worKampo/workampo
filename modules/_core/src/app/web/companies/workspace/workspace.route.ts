import { createLazyRoute, createRoute } from '@tanstack/react-router'
import { loadTexts } from '../../_shared/i18n/i18n'
import { withPageLoading } from '../../_shared/router/page-loading/page-loading.routes'
import { companyRoute } from './workspace.company.route'

// Inicio: its first steps come with it.
const companyHomeRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: '/',
  loader: async ({ context, params }) => {
    await Promise.all([
      loadTexts('steps'),
      import('./company-home/company-home.loader').then(({ loadHome }) =>
        loadHome(context, params.slug),
      ),
    ])
  },
}).lazy(() =>
  import('./company-home/company-home.page').then(({ CompanyHomePage }) =>
    createLazyRoute('/c/$slug/')({ component: CompanyHomePage }),
  ),
)

// Estructura: the page and its texts load only when it opens (the signed-in shell has a budget); the tree
// is fetched by the router, so the page draws with data and a failure reaches its own error block.
const structureRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'structure',
  staticData: {
    help: 'structure',
    loading: { title: 'shell.pages.structure', list: 'tree' },
    drawers: [
      { param: 'unit', link: false, help: '#unit' },
      { param: 'new', link: false, help: '#new' },
    ],
  },
  // The query's code loads with the page, not with the shell.
  loader: async ({ context, params, cause }) => {
    // The list's search, filters and view are in the address: each change of them asks for nothing.
    if (cause === 'stay') return
    await Promise.all([
      loadTexts('structure', 'lists', 'history', 'asking'),
      import('./structure/saved-views/saved-views.loader').then(({ loadStructure }) =>
        loadStructure(context, params.slug),
      ),
    ])
  },
}).lazy(() =>
  import('./structure/structure.page').then(({ StructurePage }) =>
    createLazyRoute('/c/$slug/structure')({ component: StructurePage }),
  ),
)

// Historial: like Estructura, it loads only when it opens, with the order and size its address asks for; from then on
// the page asks, since only it knows the period. A 403 takes the whole page; any other failure is its own error block.
const historyRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'history',
  staticData: {
    help: 'history',
    loading: { title: 'shell.pages.history', list: 'table' },
    drawers: [{ param: 'entry', help: '#entry' }],
  },
  loader: async ({ context, params, location, cause }) => {
    if (cause === 'stay') return
    await Promise.all([
      loadTexts('history', 'lists'),
      import('./history/history.loader').then(({ loadHistory }) =>
        loadHistory(context, { slug: params.slug, search: location.search }),
      ),
    ])
  },
}).lazy(() =>
  import('./history/history.page').then(({ HistoryPage }) =>
    createLazyRoute('/c/$slug/history')({ component: HistoryPage }),
  ),
)

// Equipo: like Historial, with the list its address asks for.
const teamRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'team',
  staticData: {
    help: 'team',
    loading: { title: 'shell.pages.team', list: 'table' },
    drawers: [
      { param: 'member', help: '#member' },
      { param: 'invitation', help: '#invitation' },
      { param: 'panel', help: '#invite' },
    ],
  },
  loader: async ({ context, params, location, cause }) => {
    if (cause === 'stay') return
    await Promise.all([
      loadTexts('team', 'lists', 'history', 'roles', 'asking'),
      import('./team/team.loader').then(({ loadTeam }) =>
        loadTeam(context, { slug: params.slug, search: location.search }),
      ),
    ])
  },
}).lazy(() =>
  import('./team/team.page').then(({ TeamPage }) =>
    createLazyRoute('/c/$slug/team')({ component: TeamPage }),
  ),
)

// Roles: on touch it shows one role at a time, a tab in the address; the first one is where it opens.
const rolesRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'roles',
  staticData: {
    help: 'roles',
    loading: { title: 'shell.pages.roles', list: 'tree' },
    tabs: ['admin', 'owner', 'member', 'viewer'],
  },
  loader: async ({ context, params, cause }) => {
    if (cause === 'stay') return
    await Promise.all([
      loadTexts('roles'),
      import('./roles/roles.loader').then(({ loadRoles }) => loadRoles(context, params.slug)),
    ])
  },
}).lazy(() =>
  import('./roles/roles.page').then(({ RolesPage }) =>
    createLazyRoute('/c/$slug/roles')({ component: RolesPage }),
  ),
)

// Configuración has no list, so it waits as a title and a card. Only for whoever changes the company; the others get the 403 page.
const settingsRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'settings',
  staticData: { help: 'settings' },
  loader: async ({ context, params }) => {
    await Promise.all([
      loadTexts('settings'),
      import('./settings/settings.loader').then(({ loadSettings }) =>
        loadSettings(context, params.slug),
      ),
    ])
  },
}).lazy(() =>
  import('./settings/settings.page').then(({ SettingsPage }) =>
    createLazyRoute('/c/$slug/settings')({ component: SettingsPage }),
  ),
)

// Mi cuenta is of the person, so every role opens it and the menu of the company marks no page. My companies come
// with it.
const accountRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: 'account',
  staticData: { help: 'account' },
  loader: async ({ context }) => {
    await Promise.all([
      loadTexts('account'),
      import('./account/account.loader').then(({ loadMyCompanies }) => loadMyCompanies(context)),
    ])
  },
}).lazy(() =>
  import('./account/account.page').then(({ AccountPage }) =>
    createLazyRoute('/c/$slug/account')({ component: AccountPage }),
  ),
)

// Subpages that do not exist yet sit under the guard, so a link to one survives signing in; the
// index route outranks this splat for the company home itself.
const companySubpageRoute = createRoute({
  getParentRoute: () => companyRoute,
  path: '$',
  staticData: { help: false, link: false },
}).lazy(() =>
  import('./company-home/_shared/company-page-not-found.page').then(({ CompanyPageNotFoundPage }) =>
    createLazyRoute('/c/$slug/$')({ component: CompanyPageNotFoundPage }),
  ),
)

// Every page here waits in the content area, never over the menu.
export const workspaceRoute = companyRoute.addChildren(
  withPageLoading([
    companyHomeRoute,
    structureRoute,
    teamRoute,
    rolesRoute,
    historyRoute,
    settingsRoute,
    accountRoute,
    companySubpageRoute,
  ]),
)
