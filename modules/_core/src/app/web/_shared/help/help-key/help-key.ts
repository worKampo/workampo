import type { AnyRoute } from '@tanstack/react-router'
import { LANGUAGE_PARAM } from '@workampo/i18n'
import type { DrawerMeta, PageMeta } from '../../router/_shared/page-meta'

type HelpTarget = { key: string; section?: string }

const COMPANY_PREFIX = '/c/$slug'

// biome-ignore lint/complexity/useMaxParams: the route, its search and the options read as one call.
export function helpKeyOf(
  route: { fullPath: string; staticData?: PageMeta | undefined },
  search: Record<string, unknown> = {},
  options: { prefix?: string } = {},
): HelpTarget | null {
  const meta = route.staticData
  if (meta?.help === false) return null

  let own: HelpTarget
  if (meta?.help !== undefined) {
    const [key = '', section] = meta.help.split('#')
    own = section ? { key, section } : { key }
  } else {
    const path = route.fullPath.startsWith(COMPANY_PREFIX)
      ? route.fullPath.slice(COMPANY_PREFIX.length)
      : route.fullPath
    const words = path.split('/').filter((word) => word !== '' && !word.startsWith('$'))
    const isCompanyHome = route.fullPath.startsWith(COMPANY_PREFIX) && words.length === 0
    if (words.length === 0 && !isCompanyHome) return null
    own = { key: isCompanyHome ? 'home' : words.join('/') }
  }

  let key = own.key
  if (meta?.tabs) {
    const asked = search.tab
    const tab = typeof asked === 'string' && meta.tabs.includes(asked) ? asked : meta.tabs[0]
    key = `${key}/${tab}`
  }
  key = `${options.prefix ?? ''}${key}`

  return own.section ? { key, section: own.section } : { key }
}

// biome-ignore lint/complexity/useMaxParams: the route, the drawer, its search and the options read as one call.
export function drawerHelpKeyOf(
  route: { fullPath: string; staticData?: PageMeta | undefined },
  drawer: DrawerMeta,
  search: Record<string, unknown> = {},
  options: { prefix?: string } = {},
): HelpTarget | null {
  if (drawer.help === false) return null
  const page = helpKeyOf(route, search, options)
  if (!page) return null
  if (drawer.help === undefined) return { key: `${page.key}/${drawer.param}` }

  const [own = '', section] = drawer.help.split('#')
  const key = own === '' ? page.key : `${options.prefix ?? ''}${own}`
  return section ? { key, section } : { key }
}

// In the language the app shows: the help does not know the company it is opened from. With no key, the help's home.
export function helpHref({
  key,
  section,
  language,
}: Partial<HelpTarget> & { language: string }): string {
  return `/docs${key ? `/${key}` : ''}?${LANGUAGE_PARAM}=${language}${section ? `#${section}` : ''}`
}

type TreeRoute = {
  options?: { path?: string; staticData?: PageMeta }
  children?: unknown
}

function joinPath(parent: string, path: string | undefined): string {
  if (path === undefined) return parent
  const base = parent === '/' ? '' : parent.replace(/\/$/, '')
  const rest = path.replace(/^\//, '')
  return rest === '' ? `${base}/` : `${base}/${rest}`
}

function childrenOf(route: TreeRoute): TreeRoute[] {
  const { children } = route
  if (!children) return []
  return (Array.isArray(children) ? children : Object.values(children)) as TreeRoute[]
}

// Called on the tree before any router exists, so full paths are built from each route's own `path`.
export function appHelpTargets(
  routeTree: AnyRoute,
  options: { prefix?: string } = {},
): HelpTarget[] {
  const targets: HelpTarget[] = []
  const visit = (route: TreeRoute, parentPath: string) => {
    const fullPath = joinPath(parentPath, route.options?.path)
    const children = childrenOf(route)
    if (children.length > 0) {
      for (const child of children) visit(child, fullPath)
      return
    }
    const target = helpKeyOf({ fullPath, staticData: route.options?.staticData }, {}, options)
    if (!target) return
    const staticData = route.options?.staticData
    const searches: Record<string, unknown>[] = staticData?.tabs
      ? staticData.tabs.map((tab) => ({ tab }))
      : [{}]
    for (const search of searches) {
      const page = helpKeyOf({ fullPath, staticData }, search, options)
      if (page) targets.push(page)
      for (const drawer of staticData?.drawers ?? []) {
        const ofDrawer = drawerHelpKeyOf({ fullPath, staticData }, drawer, search, options)
        if (ofDrawer) targets.push(ofDrawer)
      }
    }
  }
  visit(routeTree as TreeRoute, '/')
  return targets
}

export function appHelpKeys(routeTree: AnyRoute, options: { prefix?: string } = {}): string[] {
  return [...new Set(appHelpTargets(routeTree, options).map(({ key }) => key))].sort()
}

const BACKOFFICE = 'bo/'
// Found only from the help: whoever is invited reads it, and the invitation's page has no «?» (ticket 779).
const WITH_NO_PAGE = ['invitation']

export function helpCoverage(
  appKeys: readonly string[],
  articleKeys: readonly string[],
): { missing: string[]; orphans: string[] } {
  const articles = new Set(articleKeys)
  const missing = appKeys.filter((key) => !key.startsWith(BACKOFFICE) && !articles.has(key)).sort()
  const orphans = articleKeys
    .filter((article) => !WITH_NO_PAGE.includes(article))
    .filter((article) => !appKeys.some((key) => key === article || key.startsWith(`${article}/`)))
    .sort()
  return { missing, orphans }
}
