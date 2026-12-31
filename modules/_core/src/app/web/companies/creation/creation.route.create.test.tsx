import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  type Created,
  companiesApi,
  createButton,
  messageOf,
  nameField,
  slugField,
  typeSlug,
} from './creation.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('creating a company', () => {
  it('@id:companies-315-1 the tab is titled with the screen', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi() })

    await waitFor(() => expect(document.title).toBe('Crear empresa · worKampo'))
  })

  it('@id:companies-90-1 creating the company leads to its home', async () => {
    const created: Created[] = []
    const { router } = renderApp({ path: '/companies/new', answer: companiesApi({ created }) })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana')
    expect(await screen.findByText(/^Disponible/)).toBeTruthy()
    await userEvent.click(createButton())

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind-logistics\/?$/)
    expect(created).toHaveLength(1)
    expect(created[0]?.key).toMatch(/^[0-9a-f-]{36}$/)
    // Types two fields and then loads the company shell's lazy chunk: past 5 s under a busy check.
  }, 10_000)

  it('@id:companies-91-3 the start without a company opens the creation form directly', async () => {
    const { router } = renderApp({ path: '/home', answer: companiesApi({ name: 'Ana' }) })

    expect(await nameField()).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:companies-90-2 the URL is proposed from the name without accents and is available', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi() })

    await userEvent.type(await nameField(), 'Clínica Norte')

    await waitFor(() => expect(slugField()).toHaveProperty('value', 'clinica-norte'))
    expect(await screen.findByText(/^Disponible/)).toBeTruthy()
  })

  it('@id:companies-90-3 a URL another company has is not available and nothing is sent', async () => {
    const created: Created[] = []
    renderApp({
      path: '/companies/new',
      answer: companiesApi({ taken: ['clinica-norte'], created }),
    })

    await userEvent.type(await nameField(), 'Clínica Norte')
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana')

    expect(await screen.findByText(/^No disponible/)).toBeTruthy()
    await userEvent.click(createButton())
    expect(created).toEqual([])
  })

  it('@id:companies-90-3 sending a URL another company has moves focus to it', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ taken: ['clinica-norte'] }) })

    await userEvent.type(await nameField(), 'Clínica Norte')
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana')
    await screen.findByText(/^No disponible/)
    await userEvent.click(createButton())

    await waitFor(() => expect(document.activeElement).toBe(slugField()))
  })

  it('@id:companies-90-4 a reserved URL says so and nothing is sent', async () => {
    const created: Created[] = []
    renderApp({ path: '/companies/new', answer: companiesApi({ created }) })

    await userEvent.type(await nameField(), 'Reservada')
    await typeSlug('api')

    expect(await screen.findByText(/reservad/i)).toBeTruthy()
    await userEvent.click(createButton())
    expect(created).toEqual([])
  })

  for (const slug of ['ab', 'mi--empresa', '-norte', 'norte-stg'])
    it(`@id:companies-90-5 the URL "${slug}" has an invalid format`, async () => {
      const created: Created[] = []
      renderApp({ path: '/companies/new', answer: companiesApi({ created }) })

      await userEvent.type(await nameField(), 'Formato')
      await typeSlug(slug)

      expect(await screen.findByText(/^Usa de 3 a 40 caracteres/)).toBeTruthy()
      await userEvent.click(createButton())
      expect(created).toEqual([])
    })

  it('@id:companies-90-6 there is no terms checkbox', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi() })

    await nameField()

    expect(screen.queryAllByRole('checkbox')).toEqual([])
    // The legal footer is outside main and may name the terms; the form asks to accept none.
    expect(within(screen.getByRole('main')).queryByText(/términos|condiciones|DPA/i)).toBeNull()
  })

  it('@id:companies-90-7 the chosen default language is sent', async () => {
    const created: Created[] = []
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana', created }) })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    await userEvent.click(screen.getByRole('radio', { name: 'Español' }))
    await screen.findByText(/^Disponible/)
    await userEvent.click(createButton())

    await waitFor(() => expect(created[0]?.body).toMatchObject({ defaultLanguage: 'es' }))
  })

  it('@id:companies-328-4 the language is the EN · ES · CA selector, on ES, and the one I choose is sent', async () => {
    const created: Created[] = []
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana', created }) })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    const radios = screen.getAllByRole('radio')
    expect(radios.map((radio) => radio.textContent)).toEqual(['EN', 'ES', 'CA'])
    expect(screen.getByRole('radio', { name: 'Español' }).getAttribute('aria-checked')).toBe('true')
    await userEvent.click(screen.getByRole('radio', { name: 'Català' }))
    await screen.findByText(/^Disponible/)
    await userEvent.click(createButton())

    await waitFor(() => expect(created[0]?.body).toMatchObject({ defaultLanguage: 'ca' }))
  })

  it('@id:companies-90-8 an account without a name is asked for it and sends it', async () => {
    const created: Created[] = []
    renderApp({ path: '/companies/new', answer: companiesApi({ name: null, created }) })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana')
    await screen.findByText(/^Disponible/)
    await userEvent.click(createButton())

    await waitFor(() => expect(created[0]?.body).toMatchObject({ userName: 'Ana' }))
  })

  it('@id:companies-90-9 an account with a name is not asked for it', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    await nameField()

    expect(screen.queryByLabelText('Tu nombre')).toBeNull()
  })

  it('@id:companies-90-10 a URL taken while sending shows as not available', async () => {
    renderApp({
      path: '/companies/new',
      answer: companiesApi({
        name: 'Ana',
        create: () => problem({ status: 409, code: 'companies.slug_taken' }),
      }),
    })

    await userEvent.type(await nameField(), 'Sol')
    await screen.findByText(/^Disponible/)
    await userEvent.click(createButton())

    expect(await screen.findByText(/^No disponible/)).toBeTruthy()
  })

  it('@id:companies-90-8 missing names show at their own field', async () => {
    const created: Created[] = []
    renderApp({ path: '/companies/new', answer: companiesApi({ name: null, created }) })

    await nameField()
    await userEvent.click(createButton())

    const companyName = await nameField()
    const yourName = screen.getByLabelText('Tu nombre')
    await waitFor(() => expect(companyName.getAttribute('aria-invalid')).toBe('true'))
    expect(messageOf(companyName)).toBe('Escribe el nombre de la empresa.')
    expect(yourName.getAttribute('aria-invalid')).toBe('true')
    expect(messageOf(yourName)).toBe('Escribe tu nombre.')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(created).toEqual([])
  })

  it('@id:companies-91-5 "Volver a mis empresas" leads back to the picker without creating anything', async () => {
    const created: Created[] = []
    const { router } = renderApp({
      path: '/companies/new',
      answer: companiesApi({ name: 'Ana', created }),
    })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    expect(screen.queryByRole('link', { name: 'Cancelar' })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Volver a mis empresas' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
    expect(created).toEqual([])
  })

  it('@id:companies-280-4 the creation screen has the avatar in the top bar, before its form, and the legal footer after it', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    const button = await screen.findByRole('button', { name: 'Crear empresa' })

    const banner = screen.getByRole('banner')
    const avatar = within(banner).getByRole('button', { name: /ana@example\.com/ })
    expect(avatar.getAttribute('aria-haspopup')).toBe('menu')
    expect(screen.getByRole('main').contains(avatar)).toBe(false)
    expect(avatar.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const footer = screen.getByRole('contentinfo')
    expect(button.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `© ${new Date().getFullYear()} worKampo · Términos · Privacidad`,
    )
  })

  it('@id:companies-91-5 "Volver a mis empresas" reads as clickable: a secondary button, not a quiet one', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })
    await nameField()

    const back = screen.getByRole('link', { name: 'Volver a mis empresas' })

    expect(back.className).toMatch(/border-border-hard/)
    expect(back.className).not.toMatch(/hover:bg-nav-hover/)
  })

  it('@id:companies-91-5 the creation form does not apply the destination: it stays with one company or more', async () => {
    const { router } = renderApp({
      path: '/companies/new',
      answer: async (request) =>
        new URL(request.url).pathname === '/api/companies' && request.method === 'GET'
          ? Response.json({
              items: [
                {
                  name: 'Northwind',
                  slug: 'northwind',
                  url: `${window.location.origin}/c/northwind/`,
                },
              ],
              total: 1,
              counts: {},
            })
          : companiesApi({ name: 'Ana' })(request),
    })

    expect(await nameField()).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Volver a mis empresas' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:companies-90-13 without a session the creation screen leads to /login', async () => {
    const { router } = renderApp({
      path: '/companies/new',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('@id:companies-90-13 without a session the creation screen leads to /login and back to it', async () => {
    const { router } = renderApp({
      path: '/companies/new',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.search).toEqual({ returnTo: '/companies/new' })
  })
})
