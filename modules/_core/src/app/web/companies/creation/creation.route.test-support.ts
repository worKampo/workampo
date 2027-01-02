import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { problem } from '../../_shared/testing/_shared/render-app'

export type Created = { url: string; body: unknown; key: string | null }

// The API as it answers the creation screen; `taken` slugs are not available.
export function companiesApi({
  name = null,
  taken = [],
  created = [],
  create,
  limit = () => Response.json({ used: 0, max: 3 }),
}: {
  name?: string | null
  taken?: string[]
  created?: Created[]
  create?: () => Response
  // The companies they own, of those they may own.
  limit?: () => Response
} = {}) {
  return async (request: Request) => {
    const { pathname, searchParams } = new URL(request.url)
    if (pathname === '/api/me') return Response.json({ id: 'u1', email: 'ana@example.com', name })
    if (pathname === '/api/companies' && request.method === 'GET')
      return Response.json({ items: [], total: 0 })
    if (pathname === '/api/companies/limit') return limit()
    if (pathname === '/api/companies/address')
      return Response.json({ before: 'app.test/c/', after: '' })
    if (pathname === '/api/companies/availability') {
      const slug = searchParams.get('slug') ?? ''
      return Response.json({ available: !taken.includes(slug) })
    }
    if (pathname === '/api/companies' && request.method === 'POST') {
      const body = await request.json<{ slug: string; name: string }>()
      created.push({ url: request.url, body, key: request.headers.get('Idempotency-Key') })
      if (create) return create()
      return Response.json(
        {
          id: 'c1',
          slug: body.slug,
          name: body.name,
          url: `${window.location.origin}/c/${body.slug}/`,
        },
        { status: 201 },
      )
    }
    // Only the company itself: what its home asks for besides is not there.
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    if (slug) return Response.json({ name: 'Northwind Logistics', slug, role: 'owner' })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

export const nameField = () => screen.findByLabelText('Nombre de la empresa')
export const slugField = () => screen.getByLabelText(/URL/)
// The text a field links to its control: its help or its error.
export const messageOf = (control: HTMLElement) =>
  document.getElementById(control.getAttribute('aria-describedby') ?? '')?.textContent
export const createButton = () => screen.getByRole('button', { name: 'Crear empresa' })

// The ids a control links to, status first and fixed hint last.
export const describedBy = (control: HTMLElement) =>
  (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)

export const isPost = (request: Request) =>
  new URL(request.url).pathname === '/api/companies' && request.method === 'POST'

// A promise the test opens, to hold an answer of the API while it looks at the screen.
export function gate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open, opened }
}

export async function typeSlug(slug: string) {
  await userEvent.clear(slugField())
  await userEvent.type(slugField(), slug)
}
