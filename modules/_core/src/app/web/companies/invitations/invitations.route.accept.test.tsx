import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { rememberCompany } from '../../_shared/last-company/last-company'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import { memoryStorage, problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  ANA,
  button,
  cardText,
  companyTitle,
  EARLIER_COMPANY,
  expectInCompany,
  heading,
  INVITED,
  invitationApi,
  NAMELESS,
  openInvitation,
  SEVERAL,
  SOMEONE_ELSE,
  TOKEN,
} from './invitations.route.test-support'

// Ticket #412: accepting, from the button to the company.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const JOINED = 'Ya estás en Northwind Logistics como Miembro en Almacén Norte.'

const press = async (name: string) => userEvent.click(await button(name))
const typeCode = async () => userEvent.type(await screen.findByLabelText('Código'), '424242{Enter}')

describe('accepting an invitation', () => {
  it('@id:companies-412-3 with a session it enters the company, with the notice of the access', async () => {
    const api = invitationApi({ me: ANA })
    const { router } = openInvitation(api)

    await press('Aceptar invitación')

    expect(await screen.findByText(JOINED)).toBeTruthy()
    await waitFor(() => expectInCompany(router))
    expect(api.calls.find(({ path }) => path.endsWith('/accept'))?.body).toEqual({ token: TOKEN })
  })

  it('@id:companies-730-1 accepting counts as opening the company: /home leads to it, not to the one before', async () => {
    rememberCompany({ userId: 'u1', altKey: EARLIER_COMPANY.altKey })
    const api = invitationApi({ me: ANA, companies: [EARLIER_COMPANY] })
    openInvitation(api)
    await press('Aceptar invitación')
    await homeOf('Northwind Logistics')
    cleanup()

    const { router } = renderApp({ path: '/home', answer: api.answer })

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
    expectInCompany(router)
  })

  it('with several accesses the notice names only the company, and with all of it only the role', async () => {
    openInvitation(invitationApi({ me: ANA, link: { accesses: SEVERAL } }))
    await press('Aceptar invitación')
    expect(await screen.findByText('Ya estás en Northwind Logistics.')).toBeTruthy()
    cleanup()

    openInvitation(invitationApi({ me: ANA, link: { accesses: SEVERAL.slice(1) } }))
    await press('Aceptar invitación')
    expect(await screen.findByText('Ya estás en Northwind Logistics como Lector.')).toBeTruthy()
  })

  it('@id:companies-412-2 without a session the code comes back and enters, with no second press', async () => {
    const api = invitationApi()
    const { router } = openInvitation(api)

    await press('Aceptar y continuar')
    await screen.findByLabelText('Código')
    expect(router.state.location.href).toBe('/login/code')
    expect(api.calls.find(({ path }) => path.endsWith('/sign-in-codes'))?.body).toEqual({
      email: INVITED,
    })
    expect(api.accepted()).toBe(0)
    await typeCode()

    expect(await screen.findByText(JOINED)).toBeTruthy()
    await waitFor(() => expectInCompany(router))
    expect(api.accepted()).toBe(1)
  })

  it('@id:companies-412-1 an account with no name gives it before entering', async () => {
    const api = invitationApi()
    api.signsInAs(null)
    const { router } = openInvitation(api)
    await press('Aceptar y continuar')
    await typeCode()

    await heading('Un último paso')
    expect(api.accepted()).toBe(0)
    await press('Entrar en Northwind Logistics')
    expect(await screen.findByText('Escribe tu nombre.')).toBeTruthy()
    expect(api.accepted()).toBe(0)
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana Prado')
    await press('Entrar en Northwind Logistics')

    expect(await screen.findByText(JOINED)).toBeTruthy()
    await waitFor(() => expectInCompany(router))
    expect(api.calls.find(({ path }) => path === 'PATCH /api/me')?.body).toEqual({
      name: 'Ana Prado',
    })
  })

  it('@id:companies-412-11 with a session and no name the link opens on the last step', async () => {
    const api = invitationApi({ me: NAMELESS })
    openInvitation(api)

    await heading('Un último paso')

    expect(cardText()).toContain('Así te verá el equipo de Northwind Logistics.')
    expect(api.accepted()).toBe(0)
  })

  it('@id:companies-412-14 signing in without having pressed the button accepts nothing', async () => {
    const api = invitationApi()
    const { router } = openInvitation(api)
    await companyTitle()

    await router.navigate({
      to: '/login/code',
      state: { signInEmail: INVITED, signInReturnTo: `/invite/${TOKEN}` },
    })
    await typeCode()

    expect(await button('Aceptar invitación')).toBeTruthy()
    expect(api.accepted()).toBe(0)
  })

  it('a press for one link does not accept another, and a blocked storage asks again', async () => {
    const storage = memoryStorage()
    storage.setItem('workampo:invite-accepted', 'another-link')
    const api = invitationApi({ me: ANA })
    openInvitation(api, { storage })
    await button('Aceptar invitación')
    cleanup()

    const blocked = invitationApi()
    openInvitation(blocked, { storage: memoryStorage({ failing: true }) })
    await press('Aceptar y continuar')
    await typeCode()

    expect(await button('Aceptar invitación')).toBeTruthy()
    expect(api.accepted() + blocked.accepted()).toBe(0)
  })

  it('@id:companies-412-4 «Entrar con…» changes the session and comes back to the invitation', async () => {
    const api = invitationApi({ me: SOMEONE_ELSE })
    const { router } = openInvitation(api)

    await press(`Entrar con ${INVITED}`)

    const email = await screen.findByLabelText<HTMLInputElement>('Email')
    expect(email.value).toBe(INVITED)
    // Neither the email nor the link shows in the address.
    expect(router.state.location.href).toBe('/login')
    await press('Continuar')
    await typeCode()

    expect(await button('Aceptar invitación')).toBeTruthy()
    expect(api.accepted()).toBe(0)
  })

  it('«Usar otro email» on the code screen keeps the way back without showing the link', async () => {
    const { router } = openInvitation(invitationApi())
    await press('Aceptar y continuar')

    await userEvent.click(await screen.findByRole('link', { name: 'Usar otro email' }))

    await screen.findByLabelText('Email')
    expect(router.state.location.href).toBe('/login')
    expect(router.state.location.state.signInReturnTo).toBe(`/invite/${TOKEN}`)
  })

  it('Google comes back to the invitation, and its link never goes in an address of the API', async () => {
    const storage = memoryStorage()
    openInvitation(invitationApi({ me: SOMEONE_ELSE }), { storage })
    await press(`Entrar con ${INVITED}`)
    const google = await screen.findByRole('link', { name: 'Continuar con Google' })
    expect(google.getAttribute('href')).toBe('/api/sessions/google?returnTo=%2Finvite%2F')
    // jsdom does not leave the page: only what the click keeps matters here.
    google.addEventListener('click', (event) => event.preventDefault())
    await userEvent.click(google)
    cleanup()

    // Where Google's callback leads, in the same tab.
    const api = invitationApi({ me: ANA })
    const { router } = openInvitation(api, { path: '/invite/', storage })

    expect(await button('Aceptar invitación')).toBeTruthy()
    expect(router.state.location.pathname).toBe(`/invite/${TOKEN}`)
    expect(api.accepted()).toBe(0)
  })

  it('an error of Google keeps the way back to the invitation for the next try', async () => {
    const storage = memoryStorage()
    storage.setItem('workampo:invite-way-back', `/invite/${TOKEN}`)
    const { router } = openInvitation(invitationApi(), {
      path: '/login?error=access.invalid_state',
      storage,
    })
    const google = await screen.findByRole('link', { name: 'Continuar con Google' })
    expect(google.getAttribute('href')).toBe('/api/sessions/google?returnTo=%2Finvite%2F')

    await userEvent.type(screen.getByLabelText('Email'), INVITED)
    await press('Continuar')
    await typeCode()

    expect(await button('Aceptar invitación')).toBeTruthy()
    expect(router.state.location.pathname).toBe(`/invite/${TOKEN}`)
  })

  it('leaving for Google from a plain sign-in forgets an invitation kept before', async () => {
    const storage = memoryStorage()
    storage.setItem('workampo:invite-way-back', `/invite/${TOKEN}`)
    openInvitation(invitationApi(), { path: '/login', storage })
    const google = await screen.findByRole('link', { name: 'Continuar con Google' })
    expect(google.getAttribute('href')).toBe('/api/sessions/google')
    google.addEventListener('click', (event) => event.preventDefault())

    await userEvent.click(google)

    expect(storage.getItem('workampo:invite-way-back')).toBe('')
  })

  it('@id:companies-412-10 a link that stopped working meanwhile says so on accepting', async () => {
    const api = invitationApi({
      me: ANA,
      accept: () => problem({ status: 410, code: 'companies.invitation_invalid' }),
    })
    openInvitation(api)
    await button('Aceptar invitación')
    api.change({ state: 'invalid' })

    await press('Aceptar invitación')

    await heading('Esta invitación ya no es válida')
  })

  it('a failure stays on the page with its message, and pressing again enters', async () => {
    const failures = [problem({ status: 500, code: 'unknown' })]
    const api = invitationApi({ me: ANA, accept: () => failures.pop() })
    const { router } = openInvitation(api)
    await press('Aceptar invitación')
    expect(await screen.findByRole('alert')).toBeTruthy()

    await press('Aceptar invitación')

    await waitFor(() => expectInCompany(router))
    expect(api.accepted()).toBe(2)
  })
})
