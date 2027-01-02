// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'
import { settingsApi } from './platform-settings.test-support'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

async function openForm() {
  const api = settingsApi({ role: 'support' })
  const { router } = renderBackoffice({ path: '/settings', answer: api.answer })
  await userEvent.click(await screen.findByRole('button', { name: 'Nueva excepción' }))
  const drawer = await screen.findByRole('dialog', { name: 'Nueva excepción' })
  const pick = async (field: string, { text, option }: { text: string; option: string }) => {
    await userEvent.type(within(drawer).getByRole('combobox', { name: field }), text)
    await userEvent.click(await within(drawer).findByRole('option', { name: option }))
  }

  return { ...api, router, drawer, pick }
}

const saveIn = (drawer: HTMLElement) =>
  within(drawer).getByRole('button', { name: 'Crear excepción' }) as HTMLButtonElement

describe('Nueva excepción', () => {
  it('Support creates one for a company, with its reason', async () => {
    const { drawer, pick, sent, router } = await openForm()
    expect(await within(drawer).findByText(/El general es 25\./)).toBeTruthy()

    await pick('Empresa', { text: 'kil', option: 'Kilo · /c/kilo' })
    await userEvent.type(
      within(drawer).getByRole('textbox', { name: 'Personas por empresa' }),
      '60',
    )
    expect(saveIn(drawer).disabled).toBe(true)
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Motivo' }), 'Abren otra')
    await userEvent.click(saveIn(drawer))

    expect(await screen.findByText('Excepción creada para Kilo')).toBeTruthy()
    expect(router.state.location.search).toEqual({})
    expect(sent).toMatchObject([
      {
        method: 'POST',
        body: {
          key: 'core.max-people',
          companyId: 'c2',
          personId: null,
          value: 60,
          reason: 'Abren otra',
        },
        key: expect.any(String),
      },
    ])
  })

  it('a company that already has one is taken to it', async () => {
    const { drawer, pick, router } = await openForm()

    await pick('Empresa', { text: 'north', option: 'Northwind · /c/northwind' })

    expect(await within(drawer).findByText('Northwind ya tiene una excepción: 50.')).toBeTruthy()
    expect(within(drawer).queryByRole('textbox', { name: 'Motivo' })).toBeNull()
    expect(saveIn(drawer).disabled).toBe(true)
    await userEvent.click(within(drawer).getByRole('button', { name: 'Verla' }))

    expect(await screen.findByRole('dialog', { name: /Personas por empresa/ })).toBeTruthy()
    expect(router.state.location.search).toEqual({ setting: 's1' })
  })

  it('it only offers whom the setting takes, and a person after their company', async () => {
    const { drawer, pick, sent } = await openForm()
    expect(within(drawer).queryByRole('radio', { name: 'Una persona en una empresa' })).toBeNull()

    await userEvent.selectOptions(
      within(drawer).getByRole('combobox', { name: 'Ajuste' }),
      'Vistas guardadas',
    )
    await userEvent.click(within(drawer).getByRole('radio', { name: 'Una persona en una empresa' }))
    const person = () =>
      within(drawer).getByRole('combobox', { name: 'Persona' }) as HTMLInputElement
    expect(person().disabled).toBe(true)
    await pick('Empresa', { text: 'kil', option: 'Kilo · /c/kilo' })
    expect(person().disabled).toBe(false)
    await pick('Persona', { text: 'sara', option: 'Sara Lin · sara@example.com' })
    await userEvent.click(within(drawer).getByRole('radio', { name: 'Sin límite' }))
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Motivo' }), 'Listados')
    await userEvent.click(saveIn(drawer))

    expect(await screen.findByText('Excepción creada para Sara Lin en Kilo')).toBeTruthy()
    expect(sent).toMatchObject([
      { body: { key: 'core.max-views', companyId: 'c2', personId: 'u1', value: null } },
    ])
  })
})
