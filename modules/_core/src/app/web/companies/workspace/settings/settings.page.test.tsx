// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { stubClipboard } from '../../../_shared/copy/copy.test-support'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { companyButton, openSwitcher } from '../workspace.route.switcher.test-support'
import { openSettings } from './settings.page.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const nameField = () =>
  screen.findByRole<HTMLInputElement>('textbox', { name: 'Nombre de la empresa' })

async function write(text: string) {
  const field = await nameField()
  await userEvent.clear(field)
  await userEvent.type(field, text)

  return field
}

describe('Empresa › Configuración: the name', () => {
  it('@id:companies-303-1 Enter saves it, says so and the menu says it at once, with no «Deshacer»', async () => {
    const { sent, router } = openSettings()

    await write('  Northwind Group {Enter}')

    const notice = await screen.findByText('Nombre guardado')
    expect(within(notice.closest('[role]') as HTMLElement).queryByText('Deshacer')).toBeNull()
    expect(sent).toEqual([{ name: 'Northwind Group' }])
    expect(within(screen.getByRole('main')).queryByText(/Northwind Group/)).toBeNull()
    expect(screen.getAllByText('Northwind Group').length).toBeGreaterThan(0)
    expect((await nameField()).value).toBe('Northwind Group')
    expect(router.state.location.pathname).toBe('/c/northwind/settings')
    expect(document.title).toBe('Configuración de Empresa · Northwind Group · worKampo')
  })

  it('@id:companies-303-1 the company switcher, already loaded, says the new name too', async () => {
    openSettings()
    // It is a button only once the list of companies has arrived, with the old name.
    await companyButton(/Northwind Logistics/)

    await write('Contoso Group{Enter}')
    await screen.findByText('Nombre guardado')
    const { menu } = await openSwitcher(/Contoso Group/)

    expect(await within(menu).findByRole('menuitemradio', { name: /Contoso Group/ })).toBeTruthy()
    expect(within(menu).queryByRole('menuitemradio', { name: /Northwind Logistics/ })).toBeNull()
  })

  it('@id:companies-303-2 Esc brings back the saved one and saves nothing', async () => {
    const { sent } = openSettings()

    const field = await write('Otra{Escape}')

    expect(field.value).toBe('Northwind Logistics')
    expect(sent).toEqual([])
  })

  it.each([
    { what: 'empty', text: ' {Enter}', error: 'Escribe el nombre de la empresa.' },
    {
      what: 'too long',
      text: `${'ñ'.repeat(81)}{Enter}`,
      error: 'El nombre tiene más de 80 caracteres.',
    },
    {
      what: 'with characters nobody sees',
      text: 'North\u202Ewind{Enter}',
      error: 'El nombre tiene caracteres que no se pueden usar.',
    },
  ])('@id:companies-303-3 one $what is not saved and the field says why', async (refused) => {
    const { sent } = openSettings()

    await write(refused.text)

    expect(await screen.findByText(refused.error)).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('goes back to the saved one when it could not be saved, and says so', async () => {
    openSettings({ patch: () => problem({ status: 403, code: 'companies.forbidden' }) })

    const field = await write('Otra{Enter}')

    expect(await screen.findByText('No se ha podido guardar. Inténtalo de nuevo.')).toBeTruthy()
    await waitFor(() => expect(field.value).toBe('Northwind Logistics'))
  })
})

describe('Empresa › Configuración: the web address', () => {
  it('@id:companies-841-1 it is text, not a field, and its button copies it whole and says so', async () => {
    const user = userEvent.setup()
    openSettings()
    const row = (await screen.findByText('Dirección web')).closest('li') as HTMLElement
    const writeText = stubClipboard('allow')

    expect(within(row).getByText(`${window.location.host}/c/northwind`)).toBeTruthy()
    expect(within(row).queryByRole('textbox')).toBeNull()
    await user.click(within(row).getByRole('button', { name: 'Copiar dirección' }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${window.location.origin}/c/northwind`)
    expect(await screen.findByText('Enlace copiado')).toBeTruthy()
  })

  it('goes between the name and the default language', async () => {
    openSettings()
    const row = (await screen.findByText('Dirección web')).closest('li')

    expect(row?.previousElementSibling?.contains(await nameField())).toBe(true)
    expect(row?.nextElementSibling?.textContent).toContain('Idioma por defecto')
  })
})

describe('Empresa › Configuración: who opens it', () => {
  it.each(['owner', 'admin'])('@id:companies-303-4 opens for the %s', async (role) => {
    openSettings({ role })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configuración de Empresa' }),
    ).toBeTruthy()
  })

  // Null: whoever only has accesses below the company, as the administrator of a site.
  it.each(['member', 'viewer', null])(
    '@id:companies-303-5 its address says no to whoever may not change the company (%s)',
    async (role) => {
      openSettings({ role })

      expect(await screen.findByRole('heading', { name: 'No tienes acceso a esto' })).toBeTruthy()
      expect(screen.queryByRole('textbox', { name: 'Nombre de la empresa' })).toBeNull()
    },
  )

  it('a company the person is not in is not found', async () => {
    openSettings({ path: '/c/contoso/settings' })

    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeTruthy()
  })
})
