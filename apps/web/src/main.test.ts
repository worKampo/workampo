import { routeTree } from '@workampo/core/app/web'
import { expect, it } from 'vitest'
import headers from '../public/_headers?raw'
import redirects from '../public/_redirects?raw'

type TreeRoute = { options?: { path?: string }; children?: object }

it('@id:access-96-16 every page has a strict same-origin CSP and no-sniff', () => {
  const page = headersFor('/*')

  expect(page).toContain(
    "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  )
  expect(page).toContain('X-Content-Type-Options: nosniff')
  expect(page).toContain('Referrer-Policy: same-origin')
})

it("hashed files, the app's and the landing's, are immutable and the shell is never cached", () => {
  for (const folder of ['/assets/*', '/landing/*'])
    expect(headersFor(folder)).toEqual(['Cache-Control: public, max-age=31536000, immutable'])
  expect(headersFor('/spa')).toEqual(['Cache-Control: no-cache'])
})

it('only the worker of the help’s search may run WebAssembly, never a page', () => {
  expect(headers.match(/wasm-unsafe-eval/g)).toHaveLength(1)
  expect(headersFor('/pagefind/pagefind-worker.js')).toEqual([
    '! Content-Security-Policy',
    "Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
  ])
})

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

// The header lines under one path of the Cloudflare _headers file.
function headersFor(path: string) {
  const blocks = headers.split(/\n(?=\S)/).map((block) => block.trim().split('\n'))
  const block = blocks.find(([line]) => line === path) ?? []

  return block.slice(1).map((line) => line.trim())
}

// The full path of every page: a route with children is its layout, theirs are the pages.
function pathsOf(route: TreeRoute, parent = ''): string[] {
  const path = `${parent}/${route.options?.path ?? ''}`.replace(/\/+/g, '/')
  const children: TreeRoute[] = Object.values(route.children ?? {})

  return children.length > 0 ? children.flatMap((child) => pathsOf(child, path)) : [path]
}
