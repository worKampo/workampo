// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { structureApi } from './structure.page.test-support'

// Ticket #75: what a unit's record says when the company has made too many changes in a row.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('saving a field of a unit', () => {
  it('@id:companies-75-11 says there are too many changes in a row, not that it failed', async () => {
    const answer = structureApi()
    renderApp({
      path: '/c/northwind/structure?unit=almacen',
      answer: (request) =>
        request.method === 'PATCH'
          ? Response.json({ status: 429, code: 'api.too_many_changes' }, { status: 429 })
          : answer(request),
    })
    const drawer = await screen.findByRole('dialog', { name: 'Almacén Norte' })

    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Nombre' }), ' 2{Enter}')

    expect(
      await screen.findByText('Demasiados cambios seguidos. Espera un poco antes de hacer otro.'),
    ).toBeTruthy()
  })
})
