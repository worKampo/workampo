// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import {
  problem,
  renderApp,
  sessionEndsAfterFirstMe,
} from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { NORTHWIND, SOL_BAKERY, signedInApi } from './sign-in.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('/login with a session', () => {
  it('@id:access-91-1 goes straight to a safe returnTo instead of asking again', async () => {
    const { router } = renderApp({
      path: '/login?returnTo=/c/northwind/',
      answer: signedInApi([NORTHWIND, SOL_BAKERY]),
    })

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/))
  })

  it('@id:access-91-3 goes to the entry destination when returnTo is missing or unsafe', async () => {
    const { router } = renderApp({
      path: '/login?returnTo=https://otro-sitio.example.com',
      answer: signedInApi([NORTHWIND]),
    })

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/))
  })

  it('@id:access-91-4 shows the form when the cached session has expired on the server', async () => {
    const { router } = renderApp({
      path: '/login',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
          : problem({ status: 401, code: 'access.unauthenticated' }),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })
})
