import { createRoute } from '@tanstack/react-router'
import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { initI18n } from '../i18n/i18n'
import { rootRoute } from '../router/_shared/root-route'
import { problem, renderApp } from '../testing/_shared/render-app'
import { warmAppBeforeAll } from '../testing/_shared/warm-app'
import { PlainReference } from './system-pages.plain-reference'

// Ticket 93: the root's 404 and 500 (docs/design/components.md, "System page" and "Error reference").
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

// Test-only routes that fail outside the API client. addChildren replaces the root's children in
// place, so renderApp's routeTree (the root itself) gets them too.
rootRoute.addChildren([
  ...(rootRoute.children as never[]),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/boom-loader',
    loader: () => {
      throw new Error('internal-detail')
    },
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/boom-render',
    component: () => {
      throw new Error('internal-detail')
    },
  }),
])

// A made-up reference (ADR-0101).
const REFERENCE = '7F3K-92QD'
const NORTHWIND = { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' }
const NOT_FOUND = { level: 1, name: 'Página no encontrada' } as const
const FAILED = { level: 1, name: 'Algo ha ido mal' } as const
// The query retries a 5xx or a network failure three times (1 s, 2 s, 4 s) before the route fails.
const AFTER_RETRIES = { timeout: 10_000 }

// Signed in; the company context of northwind answers `context`.
function failingCompany(context: () => Response | Promise<Response>) {
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
    if (pathname === '/api/t/northwind/') return context()

    return Response.json(NORTHWIND)
  }
}

const me = (request: Request) =>
  new URL(request.url).pathname === '/api/me'
    ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
    : problem({ status: 404, code: 'api.not_found' })

// Ticket 280: the decorative icon of the title, and the classes of it and of its tinted circle.
function statusIcon(heading: HTMLElement) {
  const icon = heading.parentElement?.querySelector('svg') ?? null
  const classes = [icon, icon?.parentElement].map((node) => node?.getAttribute('class') ?? '')

  return { icon, classes: classes.join(' ') }
}

// Ticket 280, round 6: the bar holds the logo and nothing else; the footer has the legal links.
const YEAR = new Date().getFullYear()

// The logo's name is split in two weights («wor» + <b>Kampo</b>), so Testing Library's own-text match cannot find it.
const logoIn = (container: HTMLElement) =>
  within(container).getAllByText((_, el) => el?.textContent === 'worKampo')[0] as HTMLElement

function expectBareBarAndFooter() {
  const banner = screen.getByRole('banner')
  expect(logoIn(banner)).toBeTruthy()
  expect(within(banner).queryByRole('combobox')).toBeNull()
  expect(within(banner).queryByRole('button')).toBeNull()
  expect(within(banner).queryByRole('link')).toBeNull()
  const footer = screen.getByRole('contentinfo')
  expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(
    `© ${YEAR} worKampo · Términos · Privacidad`,
  )
  const links = within(footer).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual(['/legal/terms', '/legal/privacy'])
}

describe('the root 404', () => {
  it('SystemPage E1 a path that does not exist shows «Página no encontrada» and leads home', async () => {
    const { router } = renderApp({ path: '/no-existe', answer: me })

    const heading = await screen.findByRole('heading', NOT_FOUND)
    expect(
      screen.getByText('La dirección puede estar mal escrita o la página se ha movido.'),
    ).toBeTruthy()
    expect(screen.getByText('Error 404')).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('button', { name: /atrás/i })).toBeNull()
    expect(document.activeElement).toBe(heading)
    await waitFor(() => expect(document.title).toBe('Página no encontrada · worKampo'))

    await userEvent.click(screen.getByRole('link', { name: 'Ir al inicio' }))
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/no-existe'))
  })

  it.each([
    { who: 'with a session', answer: me, email: 'ana@example.com' },
    {
      who: 'without one',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
      email: undefined,
    },
  ])(
    '@id:companies-280-3 $who the 404 has its decorative icon in the info colour, only the logo in the bar and the legal footer',
    async ({ answer, email }) => {
      // The 404 never asks who is there: a page that does goes first, so the session is already loaded.
      const { router, queryClient } = renderApp({ path: '/companies/new', answer })
      const { queryKey } = meQueryOptions(router.options.context.apiClient)
      await waitFor(() => expect(queryClient.getQueryState(queryKey)?.status).toBe('success'))
      expect(queryClient.getQueryData(queryKey)?.email).toBe(email)
      router.history.push('/no-existe')

      const heading = await screen.findByRole('heading', NOT_FOUND)

      const { icon, classes } = statusIcon(heading)
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
      expect(classes).toMatch(/info/)
      expect(classes).not.toMatch(/neg/)
      // Signed in too, the page offers neither language nor account.
      expect(screen.queryByRole('combobox')).toBeNull()
      expect(screen.queryByRole('radiogroup')).toBeNull()
      expect(screen.queryByRole('button', { name: /ana@example\.com/ })).toBeNull()
      expectBareBarAndFooter()
    },
  )

  it('X2 «Ir al inicio» is always /, whatever returnTo says', async () => {
    renderApp({ path: '/no-existe?returnTo=https://evil.example', answer: me })

    await screen.findByRole('heading', NOT_FOUND)

    expect(screen.getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe('/home')
    expect(document.body.innerHTML).not.toContain('evil.example')
  })

  it('X1 nothing from the path or the query reaches the page', async () => {
    renderApp({
      path: '/no-existe/<img src=x onerror=alert(1)>?q=<script>alert(1)</script>',
      answer: me,
    })

    await screen.findByRole('heading', NOT_FOUND)

    const html = document.body.innerHTML
    for (const echo of ['no-existe', 'onerror', 'img', 'script', 'alert']) {
      expect(html).not.toContain(echo)
    }
    expect(document.querySelector('img')).toBeNull()
    await waitFor(() => expect(document.title).toBe('Página no encontrada · worKampo'))
  })
})

describe('the root 500', () => {
  it('SystemPage E2 a server failure shows «Algo ha ido mal» with the reference of the API, its title and tab order', async () => {
    renderApp({
      path: '/c/northwind',
      answer: failingCompany(() =>
        problem({ status: 500, code: 'api.unexpected', reference: REFERENCE }),
      ),
    })

    const heading = await screen.findByRole('heading', FAILED, AFTER_RETRIES)
    expect(
      screen.getByText('Ha fallado algo por nuestra parte. Vuelve a intentarlo en unos minutos.'),
    ).toBeTruthy()
    expect(screen.getByText('Error 500')).toBeTruthy()
    const code = screen.getByText(REFERENCE)
    expect(code.tagName).toBe('CODE')
    expect(code.parentElement?.textContent).toContain(`Referencia: ${REFERENCE}`)
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(document.body.textContent).not.toContain('Ya lo sabemos')
    await waitFor(() => expect(document.title).toBe('Algo ha ido mal · worKampo'))
    // The copy button arrives in a lazy chunk, after the plain reference line.
    await screen.findByRole('button', { name: 'Copiar la referencia' })

    expect(document.activeElement).toBe(heading)
    await userEvent.tab()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Copiar la referencia' }),
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reintentar' }))
    await userEvent.tab()
    const home = screen.getByRole('link', { name: 'Ir al inicio' })
    expect(document.activeElement).toBe(home)
    expect(home.getAttribute('href')).toBe('/home')
  }, 15_000)

  it('@id:companies-280-3 the 500 has its decorative icon in the negative colour, the bare bar and the legal footer', async () => {
    renderApp({
      path: '/c/northwind',
      answer: failingCompany(() => problem({ status: 500, code: 'api.unexpected' })),
    })

    const heading = await screen.findByRole('heading', FAILED, AFTER_RETRIES)

    const { icon, classes } = statusIcon(heading)
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(classes).toMatch(/neg/)
    expect(classes).not.toMatch(/info/)
    expect(screen.queryByRole('combobox')).toBeNull()
    expectBareBarAndFooter()
  }, 15_000)

  it('W1 decision 3: a network failure shows no reference, no message and no stack', async () => {
    renderApp({
      path: '/c/northwind',
      answer: failingCompany(() => {
        throw new Error('internal-detail')
      }),
    })

    await screen.findByRole('heading', FAILED, AFTER_RETRIES)

    const text = document.body.textContent ?? ''
    expect(text).not.toContain('internal-detail')
    expect(text).not.toContain('at ')
    expect(text).not.toContain('Referencia')
    expect(screen.queryByRole('button', { name: 'Copiar la referencia' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  }, 15_000)

  it.each([
    ['a route loader', '/boom-loader'],
    ['a component while rendering', '/boom-render'],
  ])('W1 an error thrown by %s shows no message, no stack and no reference', async (_, path) => {
    renderApp({ path, answer: me })

    await screen.findByRole('heading', FAILED)

    const text = document.body.textContent ?? ''
    expect(text).not.toContain('internal-detail')
    expect(text).not.toContain('at ')
    expect(text).not.toContain('Referencia')
    expect(screen.queryByRole('button', { name: 'Copiar la referencia' })).toBeNull()
  })

  it('decision 2: an unexpected 4xx shows the 500 with no reference, even if it brings one', async () => {
    renderApp({
      path: '/c/northwind',
      answer: failingCompany(() =>
        Response.json(
          { type: 'about:blank', status: 409, code: 'companies.other', reference: REFERENCE },
          { status: 409 },
        ),
      ),
    })

    await screen.findByRole('heading', FAILED)

    expect(document.body.textContent).not.toContain(REFERENCE)
    expect(document.body.textContent).not.toContain('Referencia')
  })
})

it('PlainReference shows the reference after the line when a translation lacks it', () => {
  render(<PlainReference reference={REFERENCE} labels={{ line: 'Referencia:' }} />)

  expect(screen.getByText(REFERENCE).parentElement?.textContent).toBe(`Referencia: ${REFERENCE}`)
})
