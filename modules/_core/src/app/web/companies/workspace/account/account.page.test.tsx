// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { homeOf } from '../../../_shared/testing/_shared/home-of'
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
    // The only field is my name's.
    expect(profile.getAllByRole('textbox')).toEqual([
      profile.getByRole('textbox', { name: 'Tu nombre' }),
    ])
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

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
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

  // Mi cuenta with «EN» chosen and its save held until `release`; the account has Spanish chosen.
  async function openSavingEnglish(
    answer = (body: { language: string }) => Response.json({ ...ANA, ...body }),
  ) {
    let answerEnglish = (_response: Response) => {}
    const sent: unknown[] = []
    renderApp({
      path: PATH,
      answer: languageApi({
        language: 'es',
        sent,
        patch: (body) =>
          body.language === 'en'
            ? new Promise((resolve) => {
                answerEnglish = resolve
              })
            : answer(body),
      }),
    })
    await userEvent.click(await option('English'))
    await waitFor(() => expect(sent).toHaveLength(1))

    return {
      sent,
      release: (response = Response.json({ ...ANA, language: 'en' })) => answerEnglish(response),
    }
  }

  const chooseHere = async (name: string) => userEvent.click(await option(name))
  const chooseInMenu = async (name: string) => {
    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitemradio', { name }))
  }

  it.each([
    { where: 'here', choose: chooseHere, name: 'Català', language: 'ca' },
    { where: 'in the user menu', choose: chooseInMenu, name: 'Català', language: 'ca' },
    { where: 'here', choose: chooseHere, name: 'Español', language: 'es' },
    { where: 'in the user menu', choose: chooseInMenu, name: 'Español', language: 'es' },
  ])(
    '@id:access-325-3 «$name» chosen $where while «EN» saves: the last one stays',
    async ({ choose, name, language }) => {
      const { sent, release } = await openSavingEnglish()

      await choose(name)
      expect((await screen.findByRole('radio', { name, hidden: true })).ariaBusy).toBe('true')
      release()

      await waitFor(() => expect(sent).toEqual([{ language: 'en' }, { language }]))
      await waitFor(async () => expect((await option(name)).ariaBusy).not.toBe('true'))
      expect(await isMarked(name)).toBe(true)
      expect(document.documentElement.lang).toBe(language)
    },
  )

  // The server may have saved «EN» even so: the account the app remembers cannot tell.
  it('@id:access-325-3 «Español» chosen while «EN» saves is sent even if the answer of «EN» is lost', async () => {
    const { sent, release } = await openSavingEnglish()

    await chooseHere('Español')
    release(Response.error())

    await waitFor(() => expect(sent).toEqual([{ language: 'en' }, { language: 'es' }]))
    await waitFor(async () => expect((await option('Español')).ariaBusy).not.toBe('true'))
    expect(await isMarked('Español')).toBe(true)
    expect(screen.queryByRole('alert', { hidden: true })).toBeNull()
  })

  it('@id:access-325-6 when the last of two is not saved, the app is in the one that was', async () => {
    const { release } = await openSavingEnglish(() => new Response('down', { status: 503 }))

    await chooseHere('Català')
    release()

    expect(await title('My account')).toBeTruthy()
    expect(await screen.findByRole('alert', { hidden: true })).toBeTruthy()
    expect(await isMarked('English')).toBe(true)
  })
})
