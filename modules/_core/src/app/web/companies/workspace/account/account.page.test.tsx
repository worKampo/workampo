// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { ANA, languageApi, NORTHWIND, openAccountMenu } from '../workspace.route.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const PATH = '/c/northwind/account'

const option = (name: string) => screen.findByRole('radio', { name })
const isMarked = async (name: string) =>
  (await option(name)).getAttribute('aria-checked') === 'true'
const title = (name: string) => screen.findByRole('heading', { level: 1, name })

describe('Mi cuenta', () => {
  it('@id:access-325-2 shows my email, which cannot be changed, and who manages it', async () => {
    renderApp({ path: PATH, answer: languageApi() })

    const profile = within(await screen.findByRole('region', { name: 'Perfil' }))

    expect(profile.getByText('ana@example.com')).toBeTruthy()
    expect(profile.getByText('Lo gestiona tu proveedor de acceso')).toBeTruthy()
    expect(profile.queryByRole('textbox')).toBeNull()
    expect(profile.queryByRole('button')).toBeNull()
    expect(document.title).toBe('Mi cuenta · Northwind Logistics · worKampo')
  })

  // Null: whoever only has accesses below the company, as the viewer of a site.
  it.each(['owner', 'admin', 'member', 'viewer', null])(
    '@id:access-325-4 opens whatever my role is (%s)',
    async (role) => {
      const api = languageApi()
      renderApp({
        path: PATH,
        answer: (request) =>
          new URL(request.url).pathname === '/api/t/northwind/'
            ? Response.json({ ...NORTHWIND, role, seesPeople: false, defaultLanguage: 'es' })
            : api(request),
      })

      expect(await title('Mi cuenta')).toBeTruthy()
    },
  )

  it('@id:access-325-5 no page of the menu is marked, and it does not become a recent one', async () => {
    const { router } = renderApp({ path: PATH, answer: languageApi() })
    await title('Mi cuenta')
    const menu = screen.getByRole('complementary')

    expect(menu.querySelector('[aria-current]')).toBeNull()
    await router.navigate({ to: '/c/$slug', params: { slug: 'northwind' } })

    expect(await screen.findByText('Bienvenido a Northwind Logistics')).toBeTruthy()
    expect(within(menu).queryByText('Mi cuenta')).toBeNull()
  })
})

describe('Mi cuenta: the language', () => {
  it('@id:access-325-3 «EN» is saved in my account, turns the page English and the user menu marks it too', async () => {
    const sent: unknown[] = []
    renderApp({ path: PATH, answer: languageApi({ sent }) })
    expect(await isMarked('Español')).toBe(true)

    await userEvent.click(await option('English'))

    expect(await title('My account')).toBeTruthy()
    expect(screen.getByText('For the app and the emails you receive')).toBeTruthy()
    expect(sent).toEqual([{ language: 'en' }])
    expect(await isMarked('English')).toBe(true)
    expect(document.documentElement.lang).toBe('en')
    // The change already shows: no notice says it.
    const notices = screen.queryAllByRole('status', { hidden: true })
    expect(notices.filter((notice) => notice.textContent?.trim())).toEqual([])
    const { menu } = await openAccountMenu(/Ana/)
    const inMenu = within(menu).getByRole('menuitemradio', { name: 'English' })
    expect(inMenu.getAttribute('aria-checked')).toBe('true')
  })

  it('@id:access-325-6 one that is not saved leaves the previous one marked and is tried again', async () => {
    let fails = true
    renderApp({
      path: PATH,
      answer: languageApi({
        patch: (body) =>
          fails ? new Response('down', { status: 503 }) : Response.json({ ...ANA, ...body }),
      }),
    })

    await userEvent.click(await option('English'))

    const notice = await screen.findByRole('alert', { hidden: true })
    expect(notice.textContent).toContain('No se pudo cambiar el idioma')
    expect(await isMarked('Español')).toBe(true)
    expect(await title('Mi cuenta')).toBeTruthy()
    fails = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar', hidden: true }))
    expect(await title('My account')).toBeTruthy()
  })

  it('@id:access-325-3 chosen here and, while it saves, another in the user menu: the last one stays', async () => {
    let release = () => {}
    const sent: unknown[] = []
    renderApp({
      path: PATH,
      answer: languageApi({
        sent,
        patch: (body) =>
          body.language === 'en'
            ? new Promise((resolve) => {
                release = () => resolve(Response.json({ ...ANA, ...body }))
              })
            : Response.json({ ...ANA, ...body }),
      }),
    })

    await userEvent.click(await option('English'))
    await waitFor(() => expect(sent).toHaveLength(1))
    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Català' }))
    release()

    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))
    expect(sent).toEqual([{ language: 'en' }, { language: 'ca' }])
    expect(await isMarked('Català')).toBe(true)
  })
})
