// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { openSettings } from '../settings.page.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const zones = () => screen.findByRole('combobox', { name: 'Zona horaria' })
const shown = async () => within(await zones()).getByRole('option', { selected: true }).textContent

describe('Empresa › Configuración: the time zone', () => {
  it('@id:companies-809-1 is saved when it is chosen, and says so, with no «Deshacer»', async () => {
    const { sent } = openSettings()
    const select = await zones()
    expect(
      within(select)
        .getAllByRole('option')
        .map(({ textContent }) => textContent),
    ).toEqual(['Península y Baleares', 'Canarias'])
    expect(await shown()).toBe('Península y Baleares')
    const help = document.getElementById(select.getAttribute('aria-describedby') ?? '')
    expect(help?.textContent).toBe('Decide qué día es «hoy» en la empresa')

    await userEvent.selectOptions(select, 'Canarias')

    const notice = await screen.findByText('Zona horaria guardada')
    expect(within(notice.closest('[role]') as HTMLElement).queryByText('Deshacer')).toBeNull()
    expect(sent).toEqual([{ timeZone: 'Atlantic/Canary' }])
    expect(await shown()).toBe('Canarias')
  })

  it('@id:companies-809-6 with no connection the previous one comes back, it says so and is tried again', async () => {
    let isOffline = true
    const { sent, company } = openSettings({
      patch: () => (isOffline ? Promise.reject(new TypeError('Failed to fetch')) : undefined),
    })

    await userEvent.selectOptions(await zones(), 'Canarias')

    expect(await screen.findByText('No se ha podido guardar la zona horaria')).toBeTruthy()
    await waitFor(async () => expect(await shown()).toBe('Península y Baleares'))
    isOffline = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar', hidden: true }))
    // The ✓ of the control, as when it is saved the first time.
    expect(await screen.findByText('Guardado')).toBeTruthy()
    expect(await screen.findByText('Zona horaria guardada')).toBeTruthy()
    expect(sent).toEqual([{ timeZone: 'Atlantic/Canary' }, { timeZone: 'Atlantic/Canary' }])
    expect(company.timeZone).toBe('Atlantic/Canary')
    await waitFor(async () => expect(await shown()).toBe('Canarias'))
  })
})
