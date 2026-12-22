// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTE_OFF, structureApi } from './structure.page.test-support'

// Ticket #73: deactivating and reactivating units from the row menu and the record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const open = (api = structureApi(), path = '/c/northwind/structure') =>
  renderApp({ path, answer: api })
const title = () => screen.findByRole('heading', { level: 1, name: 'Estructura' })

// The list shows the active units; the figure «Unidades desactivadas» shows the ones that are off.
async function showOff() {
  await title()
  // The figures are the person's preference: folded, their summary button unfolds them.
  if (!screen.queryByRole('radiogroup', { name: 'Cifras' }))
    await userEvent.click(await screen.findByRole('button', { name: /Unidades activas/ }))
  await userEvent.click(await screen.findByRole('radio', { name: /Unidades desactivadas/ }))
}

async function menuOf(name: string, { off = false } = {}) {
  await title()
  if (off) await showOff()
  await userEvent.click(await screen.findByRole('button', { name: `Acciones de ${name}` }))

  return await screen.findByRole('menu')
}

describe('the row menu', () => {
  it('@id:companies-73-13 ends an active unit with a separator and a danger «Desactivar…»', async () => {
    open()

    const menu = await menuOf('Almacén Norte')

    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Añadir unidad dentro',
      'Mover…',
      'Desactivar…',
    ])
    expect(items[2]?.className).toContain('text-neg')
    expect(within(menu).getAllByRole('separator')).toHaveLength(1)
  })

  it('@id:companies-73-14 offers a deactivated unit only «Reactivar»', async () => {
    const asked: string[] = []
    open(structureApi({ items: NORTE_OFF, asked }))

    const menu = await menuOf('Sede Norte', { off: true })

    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Reactivar'])
  })

  it('@id:companies-73-15 offers nothing, and draws no menu, to a unit whose parent is off', async () => {
    open(structureApi({ items: NORTE_OFF }))
    await showOff()

    await screen.findByRole('button', { name: 'Acciones de Sede Norte' })
    expect(screen.queryByRole('button', { name: 'Acciones de Almacén Norte' })).toBeNull()
  })

  it('@id:companies-73-14 reactivates at once and says so', async () => {
    const asked: string[] = []
    open(structureApi({ items: NORTE_OFF, asked }))
    const menu = await menuOf('Sede Norte', { off: true })

    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Reactivar' }))

    expect(await screen.findByText('Sede Norte vuelve a estar activa')).toBeTruthy()
    expect(asked).toContain('POST /api/t/northwind/units/norte/reactivate')
  })

  it('@id:companies-73-15 says why when the unit above went off meanwhile', async () => {
    open(
      structureApi({
        items: NORTE_OFF,
        reactivation: () =>
          Response.json({ status: 409, code: 'companies.unit_inactive_parent' }, { status: 409 }),
      }),
    )
    const menu = await menuOf('Sede Norte', { off: true })

    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Reactivar' }))

    expect(
      await screen.findByText('No se puede poner nada dentro de una unidad desactivada.'),
    ).toBeTruthy()
  })
})

describe('the deactivate dialog', () => {
  async function dialogOf(name: string, api = structureApi()) {
    open(api)
    const menu = await menuOf(name)
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Desactivar…' }))

    return await screen.findByRole('alertdialog', { name: `¿Desactivar ${name}?` })
  }

  it('@id:companies-73-13 says how many units and people it touches and that nothing is deleted', async () => {
    const dialog = await dialogOf('Sede Norte')

    await within(dialog).findByText(/Sede Norte y la unidad que tiene dentro dejan de dar acceso\./)
    expect(dialog.textContent).toContain('1 persona pierde el acceso que tenía solo ahí.')
    expect(dialog.textContent).toContain('No se borra nada')
  })

  it('@id:companies-73-13 counts the units inside and the people in plural', async () => {
    const dialog = await dialogOf(
      'Sede Norte',
      structureApi({
        deactivation: () => Response.json({ units: 3, people: 2, previewMark: 'm1' }),
      }),
    )

    await within(dialog).findByText(/Sede Norte y las 2 unidades que tiene dentro dejan de dar/)
    expect(dialog.textContent).toContain('2 personas pierden el acceso que tenían solo ahí.')
  })

  it('@id:companies-73-13 a unit alone with nobody to lose access has the short text', async () => {
    const dialog = await dialogOf(
      'Almacén Norte',
      structureApi({
        deactivation: () => Response.json({ units: 1, people: 0, previewMark: 'm1' }),
      }),
    )

    await within(dialog).findByText(/Almacén Norte deja de dar acceso\./)
    expect(dialog.textContent).not.toContain('persona')
  })

  it('@id:companies-73-13 keeps «Desactivar» off until the counts arrive, and offers to retry when they fail', async () => {
    let fails = true
    const dialog = await dialogOf(
      'Sede Norte',
      structureApi({
        deactivation: () =>
          fails
            ? Response.json({ error: { code: 'api.unknown' } }, { status: 403 })
            : Response.json({ units: 2, people: 0, previewMark: 'm1' }),
      }),
    )

    await within(dialog).findByText(/No se ha podido comprobar qué deja de dar acceso/)
    const submit = within(dialog).getByRole('button', { name: 'Desactivar' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fails = false
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(submit.disabled).toBe(false))
  })

  it('@id:companies-73-13 cancelling asks for nothing more and confirming deactivates and says so', async () => {
    const asked: string[] = []
    const dialog = await dialogOf('Sede Norte', structureApi({ asked }))
    await within(dialog).findByText(/dejan de dar acceso/)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(asked.some((call) => call.endsWith('/deactivate'))).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Sede Norte' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Desactivar…' }))
    const again = await screen.findByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
    await within(again).findByText(/dejan de dar acceso/)
    await userEvent.click(within(again).getByRole('button', { name: 'Desactivar' }))

    expect(await screen.findByText('Sede Norte desactivada')).toBeTruthy()
    expect(asked).toContain('POST /api/t/northwind/units/norte/deactivate')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})
