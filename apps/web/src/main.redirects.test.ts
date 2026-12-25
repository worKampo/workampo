import { routeTree } from '@workampo/core/app/web'
import { expect, it } from 'vitest'
import redirects from '../public/_redirects?raw'

type TreeRoute = { options?: { path?: string }; children?: object }

// The Worker answers with the app only at the addresses of _redirects; the rest is the landing or a 404.
// A page with no line there would be a 404 when it is reloaded.
it('@id:public-site-435-8 every address of the app answers with its shell, and nothing else does', () => {
  const lines = redirects.split('\n').filter((line) => line !== '' && !line.startsWith('#'))
  const covered = lines.map((line) => {
    const [from = '', ...answer] = line.split(' ')
    expect(answer, line).toEqual(['/spa', '200'])

    return from
  })
  const needed = pathsOf(routeTree as TreeRoute).map((path) => {
    const [first, ...rest] = path.split('/').filter(Boolean)

    return rest.length > 0 ? `/${first}/*` : `/${first}`
  })

  expect(covered.sort()).toEqual([...new Set(needed)].sort())
})

// The full path of every page: a route with children is its layout, theirs are the pages.
function pathsOf(route: TreeRoute, parent = ''): string[] {
  const path = `${parent}/${route.options?.path ?? ''}`.replace(/\/+/g, '/')
  const children: TreeRoute[] = Object.values(route.children ?? {})

  return children.length > 0 ? children.flatMap((child) => pathsOf(child, path)) : [path]
}
