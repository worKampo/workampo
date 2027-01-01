import { createRoute } from '@tanstack/react-router'
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from '@workampo/ui/layout'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { stubClipboard } from '../copy/copy.test-support'
import { initI18n, switchLanguage } from '../i18n/i18n'
import { rootRoute } from '../router/_shared/root-route'
import { renderApp } from '../testing/_shared/render-app'
import { warmAppBeforeAll } from '../testing/_shared/warm-app'
import { COPY_LABEL, HELP_LABEL, memberApi, type PageMeta, renderRoutes } from './help.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const published = { helpPublished: true }
const unpublished = { helpPublished: false }

const HOME = 'Hola, Ana'
const helpLink = () => screen.getByRole('link', { name: HELP_LABEL })
const noTools = () => {
  expect(screen.queryByRole('button', { name: COPY_LABEL })).toBeNull()
  expect(screen.queryByRole('link', { name: HELP_LABEL })).toBeNull()
}

// A page of the test, titled «Página de prueba», on a route that declares `staticData`.
function testApp({
  path,
  staticData,
  helpPublished = true,
}: {
  path: string
  staticData?: PageMeta
  helpPublished?: boolean
}) {
  const route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/c/$slug/ajustes',
    ...(staticData && { staticData }),
    component: () => <Page title="Página de prueba">contenido</Page>,
  })

  return renderRoutes({ routeTree: rootRoute.addChildren([route]), path, helpPublished })
}

describe('the title tools of the real pages', () => {
  it('@id:companies-359-1 E1 the link icon on Inicio copies the URL and says «Enlace copiado»', async () => {
    const user = userEvent.setup()
    renderApp({ path: '/c/northwind', answer: memberApi })
    await screen.findByText(HOME)
    const writeText = stubClipboard('allow')

    await user.click(screen.getByRole('button', { name: COPY_LABEL }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href)
    expect(await screen.findByText('Enlace copiado')).toBeTruthy()
  })

  it('@id:companies-359-2 E2 when the browser refuses, the icon gives an error with the URL', async () => {
    const user = userEvent.setup()
    renderApp({ path: '/c/northwind', answer: memberApi })
    await screen.findByText(HOME)
    stubClipboard('refuse')

    await user.click(screen.getByRole('button', { name: COPY_LABEL }))

    const alert = await screen.findByRole('alert', { hidden: true })
    expect(alert.textContent).toContain(
      `No se ha podido copiar. Selecciónalo y cópialo a mano: ${window.location.href}`,
    )
    expect(screen.queryByText('Enlace copiado')).toBeNull()
  })

  it('@id:companies-359-1 E1 the picker has the link icon too, after its title', async () => {
    renderApp({ path: '/companies', answer: memberApi })

    const heading = await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })
    const button = screen.getByRole('button', { name: COPY_LABEL })

    expect(heading.contains(button)).toBe(false)
    expect(heading.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('@id:companies-359-1 E1 while the company name has not arrived there are no tools, then they appear with the title', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    renderApp({
      path: '/c/northwind',
      answer: async (request) => {
        if (new URL(request.url).pathname === '/api/t/northwind/') await gate
        return memberApi(request)
      },
    })

    expect(screen.queryByRole('button', { name: COPY_LABEL })).toBeNull()
    release()

    expect(await screen.findByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })

  it('@id:companies-359-5 E5 with the help on, the picker shows its «?» beside the title with no hover', async () => {
    renderApp({ path: '/companies', answer: memberApi, ...published })

    const heading = await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })
    const link = helpLink()

    expect(heading.contains(link)).toBe(false)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.className).not.toMatch(/(^|\s)opacity-0(\s|$)/)
  })

  it("@id:companies-359-6 E6 the «?» of Inicio goes to /docs/home with no slug, and the picker's to /docs/companies", async () => {
    renderApp({ path: '/c/northwind', answer: memberApi, ...published })
    await screen.findByText(HOME)

    expect(helpLink().getAttribute('href')).toBe('/docs/home?lang=es')
    expect(document.body.innerHTML).not.toContain('/docs/c/')
    cleanup()

    renderApp({ path: '/companies', answer: memberApi, ...published })
    await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })

    expect(helpLink().getAttribute('href')).toBe('/docs/companies?lang=es')
  })

  it('@id:public-site-841-1 the «?» asks for the language of the company when my account has none, and follows it', async () => {
    const inCatalan = async (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/me')
        return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana', language: null })
      const response = memberApi(request)
      if (pathname !== '/api/t/northwind/') return response
      return Response.json({ ...(await response.json<object>()), defaultLanguage: 'ca' })
    }
    try {
      renderApp({ path: '/c/northwind', answer: inCatalan, ...published })

      const link = await screen.findByRole('link', { name: /^Ajuda sobre aquesta pàgina/ })

      await waitFor(() => expect(link.getAttribute('href')).toBe('/docs/home?lang=ca'))
    } finally {
      cleanup()
      await switchLanguage('es')
    }
  })

  it('@id:companies-359-7 E7 with the switch off there is no «?» on any page, and the link icon stays', async () => {
    for (const [path, title] of [
      ['/companies', 'Elige una empresa'],
      ['/c/northwind', HOME],
    ] as const) {
      renderApp({ path, answer: memberApi, ...unpublished })
      await screen.findByText(title)

      expect(screen.queryByRole('link', { name: HELP_LABEL })).toBeNull()
      expect(screen.getByRole('button', { name: COPY_LABEL })).toBeTruthy()
      cleanup()
    }
    // On by default: the help is published.
    renderApp({ path: '/companies', answer: memberApi })
    await screen.findByText('Elige una empresa')
    expect(helpLink()).toBeTruthy()
  })

  it('@id:companies-359-10 E10 a page that does not exist inside a company has no link icon nor «?»', async () => {
    renderApp({ path: '/c/northwind/no-existe', answer: memberApi, ...published })

    await screen.findByRole('heading', { level: 1, name: 'No encontramos esta página' })

    noTools()
  })

  it('@id:companies-359-10 E10 the system 404 of a company that is not mine has no tools either', async () => {
    // Control: the same app does draw the tools on a page that has them.
    renderApp({ path: '/c/northwind', answer: memberApi, ...published })
    expect(await screen.findByRole('button', { name: COPY_LABEL })).toBeTruthy()
    cleanup()

    renderApp({ path: '/c/sol-bakery', answer: memberApi, ...published })

    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })

    noTools()
  })

  it('@id:companies-359-10 E10 the root 404 of a path that does not exist has no tools either', async () => {
    renderApp({ path: '/foo', answer: memberApi, ...published })

    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })

    noTools()
  })

  it('@id:companies-359-10 E10 the sign-in has no link icon nor «?»', async () => {
    // Control: the same app does draw the tools on a page that has them.
    renderApp({ path: '/c/northwind', answer: memberApi, ...published })
    expect(await screen.findByRole('button', { name: COPY_LABEL })).toBeTruthy()
    cleanup()

    renderApp({
      path: '/login',
      answer: () =>
        Response.json(
          { type: 'about:blank', status: 401, code: 'access.unauthenticated' },
          { status: 401 },
        ),
      ...published,
    })

    await screen.findByRole('heading', { level: 1 })

    noTools()
  })
})

describe('the title tools of a page of the test', () => {
  it("@id:companies-359-11 E11 a page that declares help: 'home#primeros-pasos' links its «?» there", async () => {
    testApp({ path: '/c/northwind/ajustes', staticData: { help: 'home#primeros-pasos' } })

    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

    expect(helpLink().getAttribute('href')).toBe('/docs/home?lang=es#primeros-pasos')
  })

  it('@id:companies-359-6 E6 a page with no declaration takes its key from the route, with several params and the slug left out', async () => {
    testApp({ path: '/c/northwind/ajustes' })

    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

    expect(helpLink().getAttribute('href')).toBe('/docs/ajustes?lang=es')
    expect(screen.getByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })

  it('@id:companies-359-10 E10 link: false takes the link icon away and help: false the «?», each by itself', async () => {
    testApp({ path: '/c/northwind/ajustes', staticData: { link: false } })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })
    expect(screen.queryByRole('button', { name: COPY_LABEL })).toBeNull()
    expect(helpLink()).toBeTruthy()
    cleanup()

    testApp({ path: '/c/northwind/ajustes', staticData: { help: false } })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })
    expect(screen.queryByRole('link', { name: HELP_LABEL })).toBeNull()
    expect(screen.getByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })

  it('@id:companies-359-7 E7 a page that declares its own key still has no «?» while the help is off', async () => {
    // Control: with the help on, the same page does have its «?».
    testApp({ path: '/c/northwind/ajustes', staticData: { help: 'home#primeros-pasos' } })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })
    expect(helpLink()).toBeTruthy()
    cleanup()

    testApp({
      path: '/c/northwind/ajustes',
      staticData: { help: 'home#primeros-pasos' },
      helpPublished: false,
    })

    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

    expect(screen.queryByRole('link', { name: HELP_LABEL })).toBeNull()
  })

  it('@id:companies-359-6 E6 the «?» of a page with tabs follows the tab of the URL, the default when it is invalid', async () => {
    const tabs = { tabs: ['general', 'avanzado'] } as const
    for (const [path, href] of [
      ['/c/northwind/ajustes', '/docs/ajustes/general?lang=es'],
      ['/c/northwind/ajustes?tab=avanzado', '/docs/ajustes/avanzado?lang=es'],
      ['/c/northwind/ajustes?tab=nope', '/docs/ajustes/general?lang=es'],
    ] as const) {
      testApp({ path, staticData: tabs })
      await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

      await waitFor(() => expect(helpLink().getAttribute('href')).toBe(href))
      cleanup()
    }
  })
})
