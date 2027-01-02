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

const OF_NORTHWIND = 'Acciones de Personas por empresa, Northwind'
const OF_ALL = 'Acciones de Personas por empresa, Todos'

async function choose(menu: string, item: string) {
  await userEvent.click(await screen.findByRole('button', { name: menu }))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))

  return screen.findByRole('alertdialog')
}

describe('Plataforma › Configuración', () => {
  it('is in the menu, with a row for everyone and one for each exception', async () => {
    const { answer } = settingsApi()
    renderBackoffice({ path: '/settings', answer })

    const [general, exception] = (
      await screen.findAllByRole('link', { name: 'Personas por empresa' })
    ).map((link) => link.closest('tr'))
    if (!general || !exception) throw new Error('No rows')

    expect(within(general).getByText('Todos')).toBeTruthy()
    expect(within(general).getByText('25')).toBeTruthy()
    expect(within(general).getByText('Como al empezar')).toBeTruthy()
    expect(within(exception).getByText('Northwind')).toBeTruthy()
    expect(within(exception).getByText('50')).toBeTruthy()
    expect(within(exception).getByText('Plantilla de 42')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Configuración' })).toBeTruthy()
  })

  it('the view of the address is what the list asks for', async () => {
    const { asked, answer } = settingsApi()
    renderBackoffice({ path: '/settings?f.for=all', answer })

    await screen.findAllByRole('link', { name: 'Personas por empresa' })

    expect(asked[0]?.get('f.for')).toBe('all')
  })

  it('@id:companies-828-1 a limit is changed with its reason, and not without it', async () => {
    const { sent, answer } = settingsApi()
    renderBackoffice({ path: '/settings', answer })

    const dialog = await choose(OF_NORTHWIND, 'Cambiar…')
    const save = within(dialog).getByRole('button', { name: 'Guardar' }) as HTMLButtonElement
    expect(await within(dialog).findByText('El general es 25.')).toBeTruthy()
    expect(within(dialog).getByText(/no se borra nada/)).toBeTruthy()

    const figure = within(dialog).getByRole('textbox', { name: 'Personas por empresa' })
    await userEvent.clear(figure)
    await userEvent.type(figure, '80')
    expect(save.disabled).toBe(true)
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Otra sede')
    await userEvent.click(save)

    expect(await screen.findByText('Northwind: 80')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(sent).toMatchObject([
      { method: 'PATCH', path: '/api/settings/s1', body: { value: 80, reason: 'Otra sede' } },
    ])
    expect(await screen.findByText('80')).toBeTruthy()
  })

  it('a figure out of range says so, and no limit needs none', async () => {
    const { sent, answer } = settingsApi()
    renderBackoffice({ path: '/settings', answer })

    const dialog = await choose(OF_ALL, 'Cambiar…')
    const figure = within(dialog).getByRole('textbox', { name: 'Personas por empresa' })
    await userEvent.clear(figure)
    await userEvent.type(figure, '0')
    expect(within(dialog).getByText(/Escribe un número del 1 al 10.000/)).toBeTruthy()

    await userEvent.click(within(dialog).getByRole('radio', { name: 'Sin límite' }))
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Prueba')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Límite general: sin límite')).toBeTruthy()
    expect(sent[0]).toMatchObject({
      path: '/api/settings/core.max-people',
      body: { value: null, reason: 'Prueba' },
    })
  })

  it('a change that is refused keeps what was written', async () => {
    const { answer } = settingsApi({ refuse: { status: 403, code: 'companies.forbidden' } })
    renderBackoffice({ path: '/settings', answer })

    const dialog = await choose(OF_NORTHWIND, 'Cambiar…')
    const reason = within(dialog).getByRole('textbox', { name: 'Motivo' }) as HTMLTextAreaElement
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Sin límite' }))
    await userEvent.type(reason, 'Otra sede')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(/^No tienes permiso para hacer esto/)).toBeTruthy()
    expect(reason.isConnected && reason.value).toBe('Otra sede')
  })

  it('@id:companies-828-7 what somebody else changed meanwhile is said, and only confirming again replaces it', async () => {
    const { sent, answer, changedByOther } = settingsApi()
    renderBackoffice({ path: '/settings', answer })

    const dialog = await choose(OF_NORTHWIND, 'Cambiar…')
    const save = within(dialog).getByRole('button', { name: 'Guardar' })
    const figure = within(dialog).getByRole('textbox', {
      name: 'Personas por empresa',
    }) as HTMLInputElement
    await userEvent.clear(figure)
    await userEvent.type(figure, '60')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Otra sede')
    changedByOther('s1', 80)
    await userEvent.click(save)

    expect(await screen.findByText(/alguien lo ha cambiado a 80 mientras editabas/)).toBeTruthy()
    expect(figure.isConnected && figure.value).toBe('60')
    await userEvent.click(save)

    expect(await screen.findByText('Northwind: 60')).toBeTruthy()
    expect(sent.map(({ body }) => body)).toMatchObject([{ version: 1 }, { version: 2 }])
  })

  it('an exception somebody else changed meanwhile is only removed by confirming again', async () => {
    const { answer, changedByOther } = settingsApi()
    renderBackoffice({ path: '/settings?setting=s1', answer })

    const record = await screen.findByRole('dialog', { name: /Personas por empresa/ })
    await userEvent.click(
      await within(record).findByRole('button', { name: 'Quitar la excepción…' }),
    )
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Ya no')
    changedByOther('s1', 80)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }))

    expect(await within(dialog).findByText(/pasa de 80 al general, 25/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }))

    expect(await screen.findByText('Northwind vuelve al límite general')).toBeTruthy()
  })

  it('@id:companies-828-4 Support changes the exceptions, and only reads what is for everyone', async () => {
    const { answer } = settingsApi({ role: 'support' })
    renderBackoffice({ path: '/settings?setting=core.max-people', answer })

    const record = await screen.findByRole('dialog', { name: /Personas por empresa/ })

    expect(
      await within(record).findByText('El general solo lo cambia un administrador.'),
    ).toBeTruthy()
    expect(within(record).getByText(/es la cifra inicial/)).toBeTruthy()
    expect(within(record).queryByRole('button', { name: 'Cambiar…' })).toBeNull()
    expect(screen.queryByRole('button', { name: OF_ALL, hidden: true })).toBeNull()
    expect(screen.getByRole('button', { name: OF_NORTHWIND, hidden: true })).toBeTruthy()
  })

  it('@id:companies-828-2 the record tells every change, and removing the exception closes it', async () => {
    const { sent, answer } = settingsApi()
    const { router } = renderBackoffice({ path: '/settings?setting=s1', answer })

    const record = await screen.findByRole('dialog', { name: /Personas por empresa/ })
    expect(await within(record).findByText('Creó la excepción: 50.')).toBeTruthy()
    expect(within(record).getByText('El general')).toBeTruthy()

    await userEvent.click(within(record).getByRole('button', { name: 'Quitar la excepción…' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(await within(dialog).findByText(/pasa de 50 al general, 25/)).toBeTruthy()
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Motivo' }),
      'Ya no hace falta',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }))

    expect(await screen.findByText('Northwind vuelve al límite general')).toBeTruthy()
    expect(router.state.location.search).toEqual({})
    expect(sent).toMatchObject([
      { path: '/api/settings/s1/remove', body: { reason: 'Ya no hace falta' } },
    ])
  })

  it('a long history shows its last changes, and the rest when asked', async () => {
    const history = Array.from({ length: 7 }, (_, index) => ({
      id: `h${index}`,
      at: '2026-12-12T10:00:00.000Z',
      by: 'Ana Ruiz',
      reason: `Motivo ${index}`,
      step: { kind: 'changed' as const, before: index, after: index + 1 },
    }))
    const { answer } = settingsApi({ history })
    renderBackoffice({ path: '/settings?setting=s1', answer })

    const list = await screen.findByRole('list', { name: 'Historial' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 más' }))

    expect(within(list).getAllByRole('listitem')).toHaveLength(7)
  })

  it('the address of an exception that is gone says so, over the list', async () => {
    const { answer } = settingsApi()
    renderBackoffice({ path: '/settings?setting=NONE', answer })

    expect(await within(await screen.findByRole('dialog')).findByText(/404/)).toBeTruthy()
  })
})
