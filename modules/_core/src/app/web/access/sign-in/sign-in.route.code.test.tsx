// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.

import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { accountApi, NORTHWIND, SOL_BAKERY, signInApi } from './sign-in.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('signing in with a code', () => {
  it('@id:access-96-1 the email leads to the code screen, which names it', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('ana@example.com')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy()
  })

  it('@id:access-96-3 a wrong code says so and keeps the way to ask for another', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    await userEvent.type(await screen.findByRole('textbox'), '111111{Enter}')

    expect(await screen.findByText(/no es válido/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy()
  })

  it('@id:access-96-2 the right code of a new account signs in and lands on the creation form', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi() })

    await signInWithCode()

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
    expect(screen.queryByText('Aún no perteneces a ninguna empresa')).toBeNull()
  })

  it('@id:companies-91-1 with one company the code leads to it', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi([NORTHWIND]) })

    await signInWithCode()

    expect(await homeOf('Northwind')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
  })

  it('@id:companies-91-2 with several companies the code leads to the picker', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi([NORTHWIND, SOL_BAKERY]) })

    await signInWithCode()

    expect(await screen.findByRole('link', { name: /Sol Bakery/ })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
  })

  it('@id:access-91-1 the code comes back to the page I opened', async () => {
    for (const returnTo of ['/c/northwind/settings', '/c/northwind/members?page=2']) {
      const { router } = renderApp({
        path: `/login?returnTo=${encodeURIComponent(returnTo)}`,
        answer: accountApi([NORTHWIND, SOL_BAKERY]),
      })

      await signInWithCode()

      await waitFor(() => expect(pathOf(router), returnTo).toBe(returnTo))
      cleanup()
    }
  })

  it('@id:access-91-1 "Usar otro email" keeps the way back', async () => {
    const { router } = renderApp({
      path: `/login?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
      answer: accountApi(),
    })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    await userEvent.click(await screen.findByRole('link', { name: 'Usar otro email' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind/settings' })
  })

  it('@id:access-91-2 the Google link carries the way back', async () => {
    renderApp({
      path: `/login?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
      answer: accountApi(),
    })

    const google = await screen.findByRole('link', { name: 'Continuar con Google' })

    expect(google.getAttribute('href')).toBe(
      `/api/sessions/google?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
    )
  })

  it('@id:access-91-2 without a way back the Google link is the plain start', async () => {
    renderApp({ path: '/login', answer: accountApi() })

    const google = await screen.findByRole('link', { name: 'Continuar con Google' })

    expect(google.getAttribute('href')).toBe('/api/sessions/google')
  })

  for (const returnTo of [
    'https://otro-sitio.example.com',
    '//otro-sitio.example.com',
    '/\\otro-sitio.example.com',
    'javascript:alert(1)',
    '/login',
    '/api/me',
  ])
    it(`@id:access-91-3 the way back ${JSON.stringify(returnTo)} is ignored: the code leads where signing in leads`, async () => {
      const { router } = renderApp({
        path: `/login?returnTo=${encodeURIComponent(returnTo)}`,
        answer: accountApi(),
      })
      const google = await screen.findByRole('link', { name: 'Continuar con Google' })
      expect(google.getAttribute('href')).toBe('/api/sessions/google')

      await signInWithCode()

      expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
      expect(router.state.location.pathname).toBe('/companies/new')
    })

  it('@id:access-91-3 an unsafe way back in the history state is ignored too', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi() })
    await screen.findByRole('textbox')
    await router.navigate({
      to: '/login/code',
      state: { signInEmail: 'ana@example.com', signInReturnTo: '//otro-sitio.example.com' },
    })

    await userEvent.type(await screen.findByRole('textbox'), '424242{Enter}')

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:access-96-15 without a session /home goes to /login', async () => {
    const { router } = renderApp({ path: '/home', answer: signInApi })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('@id:access-96-16 asks for no password', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await screen.findByRole('button', { name: 'Continuar' })

    expect(document.querySelector('input[type="password"]')).toBeNull()
    expect(screen.queryByText(/contraseña/i)).toBeNull()
  })
})

const pathOf = (router: ReturnType<typeof renderApp>['router']) =>
  `${router.state.location.pathname}${router.state.location.searchStr}`

it('the email field has the focus when /login opens', async () => {
  renderApp({ path: '/login', answer: signInApi })

  const email = await screen.findByRole('textbox')

  await waitFor(() => expect(document.activeElement).toBe(email))
})

it('a returnTo reads as a path in the URL, with its slashes unescaped', async () => {
  const { router } = renderApp({ path: '/login', answer: signInApi })

  await router.navigate({ to: '/login', search: { returnTo: '/c/northwind/' } })

  expect(router.state.location.href).toBe('/login?returnTo=/c/northwind/')
})

async function signInWithCode() {
  await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  await userEvent.type(await screen.findByRole('textbox'), '424242{Enter}')
}
