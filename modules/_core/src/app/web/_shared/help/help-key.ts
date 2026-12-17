import type { AnyRoute } from '@tanstack/react-router'
import type { PageMeta } from '../router/page-meta'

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

export function helpHref({ key, section }: HelpTarget): string {
  return `/docs/${key}${section ? `#${section}` : ''}`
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
export function appHelpKeys(routeTree: AnyRoute, options: { prefix?: string } = {}): string[] {
  const keys = new Set<string>()
  const visit = (route: TreeRoute, parentPath: string) => {
    const fullPath = joinPath(parentPath, route.options?.path)
    const children = childrenOf(route)
    if (children.length > 0) {
      for (const child of children) visit(child, fullPath)
      return
    }
    const target = helpKeyOf({ fullPath, staticData: route.options?.staticData }, {}, options)
    if (!target) return
    const tabs = route.options?.staticData?.tabs
    if (tabs) {
      for (const tab of tabs) {
        const tabbed = helpKeyOf(
          { fullPath, staticData: route.options?.staticData },
          { tab },
          options,
        )
        if (tabbed) keys.add(tabbed.key)
      }
    } else keys.add(target.key)
  }
  visit(routeTree as TreeRoute, '/')
  return [...keys].sort()
}

const BACKOFFICE = 'bo/'

export function helpCoverage(
  appKeys: readonly string[],
  articleKeys: readonly string[],
): { missing: string[]; orphans: string[] } {
  const articles = new Set(articleKeys)
  const missing = appKeys.filter((key) => !key.startsWith(BACKOFFICE) && !articles.has(key)).sort()
  const orphans = articleKeys
    .filter((article) => !appKeys.some((key) => key === article || key.startsWith(`${article}/`)))
    .sort()
  return { missing, orphans }
}
